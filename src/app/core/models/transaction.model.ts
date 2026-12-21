/** Mirrors transaction-service: entity/TransactionStatus, entity/TransactionType, dto/*. */

export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'PAYMENT';

/**
 * Saga lifecycle:
 * PROCESSING -> COMPLETED (fraud check clean)
 * PROCESSING -> PENDING_VERIFICATION (suspicious, OTP emailed) -> COMPLETED | FLAGGED (refunded)
 */
export const TRANSACTION_STATUSES = [
  'PENDING',
  'PROCESSING',
  'PENDING_VERIFICATION',
  'COMPLETED',
  'FLAGGED',
  'FAILED',
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

/** Statuses after which the saga will not move any more. */
export const FINAL_TRANSACTION_STATUSES: readonly TransactionStatus[] = [
  'COMPLETED',
  'FLAGGED',
  'FAILED',
];

export interface Transaction {
  id: string;
  senderAccountNumber: string;
  receiverAccountNumber: string;
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
  description: string | null;
  failureReason: string | null;
  referenceNumber: string;
  createdAt: string;
  completedAt: string | null;
}

/** POST /api/v1/transactions/transfer */
export interface TransferRequest {
  senderAccountNumber: string;
  receiverAccountNumber: string;
  amount: number;
  description?: string;
}

/** Body of the 400 returned by POST /transactions/{id}/verify for a wrong OTP. */
export interface WrongOtpResponse {
  error: 'wrong otp';
  attemptsLeft: number;
}

/** Backend rules, shown to users so the fraud check is not a black box. */
export const OTP_RULES = {
  length: 6,
  maxAttempts: 3,
  expiresInMinutes: 5,
} as const;
