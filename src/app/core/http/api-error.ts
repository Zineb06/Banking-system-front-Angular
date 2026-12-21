import { HttpErrorResponse } from '@angular/common/http';

/**
 * The one error shape components deal with, whatever the service returned
 * (Spring error JSON, plain text, a custom body like the wrong-OTP response, or nothing).
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Parsed response body, for callers that need more than the message. */
    readonly body: unknown = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

const DEFAULT_MESSAGES: Record<number, string> = {
  0: 'The banking services cannot be reached. Check your connection and try again.',
  400: 'The request was not accepted. Check the values and try again.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You are not allowed to do this.',
  404: 'Nothing was found.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'Something went wrong on our side. Please try again.',
  503: 'The service is temporarily unavailable. Please try again shortly.',
};

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof HttpErrorResponse) {
    return new ApiError(error.status, messageFrom(error), error.error ?? null);
  }
  return new ApiError(-1, error instanceof Error ? error.message : 'Unexpected error.');
}

/** Picks a message a person can read from the many shapes Spring Boot services return. */
function messageFrom(error: HttpErrorResponse): string {
  const body: unknown = error.error;
  const fallback = DEFAULT_MESSAGES[error.status] ?? DEFAULT_MESSAGES[500];

  if (typeof body === 'string' && body.trim() && !body.trim().startsWith('<')) {
    return body.trim();
  }
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    // Spring's default error JSON has "error": "Bad Request", which is not helpful on its own.
    for (const key of ['message', 'detail', 'error']) {
      const value = record[key];
      if (typeof value === 'string' && value.trim() && value !== error.statusText) {
        return value;
      }
    }
  }
  return fallback;
}
