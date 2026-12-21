import { TestBed } from '@angular/core/testing';
import { findDemoUser } from './demo-users';
import { MockCaller, MockDatabase } from './mock-database';
import { SEED_ACCOUNT_NUMBERS as N } from './mock-seed';
import { MOCK_RULES, MockHttpError } from './mock-state';

const caller = (key: string): MockCaller => {
  const user = findDemoUser(key)!;
  return { id: user.sub, roles: user.roles };
};

const alice = caller('alice');
const bob = caller('bob');
const admin = caller('admin');

describe('MockDatabase', () => {
  let db: MockDatabase;

  /** Moves the clock past the simulated fraud check. */
  const runFraudCheck = () => vi.setSystemTime(Date.now() + MOCK_RULES.fraudCheckDelayMs + 1);
  const balance = (accountNumber: string, as: MockCaller = admin) =>
    db.readableAccount(accountNumber, as).balance;
  const expectHttpError = (fn: () => unknown, status: number) => {
    try {
      fn();
    } catch (error) {
      expect(error).toBeInstanceOf(MockHttpError);
      expect((error as MockHttpError).status).toBe(status);
      return error as MockHttpError;
    }
    throw new Error(`expected an HTTP ${status} error`);
  };

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-01T10:00:00Z'));
    TestBed.configureTestingModule({});
    db = TestBed.inject(MockDatabase);
    db.reset();
  });

  afterEach(() => vi.useRealTimers());

  describe('accounts', () => {
    it('lists only the caller’s accounts', () => {
      expect(db.myAccounts(alice).map((a) => a.accountNumber)).toEqual([
        N.aliceSavings,
        N.aliceCurrent,
      ]);
      expect(db.myAccounts(bob).map((a) => a.accountNumber)).toEqual([N.bobCurrent]);
    });

    it('lets the owner and admins read an account, and forbids others', () => {
      expect(db.readableAccount(N.aliceSavings, alice).accountNumber).toBe(N.aliceSavings);
      expect(db.readableAccount(N.aliceSavings, admin).accountNumber).toBe(N.aliceSavings);
      expectHttpError(() => db.readableAccount(N.aliceSavings, bob), 403);
    });

    it('answers 404 for an unknown account', () => {
      expectHttpError(() => db.readableAccount('000000000000', admin), 404);
    });

    it('opens an account with a 12-digit number and the savings limit', () => {
      const account = db.createAccount(
        {
          accountHolderName: 'Bob Martin',
          email: 'bob.savings@example.com',
          phone: '+33 6 00 00 00 00',
          accountType: 'SAVINGS',
          initialDeposit: 500,
        },
        bob,
      );

      expect(account.accountNumber).toMatch(/^[1-9]\d{11}$/);
      expect(account.status).toBe('ACTIVE');
      expect(account.dailyTransactionLimit).toBe(MOCK_RULES.savingsDailyLimit);
      expect(db.myAccounts(bob)).toHaveLength(2);
    });

    it('refuses a second account with the same email', () => {
      const error = expectHttpError(
        () =>
          db.createAccount(
            {
              accountHolderName: 'Alice',
              email: 'ALICE@example.com',
              phone: '1234567',
              accountType: 'CURRENT',
              initialDeposit: 0,
            },
            alice,
          ),
        400,
      );
      expect(JSON.stringify(error.body)).toContain('account already exists');
    });

    it('lets an admin block an account', () => {
      db.blockAccount(N.bobCurrent, admin);
      expect(db.readableAccount(N.bobCurrent, admin).status).toBe('BLOCKED');
    });
  });

  describe('transfers', () => {
    it('debits the sender at once and credits the receiver after the fraud check', () => {
      const before = { alice: balance(N.aliceSavings), bob: balance(N.bobCurrent) };

      const transfer = db.transfer(
        { senderAccountNumber: N.aliceSavings, receiverAccountNumber: N.bobCurrent, amount: 500 },
        alice,
      );

      expect(transfer.status).toBe('PROCESSING');
      expect(balance(N.aliceSavings)).toBeCloseTo(before.alice - 500);
      expect(balance(N.bobCurrent)).toBeCloseTo(before.bob);

      runFraudCheck();
      expect(db.transaction(transfer.id, alice).status).toBe('COMPLETED');
      expect(balance(N.bobCurrent)).toBeCloseTo(before.bob + 500);
    });

    it('does not expose internal fields in the response', () => {
      const transfer = db.transfer(
        { senderAccountNumber: N.aliceSavings, receiverAccountNumber: N.bobCurrent, amount: 10 },
        alice,
      );
      expect(transfer).not.toHaveProperty('initiatedBy');
      expect(transfer).not.toHaveProperty('fraudCheckAt');
    });

    it('forbids transfers from someone else’s account', () => {
      expectHttpError(
        () =>
          db.transfer(
            {
              senderAccountNumber: N.aliceSavings,
              receiverAccountNumber: N.bobCurrent,
              amount: 10,
            },
            bob,
          ),
        403,
      );
    });

    it('refuses an amount above the balance', () => {
      const error = expectHttpError(
        () =>
          db.transfer(
            {
              senderAccountNumber: N.aliceCurrent,
              receiverAccountNumber: N.bobCurrent,
              amount: 1_000_000,
            },
            alice,
          ),
        400,
      );
      expect(JSON.stringify(error.body)).toContain('Insufficient balance');
    });

    it('refuses transfers from a blocked account', () => {
      db.blockAccount(N.aliceCurrent, admin);
      expectHttpError(
        () =>
          db.transfer(
            {
              senderAccountNumber: N.aliceCurrent,
              receiverAccountNumber: N.bobCurrent,
              amount: 10,
            },
            alice,
          ),
        400,
      );
    });

    it('only shows a transfer to its initiator and admins', () => {
      const transfer = db.transfer(
        { senderAccountNumber: N.aliceSavings, receiverAccountNumber: N.bobCurrent, amount: 10 },
        alice,
      );
      expect(db.transaction(transfer.id, admin).id).toBe(transfer.id);
      expectHttpError(() => db.transaction(transfer.id, bob), 403);
    });

    it('lists the history of an account newest first, for its owner only', () => {
      const transfer = db.transfer(
        { senderAccountNumber: N.aliceSavings, receiverAccountNumber: N.bobCurrent, amount: 10 },
        alice,
      );
      expect(db.history(N.aliceSavings, alice)[0].id).toBe(transfer.id);
      expectHttpError(() => db.history(N.aliceSavings, bob), 403);
    });
  });

  describe('fraud check and OTP', () => {
    /** Alice usually sends about €700 from savings: €9,000 is an amount spike. */
    const suspiciousTransfer = () => {
      const transfer = db.transfer(
        { senderAccountNumber: N.aliceSavings, receiverAccountNumber: N.bobCurrent, amount: 9000 },
        alice,
      );
      runFraudCheck();
      expect(db.transaction(transfer.id, alice).status).toBe('PENDING_VERIFICATION');
      return transfer;
    };
    const otpFor = (transactionId: string) =>
      db.mailbox().find((mail) => mail.transactionId === transactionId)!.otp;

    it('holds a suspicious transfer and emails a 6-digit OTP', () => {
      const transfer = suspiciousTransfer();
      expect(otpFor(transfer.id)).toMatch(/^\d{6}$/);
      expect(db.mailbox()[0].to).toBe('alice@example.com');
    });

    it('holds a transfer of more than 90% of the balance', () => {
      const amount = Math.floor(balance(N.aliceCurrent) * 0.95);
      const transfer = db.transfer(
        { senderAccountNumber: N.aliceCurrent, receiverAccountNumber: N.bobCurrent, amount },
        alice,
      );
      runFraudCheck();
      expect(db.transaction(transfer.id, alice).status).toBe('PENDING_VERIFICATION');
    });

    it('completes the transfer with the right OTP', () => {
      const bobBefore = balance(N.bobCurrent);
      const transfer = suspiciousTransfer();

      const result = db.verifyOtp(transfer.id, otpFor(transfer.id), alice);

      expect(result.status).toBe('COMPLETED');
      expect(balance(N.bobCurrent)).toBeCloseTo(bobBefore + 9000);
    });

    it('reports the attempts left after a wrong OTP', () => {
      const transfer = suspiciousTransfer();
      const wrong = otpFor(transfer.id) === '000000' ? '111111' : '000000';

      const error = expectHttpError(() => db.verifyOtp(transfer.id, wrong, alice), 400);

      expect(error.body).toEqual({
        error: 'wrong otp',
        attemptsLeft: MOCK_RULES.maxOtpAttempts - 1,
      });
    });

    it('refunds and blocks the account after too many wrong OTPs', () => {
      const aliceBefore = balance(N.aliceSavings);
      const transfer = suspiciousTransfer();
      const wrong = otpFor(transfer.id) === '000000' ? '111111' : '000000';

      for (let attempt = 1; attempt < MOCK_RULES.maxOtpAttempts; attempt++) {
        expectHttpError(() => db.verifyOtp(transfer.id, wrong, alice), 400);
      }
      const result = db.verifyOtp(transfer.id, wrong, alice);

      expect(result.status).toBe('FLAGGED');
      expect(balance(N.aliceSavings)).toBeCloseTo(aliceBefore);
      expect(db.readableAccount(N.aliceSavings, alice).status).toBe('BLOCKED');
    });

    it('refunds the sender when the OTP has expired', () => {
      const aliceBefore = balance(N.aliceSavings);
      const transfer = suspiciousTransfer();
      vi.setSystemTime(Date.now() + MOCK_RULES.otpLifespanMs + 1);

      const result = db.verifyOtp(transfer.id, otpFor(transfer.id), alice);

      expect(result.status).toBe('FLAGGED');
      expect(result.failureReason).toContain('otp expired');
      expect(balance(N.aliceSavings)).toBeCloseTo(aliceBefore);
    });

    it('refuses an OTP for a transfer that is not waiting for one', () => {
      const transfer = db.transfer(
        { senderAccountNumber: N.aliceSavings, receiverAccountNumber: N.bobCurrent, amount: 10 },
        alice,
      );
      expectHttpError(() => db.verifyOtp(transfer.id, '123456', alice), 400);
    });
  });

  describe('payments', () => {
    it('creates a Razorpay order into the caller’s own account', () => {
      const order = db.createPaymentOrder({ accountNumber: N.aliceSavings, amount: 250 }, alice);
      expect(order.status).toBe('CREATED');
      expect(order.amount).toBe(250);
      expect(order.razorpayOrderId).toMatch(/^order_/);
    });

    it('forbids paying into someone else’s account', () => {
      expectHttpError(
        () => db.createPaymentOrder({ accountNumber: N.aliceSavings, amount: 250 }, bob),
        403,
      );
    });
  });

  describe('audit trail', () => {
    it('records denied access attempts', () => {
      expectHttpError(() => db.readableAccount(N.aliceSavings, bob), 403);
      const [latest] = db.searchAudit({ actor: bob.id, action: 'ACCOUNT_READ' });
      expect(latest.outcome).toBe('DENIED');
      expect(latest.resourceId).toBe(N.aliceSavings);
    });

    it('filters and pages events', () => {
      const denied = db.searchAudit({ outcome: 'DENIED' });
      expect(denied.length).toBeGreaterThan(0);
      expect(denied.every((event) => event.outcome === 'DENIED')).toBe(true);

      const firstPage = db.searchAudit({ size: 2, page: 0 });
      const secondPage = db.searchAudit({ size: 2, page: 1 });
      expect(firstPage).toHaveLength(2);
      expect(secondPage[0].eventId).not.toBe(firstPage[0].eventId);
    });
  });

  it('keeps its state across instances through localStorage', () => {
    db.blockAccount(N.bobCurrent, admin);
    const reloaded = new MockDatabase();
    expect(reloaded.readableAccount(N.bobCurrent, admin).status).toBe('BLOCKED');
  });
});
