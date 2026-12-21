import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, toApiError } from './api-error';

const httpError = (status: number, error: unknown, statusText = 'Error') =>
  new HttpErrorResponse({ status, error, statusText });

describe('toApiError', () => {
  it('returns an ApiError unchanged', () => {
    const error = new ApiError(400, 'nope');
    expect(toApiError(error)).toBe(error);
  });

  it('uses the message of a Spring error body', () => {
    const error = toApiError(
      httpError(
        400,
        { status: 400, error: 'Bad Request', message: 'Insufficient balance' },
        'Bad Request',
      ),
    );
    expect(error.status).toBe(400);
    expect(error.message).toBe('Insufficient balance');
  });

  it('keeps the parsed body for callers that need it', () => {
    const body = { error: 'wrong otp', attemptsLeft: 2 };
    const error = toApiError(httpError(400, body));
    expect(error.message).toBe('wrong otp');
    expect(error.body).toEqual(body);
  });

  it('ignores an "error" field that only repeats the status text', () => {
    const error = toApiError(httpError(404, { error: 'Not Found' }, 'Not Found'));
    expect(error.message).toBe('Nothing was found.');
  });

  it('uses a plain text body', () => {
    expect(toApiError(httpError(400, '  account already exists  ')).message).toBe(
      'account already exists',
    );
  });

  it('ignores HTML error pages', () => {
    expect(toApiError(httpError(503, '<html>Bad gateway</html>')).message).toBe(
      'The service is temporarily unavailable. Please try again shortly.',
    );
  });

  it('describes network failures', () => {
    const error = toApiError(httpError(0, null));
    expect(error.isNetworkError).toBe(true);
    expect(error.message).toContain('cannot be reached');
  });

  it('falls back to the 500 message for unknown statuses', () => {
    expect(toApiError(httpError(418, null)).message).toBe(
      'Something went wrong on our side. Please try again.',
    );
  });

  it('wraps unexpected errors', () => {
    const error = toApiError(new Error('boom'));
    expect(error.status).toBe(-1);
    expect(error.message).toBe('boom');
  });

  it('exposes status helpers', () => {
    expect(new ApiError(401, '').isUnauthorized).toBe(true);
    expect(new ApiError(403, '').isForbidden).toBe(true);
    expect(new ApiError(404, '').isNotFound).toBe(true);
  });
});
