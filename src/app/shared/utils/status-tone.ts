import {
  AccountStatus,
  AuditOutcome,
  PaymentStatus,
  TransactionStatus,
} from '@core/models/banking.models';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export type KnownStatus = AccountStatus | TransactionStatus | PaymentStatus | AuditOutcome;

/** One colour per status, for every enum the backend returns. */
const STATUS_TONES: Record<KnownStatus, Tone> = {
  // accounts
  ACTIVE: 'success',
  BLOCKED: 'danger',
  CLOSED: 'neutral',
  // transactions
  PENDING: 'info',
  PROCESSING: 'info',
  PENDING_VERIFICATION: 'warning',
  COMPLETED: 'success',
  FLAGGED: 'danger',
  FAILED: 'danger',
  // payments
  CREATED: 'info',
  REFUNDED: 'neutral',
  // audit
  SUCCESS: 'success',
  FAILURE: 'warning',
  DENIED: 'danger',
};

export function statusTone(status: string): Tone {
  return STATUS_TONES[status as KnownStatus] ?? 'neutral';
}
