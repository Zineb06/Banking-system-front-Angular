import { Injectable, signal } from '@angular/core';
import {
  Account,
  AuditEvent,
  AuditOutcome,
  AuditSearchQuery,
  AUDIT_MAX_PAGE_SIZE,
  CreateAccountRequest,
  CreatePaymentRequest,
  PaymentOrder,
  Role,
  Transaction,
  TransferRequest,
} from '@core/models/banking.models';
import { audit, createSeedState } from './mock-seed';
import {
  MOCK_RULES,
  MOCK_STATE_VERSION,
  MockEmail,
  MockHttpError,
  MockState,
  StoredTransaction,
} from './mock-state';
import { localDateTime, randomDigits, uuid } from './mock-time';

export interface MockCaller {
  id: string;
  roles: Role[];
}

const STORAGE_KEY = 'banking.mock-backend';

/**
 * In-memory copy of what the services do with their databases, Redis and Kafka,
 * kept in localStorage so the demo survives a reload. Each method follows the
 * matching Java service method; comments name it.
 */
@Injectable({ providedIn: 'root' })
export class MockDatabase {
  private state: MockState = this.load();
  /** OTP emails, for the demo inbox. */
  readonly mailbox = signal<MockEmail[]>(this.state.mailbox);

  reset(): void {
    this.state = createSeedState();
    this.save();
  }

  // ---------------------------------------------------------------- account-service

  /** AccountService.createAccount */
  createAccount(request: CreateAccountRequest, caller: MockCaller): Account {
    if (this.state.accounts.some((a) => a.email.toLowerCase() === request.email.toLowerCase())) {
      throw MockHttpError.badRequest(`account already exists for this email : ${request.email}`);
    }
    const account: Account = {
      id: uuid(),
      accountNumber: this.newAccountNumber(),
      accountHolderName: request.accountHolderName,
      ownerId: caller.id,
      email: request.email,
      phone: request.phone,
      accountType: request.accountType,
      status: 'ACTIVE',
      balance: request.initialDeposit,
      dailyTransactionLimit:
        request.accountType === 'SAVINGS'
          ? MOCK_RULES.savingsDailyLimit
          : MOCK_RULES.otherDailyLimit,
      createdAt: localDateTime(),
    };
    this.state.accounts.push(account);
    this.audit(
      'account-service',
      caller.id,
      'ACCOUNT_CREATED',
      'ACCOUNT',
      account.accountNumber,
      'SUCCESS',
      {
        accountType: account.accountType,
      },
    );
    this.save();
    return account;
  }

