import { Account, AuditEvent, Transaction } from '@core/models/banking.models';

/** A transaction as transaction-service stores it (initiatedBy is not in the response). */
export interface StoredTransaction extends Transaction {
  initiatedBy: string;
  /** When the simulated fraud check runs, for PROCESSING transfers (epoch ms). */
  fraudCheckAt?: number;
}

export interface StoredOtp {
  otp: string;
  attempts: number;
  expiresAt: number;
}

/** What notification-service would have emailed (Mailpit locally). */
export interface MockEmail {
  id: string;
  to: string;
  subject: string;
  body: string;
  transactionId: string;
  otp: string;
  sentAt: string;
}

export interface MockState {
  version: number;
  accounts: Account[];
  transactions: StoredTransaction[];
  auditEvents: AuditEvent[];
  /** Redis "verification otp : {id}" keys. */
  otps: Record<string, StoredOtp>;
  /** Redis "fraud:velocity{account}": check times within the last minute. */
  velocity: Record<string, number[]>;
  /** Redis "fraud:avg_amount{account}": running average of transfer amounts. */
  averages: Record<string, number>;
  mailbox: MockEmail[];
}

export const MOCK_STATE_VERSION = 1;

/** Same values as fraud-detection-service/application.yaml and TransactionService. */
export const MOCK_RULES = {
  maxTransactionsPerMinute: 5,
  suspiciousAmountMultiplier: 5,
  maxBalancePercentage: 0.9,
  maxOtpAttempts: 3,
  otpLifespanMs: 5 * 60_000,
  fraudCheckDelayMs: 2500,
  savingsDailyLimit: 100_000,
  otherDailyLimit: 500_000,
} as const;

/** An HTTP error the mock backend answers with. */
export class MockHttpError {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {}

  static forbidden(message = 'Access Denied'): MockHttpError {
    return new MockHttpError(403, { status: 403, error: 'Forbidden', message });
  }

  static notFound(message: string): MockHttpError {
    return new MockHttpError(404, { status: 404, error: 'Not Found', message });
  }

  static badRequest(message: string): MockHttpError {
    return new MockHttpError(400, { status: 400, error: 'Bad Request', message });
  }
}
