/** Mirrors audit-service: entity/AuditEvent and the AuditController query. */

export const AUDIT_OUTCOMES = ['SUCCESS', 'FAILURE', 'DENIED'] as const;
export type AuditOutcome = (typeof AUDIT_OUTCOMES)[number];

/** Actions the services publish today; the API accepts any string. */
export const KNOWN_AUDIT_ACTIONS = [
  'ACCOUNT_CREATED',
  'ACCOUNT_BLOCKED',
  'TRANSFER_INITIATED',
  'TRANSFER_COMPLETED',
  'TRANSFER_REFUNDED',
  'OTP_VERIFICATION',
  'TRANSACTION_READ',
  'TRANSACTION_HISTORY_READ',
  'PAYMENT_ORDER_CREATED',
  'PAYMENT_WEBHOOK',
] as const;

export interface AuditEvent {
  eventId: string;
  /** ISO Instant (UTC). */
  occurredAt: string;
  receivedAt: string;
  service: string;
  /** Keycloak user id, "system:...", "razorpay" or "anonymous". */
  actor: string;
  action: string;
  resourceType: string | null;
  resourceId: string | null;
  outcome: AuditOutcome;
  ip: string | null;
  /** Extra facts as a JSON string. */
  details: string | null;
}

/** GET /api/v1/audit/events query. Size is capped at 200 by the backend. */
export interface AuditSearchQuery {
  actor?: string;
  action?: string;
  resourceId?: string;
  outcome?: AuditOutcome | '';
  page?: number;
  size?: number;
}

export const AUDIT_MAX_PAGE_SIZE = 200;