  /** AccountService.getMyAccounts */
  myAccounts(caller: MockCaller): Account[] {
    this.advanceSagas();
    return this.state.accounts
      .filter((a) => a.ownerId === caller.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /** AccountService.findReadableAccount: owner, admin or service. */
  readableAccount(accountNumber: string, caller: MockCaller): Account {
    this.advanceSagas();
    const account = this.findAccount(accountNumber);
    if (account.ownerId !== caller.id && !caller.roles.includes('ADMIN')) {
      this.audit('account-service', caller.id, 'ACCOUNT_READ', 'ACCOUNT', accountNumber, 'DENIED');
      this.save();
      throw MockHttpError.forbidden('not your account');
    }
    return account;
  }

  /** AccountService.blockAccount (admin) */
  blockAccount(accountNumber: string, caller: MockCaller): void {
    const account = this.findAccount(accountNumber);
    account.status = 'BLOCKED';
    this.audit(
      'account-service',
      caller.id,
      'ACCOUNT_BLOCKED',
      'ACCOUNT',
      accountNumber,
      'SUCCESS',
    );
    this.save();
  }

  // ------------------------------------------------------------ transaction-service

  /** TransactionService.transfer: saga step 1, the fraud check runs a moment later. */
  transfer(request: TransferRequest, caller: MockCaller): Transaction {
    const sender = this.findAccount(request.senderAccountNumber);
    if (sender.ownerId !== caller.id) {
      this.audit(
        'transaction-service',
        caller.id,
        'TRANSFER_INITIATED',
        'ACCOUNT',
        sender.accountNumber,
        'DENIED',
        {
          reason: 'sender account is not owned by the caller',
        },
      );
      this.save();
      throw MockHttpError.forbidden('you can only transfer from your own account');
    }
    // AccountService.deductBalance
    if (sender.status !== 'ACTIVE') {
      throw MockHttpError.badRequest(`Account not active ${sender.accountNumber}`);
    }
    if (sender.balance < request.amount) {
      throw MockHttpError.badRequest(`Insufficient balance in account : ${sender.accountNumber}`);
    }
    sender.balance = round(sender.balance - request.amount);

    const transaction: StoredTransaction = {
      id: uuid(),
      senderAccountNumber: sender.accountNumber,
      receiverAccountNumber: request.receiverAccountNumber,
      amount: request.amount,
      type: 'TRANSFER',
      status: 'PROCESSING',
      description: request.description ?? null,
      failureReason: null,
      referenceNumber: uuid(),
      createdAt: localDateTime(),
      completedAt: null,
      initiatedBy: caller.id,
      fraudCheckAt: Date.now() + MOCK_RULES.fraudCheckDelayMs,
    };
    this.state.transactions.push(transaction);
    this.audit(
      'transaction-service',
      caller.id,
      'TRANSFER_INITIATED',
      'TRANSACTION',
      transaction.id,
      'SUCCESS',
      {
        from: transaction.senderAccountNumber,
        to: transaction.receiverAccountNumber,
        amount: transaction.amount.toFixed(2),
      },
    );
    this.save();
    return toResponse(transaction);
  }

  /** TransactionService.getTransaction: initiator or admin. */
  transaction(transactionId: string, caller: MockCaller): Transaction {
    this.advanceSagas();
    const transaction = this.findTransaction(transactionId);
    if (transaction.initiatedBy !== caller.id && !caller.roles.includes('ADMIN')) {
      this.audit(
        'transaction-service',
        caller.id,
        'TRANSACTION_READ',
        'TRANSACTION',
        transactionId,
        'DENIED',
      );
      this.save();
      throw MockHttpError.forbidden('not your transaction');
    }
    return toResponse(transaction);
  }

  /** TransactionService.getTransactionHistory: transfers sent from the account. */
  history(accountNumber: string, caller: MockCaller): Transaction[] {
    this.advanceSagas();
    if (!caller.roles.includes('ADMIN')) {
      const account = this.findAccount(accountNumber);
      if (account.ownerId !== caller.id) {
        this.audit(
          'transaction-service',
          caller.id,
          'TRANSACTION_HISTORY_READ',
          'ACCOUNT',
          accountNumber,
          'DENIED',
        );
        this.save();
        throw MockHttpError.forbidden('not your account');
      }
    }
    return this.state.transactions
      .filter((t) => t.senderAccountNumber === accountNumber)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toResponse);
  }

  /** TransactionService.verifyOTP */
  verifyOtp(transactionId: string, otp: string, caller: MockCaller): Transaction {
    this.advanceSagas();
    const transaction = this.findTransaction(transactionId);
    if (transaction.initiatedBy !== caller.id) {
      this.audit(
        'transaction-service',
        caller.id,
        'OTP_VERIFICATION',
        'TRANSACTION',
        transactionId,
        'DENIED',
      );
      this.save();
      throw MockHttpError.forbidden('not your transaction');
    }
    if (transaction.status !== 'PENDING_VERIFICATION') {
      throw MockHttpError.badRequest(
        `Transaction is not waiting for verification : ${transactionId}`,
      );
    }

    const stored = this.state.otps[transactionId];
    if (!stored || stored.expiresAt < Date.now()) {
      delete this.state.otps[transactionId];
      this.compensate(transaction, 'otp expired.. transaction cancelled.. amount refunded');
      this.audit(
        'transaction-service',
        caller.id,
        'OTP_VERIFICATION',
        'TRANSACTION',
        transactionId,
        'FAILURE',
        {
          reason: 'otp expired',
        },
      );
      this.save();
      return toResponse(transaction);
    }

    if (stored.otp !== otp) {
      stored.attempts += 1;
      if (stored.attempts < MOCK_RULES.maxOtpAttempts) {
        const attemptsLeft = MOCK_RULES.maxOtpAttempts - stored.attempts;
        this.audit(
          'transaction-service',
          caller.id,
          'OTP_VERIFICATION',
          'TRANSACTION',
          transactionId,
          'FAILURE',
          {
            reason: 'wrong otp',
            attemptsLeft,
          },
        );
        this.save();
        throw new MockHttpError(400, { error: 'wrong otp', attemptsLeft });
      }
      delete this.state.otps[transactionId];
      const reason = `wrong otp entered ${MOCK_RULES.maxOtpAttempts} times.. transaction cancelled and account blocked`;
      this.compensate(transaction, reason);
      this.findAccount(transaction.senderAccountNumber).status = 'BLOCKED';
      this.audit(
        'account-service',
        'system:fraud-detection',
        'ACCOUNT_BLOCKED',
        'ACCOUNT',
        transaction.senderAccountNumber,
        'SUCCESS',
      );
      this.audit(
        'transaction-service',
        caller.id,
        'OTP_VERIFICATION',
        'TRANSACTION',
        transactionId,
        'FAILURE',
        {
          reason: 'too many wrong otps, account blocked',
        },
      );
      this.save();
      return toResponse(transaction);
    }

    delete this.state.otps[transactionId];
    this.audit(
      'transaction-service',
      caller.id,
      'OTP_VERIFICATION',
      'TRANSACTION',
      transactionId,
      'SUCCESS',
    );
    this.complete(transaction, caller.id);
    this.save();
    return toResponse(transaction);
  }

  // ---------------------------------------------------------------- payment-service

  /** PaymentService.createPaymentOrder: only into an account the caller owns. */
  createPaymentOrder(request: CreatePaymentRequest, caller: MockCaller): PaymentOrder {
    const account = this.findAccount(request.accountNumber);
    if (account.ownerId !== caller.id) {
      this.audit(
        'payment-service',
        caller.id,
        'PAYMENT_ORDER_CREATED',
        'ACCOUNT',
        request.accountNumber,
        'DENIED',
        {
          reason: 'account is not owned by the caller',
        },
      );
      this.save();
      throw MockHttpError.forbidden('you can only pay into your own account');
    }
    const paymentId = uuid();
    this.audit(
      'payment-service',
      caller.id,
      'PAYMENT_ORDER_CREATED',
      'PAYMENT',
      paymentId,
      'SUCCESS',
      {
        accountNumber: request.accountNumber,
        amount: request.amount.toFixed(2),
      },
    );
    this.save();
    return {
      paymentId,
      razorpayOrderId: `order_${uuid().replace(/-/g, '').slice(0, 14)}`,
      amount: request.amount,
      currency: 'EUR',
      status: 'CREATED',
      razorpayKeyId: 'rzp_test_mock',
    };
  }

  // ------------------------------------------------------------------ audit-service

  /** AuditEventRepository.search: exact filters, newest first, paged. */
  searchAudit(query: AuditSearchQuery): AuditEvent[] {
    const page = Math.max(query.page ?? 0, 0);
    const size = Math.min(Math.max(query.size ?? 50, 1), AUDIT_MAX_PAGE_SIZE);
    return this.state.auditEvents
      .filter(
        (e) =>
          (!query.actor || e.actor === query.actor) &&
          (!query.action || e.action === query.action) &&
          (!query.resourceId || e.resourceId === query.resourceId) &&
          (!query.outcome || e.outcome === query.outcome),
      )
      .slice(page * size, page * size + size);
  }

  // ------------------------------------------------------------------- saga steps

  /** Runs the fraud checks that are due (FraudDetectionService.checkTransaction). */
  private advanceSagas(): void {
    const now = Date.now();
    const due = this.state.transactions.filter(
      (t) => t.status === 'PROCESSING' && (t.fraudCheckAt ?? 0) <= now,
    );
    if (!due.length) return;
    due.forEach((transaction) => {
      delete transaction.fraudCheckAt;
      const reason = this.fraudReason(transaction, now);
      if (reason) {
        this.requestVerification(transaction, reason);
      } else {
        this.complete(transaction, 'system:fraud-detection');
      }
    });
    this.save();
  }

  /** FraudDetectionService.performFraudChecks: velocity, amount spike, share of balance. */
  private fraudReason(transaction: StoredTransaction, now: number): string | null {
    const account = transaction.senderAccountNumber;
    const amount = transaction.amount;
    const balanceBefore = this.findAccount(account).balance + amount;

    const recent = (this.state.velocity[account] ?? []).filter((time) => now - time < 60_000);
    recent.push(now);
    this.state.velocity[account] = recent;
    if (recent.length > MOCK_RULES.maxTransactionsPerMinute) {
      return 'too many transactions in 60 seconds -- velocity limit exceeded';
    }

    const average = this.state.averages[account];
    this.state.averages[account] = average === undefined ? amount : round((average + amount) / 2);
    if (average !== undefined && amount > average * MOCK_RULES.suspiciousAmountMultiplier) {
      return 'suspicious transaction amount -- amount exceeds 3x average transactions';
    }

    if (balanceBefore > 0 && amount > balanceBefore * MOCK_RULES.maxBalancePercentage) {
      return 'suspicious transaction : exceeding 90% of account balance';
    }
    return null;
  }

  /** TransactionEventConsumer: stores an OTP for 5 minutes; notification-service emails it. */
  private requestVerification(transaction: StoredTransaction, reason: string): void {
    transaction.status = 'PENDING_VERIFICATION';
    const otp = randomDigits(6);
    this.state.otps[transaction.id] = {
      otp,
      attempts: 0,
      expiresAt: Date.now() + MOCK_RULES.otpLifespanMs,
    };
    const sender = this.findAccount(transaction.senderAccountNumber);
    this.state.mailbox.unshift({
      id: uuid(),
      to: sender.email,
      subject: 'Transaction verification required',
      body: `Dear ${sender.accountHolderName}, a transfer of ${transaction.amount.toFixed(2)} EUR needs your confirmation (${reason}). Your OTP is : ${otp}. It expires in 5 minutes.`,
      transactionId: transaction.id,
      otp,
      sentAt: localDateTime(),
    });
  }

  /** TransactionService.completeTransaction, then account-service credits the receiver. */
  private complete(transaction: StoredTransaction, actor: string): void {
    transaction.status = 'COMPLETED';
    transaction.completedAt = localDateTime();
    const receiver = this.state.accounts.find(
      (a) => a.accountNumber === transaction.receiverAccountNumber && a.status === 'ACTIVE',
    );
    if (receiver) receiver.balance = round(receiver.balance + transaction.amount);
    this.audit(
      'transaction-service',
      actor,
      'TRANSFER_COMPLETED',
      'TRANSACTION',
      transaction.id,
      'SUCCESS',
    );
  }

  /** TransactionService.compensateTransaction: refund the sender, mark FLAGGED. */
  private compensate(transaction: StoredTransaction, reason: string): void {
    const sender = this.findAccount(transaction.senderAccountNumber);
    sender.balance = round(sender.balance + transaction.amount);
    transaction.status = 'FLAGGED';
    transaction.completedAt = localDateTime();
    transaction.failureReason = `${reason} saga compensation completed.. amount refunded at : ${localDateTime()}`;
    this.audit(
      'transaction-service',
      'system:transaction-service',
      'TRANSFER_REFUNDED',
      'TRANSACTION',
      transaction.id,
      'SUCCESS',
      {
        reason,
      },
    );
  }

  // ---------------------------------------------------------------------- helpers

  private findAccount(accountNumber: string): Account {
    const account = this.state.accounts.find((a) => a.accountNumber === accountNumber);
    if (!account) throw MockHttpError.notFound('Account not found');
    return account;
  }

  private findTransaction(transactionId: string): StoredTransaction {
    const transaction = this.state.transactions.find((t) => t.id === transactionId);
    if (!transaction) throw MockHttpError.notFound(`Transaction not found : ${transactionId}`);
    return transaction;
  }

  private newAccountNumber(): string {
    let accountNumber: string;
    do {
      accountNumber = `${1 + (Number(randomDigits(1)) % 9)}${randomDigits(11)}`;
    } while (this.state.accounts.some((a) => a.accountNumber === accountNumber));
    return accountNumber;
  }

  private audit(
    service: string,
    actor: string,
    action: string,
    resourceType: string | null,
    resourceId: string | null,
    outcome: AuditOutcome,
    details?: Record<string, unknown>,
  ): void {
    this.state.auditEvents.unshift(
      audit(service, actor, action, resourceType, resourceId, outcome, 0, details),
    );
  }

  private load(): MockState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as MockState) : null;
      if (parsed?.version === MOCK_STATE_VERSION) return parsed;
    } catch {
      // unreadable: start from the seed
    }
    const seed = createSeedState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }

  private save(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    this.mailbox.set([...this.state.mailbox]);
  }
}

function toResponse({ initiatedBy, fraudCheckAt, ...response }: StoredTransaction): Transaction {
  return { ...response };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
