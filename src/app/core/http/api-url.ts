import { environment } from '@env/environment';

/** Every backend route goes through the gateway under /api/v1. */
export const API_PREFIX = '/api/v1';

export function apiUrl(path: string): string {
  return `${environment.apiGatewayUrl}${API_PREFIX}${path}`;
}

export function isApiRequest(url: string): boolean {
  return url.startsWith(`${environment.apiGatewayUrl}${API_PREFIX}/`);
}
