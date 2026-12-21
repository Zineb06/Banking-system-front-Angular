import { Account, AuditEvent, AuditOutcome } from '@core/models/banking.models';
import { findDemoUser } from './demo-users';
import { MOCK_STATE_VERSION, MockState, StoredTransaction } from './mock-state';
import { instant, localDateTime, minutesAgo, uuid } from './mock-time';

const alice = findDemoUser('alice')!;
const bob = findDemoUser('bob')!;
const admin = findDemoUser('admin')!;
const CHRIS_ID = '5d6e7f80-9a1b-4c2d-8e3f-c4415000004';

export const SEED_ACCOUNT_NUMBERS = {
  aliceSavings: '482901735624',
  aliceCurrent: '739218460523',
  bobCurrent: '218745920145',
  chrisBlocked: '905271643802',
} as const;

const DAY = 24 * 60;

/** A fresh demo world. Times are relative to now so the data always looks recent. */
export function createSeedState(): MockState {
  const n = SEED_ACCOUNT_NUMBERS;
  const accounts: Account[] = [
    account(
      'a1',
      n.aliceSavings,
      alice.sub,
      'Alice Demo',
      alice.email,
      'SAVINGS',
      28450.75,
      120 * DAY,
    ),
    account(
      'a2',
      n.aliceCurrent,
      alice.sub,
      'Alice Demo',
      'alice.work@example.com',
      'CURRENT',
      4680.2,
      60 * DAY,
    ),
    account('b1', n.bobCurrent, bob.sub, 'Bob Martin', bob.email, 'CURRENT', 9120, 90 * DAY),
    {
      ...account(
        'c1',
        n.chrisBlocked,
        CHRIS_ID,
        'Chris Lee',
        'chris@example.com',
        'SAVINGS',
        310.4,
        200 * DAY,
      ),
      status: 'BLOCKED',
    },
  ];

  const transactions: StoredTransaction[] = [
    transfer(n.aliceSavings, n.bobCurrent, 1250, 'Rent share — December', 'COMPLETED', 2 * DAY),
    transfer(n.aliceCurrent, n.bobCurrent, 42.5, 'Dinner', 'COMPLETED', 3 * DAY),
    transfer(n.aliceSavings, n.aliceCurrent, 600, 'Monthly budget', 'COMPLETED', 9 * DAY),
    {
      ...transfer(n.aliceSavings, '140592837461', 9800, 'Car deposit', 'FLAGGED', 5 * DAY),
      failureReason:
        'otp expired.. transaction cancelled.. amount refunded saga compensation completed.. amount refunded',
    },
    transfer(n.aliceCurrent, n.bobCurrent, 120, 'Concert tickets', 'COMPLETED', 12 * DAY),
    transfer(n.aliceSavings, n.bobCurrent, 300, 'Birthday gift', 'COMPLETED', 25 * DAY),
    transfer(n.bobCurrent, n.aliceCurrent, 75, 'Groceries', 'COMPLETED', 4 * DAY, bob.sub),
  ];

  const auditEvents: AuditEvent[] = [
    audit(
      'account-service',
      alice.sub,
      'ACCOUNT_CREATED',
      'ACCOUNT',
      n.aliceSavings,
      'SUCCESS',
      120 * DAY,
      { accountType: 'SAVINGS' },
    ),
    audit(
      'account-service',
      alice.sub,
      'ACCOUNT_CREATED',
      'ACCOUNT',
      n.aliceCurrent,
      'SUCCESS',
      60 * DAY,
      { accountType: 'CURRENT' },
    ),
    audit(
      'account-service',
      bob.sub,
      'ACCOUNT_CREATED',
      'ACCOUNT',
      n.bobCurrent,
      'SUCCESS',
      90 * DAY,
      { accountType: 'CURRENT' },
    ),
    ...transactions.flatMap((t) => transferAudit(t)),
    audit(
      'transaction-service',
      alice.sub,
      'OTP_VERIFICATION',
      'TRANSACTION',
      transactions[3].id,
      'FAILURE',
      5 * DAY - 6,
      { reason: 'otp expired' },
    ),
    audit(
      'transaction-service',
      'system:transaction-service',
      'TRANSFER_REFUNDED',
      'TRANSACTION',
      transactions[3].id,
      'SUCCESS',
      5 * DAY - 6,
      { reason: 'otp expired.. transaction cancelled.. amount refunded' },
    ),
    audit(
      'transaction-service',
      bob.sub,
      'TRANSACTION_HISTORY_READ',
      'ACCOUNT',
      n.aliceSavings,
      'DENIED',
      3 * DAY,
    ),
    audit(
      'account-service',
      'system:fraud-detection',
      'ACCOUNT_BLOCKED',
      'ACCOUNT',
      n.chrisBlocked,
      'SUCCESS',
      1 * DAY,
    ),
    audit(
      'payment-service',
      'unknown',
      'PAYMENT_WEBHOOK',
      'PAYMENT',
      null,
      'DENIED',
      1 * DAY - 30,
      { reason: 'missing or invalid signature' },
    ),
    audit(
      'account-service',
      admin.sub,
      'ACCOUNT_BLOCKED',
      'ACCOUNT',
      '660192837465',
      'SUCCESS',
      7 * DAY,
    ),
  ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  return {
    version: MOCK_STATE_VERSION,
    accounts,
    transactions,
    auditEvents,
    otps: {},
    velocity: {},
    averages: { [n.aliceSavings]: 700, [n.aliceCurrent]: 90, [n.bobCurrent]: 75 },
    mailbox: [],
  };
}

function account(
  id: string,
  accountNumber: string,
  ownerId: string,
  accountHolderName: string,
  email: string,
  accountType: Account['accountType'],
  balance: number,
  createdMinutesAgo: number,
): Account {
  return {
    id: `${id}-${uuid().slice(0, 8)}`,
    accountNumber,
    accountHolderName,
    ownerId,
    email,
    phone: '+33 6 12 34 56 78',
    accountType,
    status: 'ACTIVE',
    balance,
    dailyTransactionLimit: accountType === 'SAVINGS' ? 100_000 : 500_000,
    createdAt: localDateTime(minutesAgo(createdMinutesAgo)),
  };
}

function transfer(
  from: string,
  to: string,
  amount: number,
  description: string,
  status: StoredTransaction['status'],
  createdMinutesAgo: number,
  initiatedBy = alice.sub,
): StoredTransaction {
  const createdAt = minutesAgo(createdMinutesAgo);
  return {
    id: uuid(),
    senderAccountNumber: from,
    receiverAccountNumber: to,
    amount,
    type: 'TRANSFER',
    status,
    description,
    failureReason: null,
    referenceNumber: uuid(),
    createdAt: localDateTime(createdAt),
    completedAt: localDateTime(new Date(createdAt.getTime() + 3000)),
    initiatedBy,
  };
}

function transferAudit(t: StoredTransaction): AuditEvent[] {
  const minutes = (Date.now() - new Date(t.createdAt).getTime()) / 60_000;
  const events = [
    audit(
      'transaction-service',
      t.initiatedBy,
      'TRANSFER_INITIATED',
      'TRANSACTION',
      t.id,
      'SUCCESS',
      minutes,
      {
        from: t.senderAccountNumber,
        to: t.receiverAccountNumber,
        amount: t.amount.toFixed(2),
      },
    ),
  ];
  if (t.status === 'COMPLETED') {
    events.push(
      audit(
        'transaction-service',
        'system:fraud-detection',
        'TRANSFER_COMPLETED',
        'TRANSACTION',
        t.id,
        'SUCCESS',
        minutes - 0.05,
      ),
    );
  }
  return events;
}

export function audit(
  service: string,
  actor: string,
  action: string,
  resourceType: string | null,
  resourceId: string | null,
  outcome: AuditOutcome,
  occurredMinutesAgo = 0,
  details?: Record<string, unknown>,
): AuditEvent {
  const occurred = minutesAgo(occurredMinutesAgo);
  return {
    eventId: uuid(),
    occurredAt: instant(occurred),
    receivedAt: instant(new Date(occurred.getTime() + 40)),
    service,
    actor,
    action,
    resourceType,
    resourceId,
    outcome,
    ip: actor.startsWith('system:') ? '10.0.0.12' : '192.168.1.24',
    details: details ? JSON.stringify(details) : null,
  };
}
