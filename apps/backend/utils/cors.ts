import type { Request } from 'express';
import { backendEnv, getConfiguredCorsOrigins } from '../config/env.js';

const canonicalFrontendOrigins = new Set([
  'https://www.paikarmart.com',
  'https://paikarmart.com',
  'https://paikarmart-web.vercel.app',
]);

/**
 * Resolves authoritative request hosts without trusting client-spoofable
 * X-Forwarded-Host headers directly.
 */
export function resolveRequestHosts(req: Pick<Request, 'get' | 'hostname'>): string[] {
  const directHost = (req.get('host') || '').trim().toLowerCase();
  const hostname = (req.hostname || '').trim().toLowerCase();
  return Array.from(new Set([directHost, hostname].filter(Boolean)));
}

export function isAllowedApiOrigin(
  origin: string | undefined,
  req: Pick<Request, 'get' | 'hostname'>,
  configuredOrigins: Set<string> = getConfiguredCorsOrigins(),
  isProduction: boolean = backendEnv.isProduction
): boolean {
  if (!origin) return true;
  const hosts = resolveRequestHosts(req);
  const normalizedOrigin = origin.toLowerCase();
  const isSameHost = hosts.some(
    (h) => normalizedOrigin === `https://${h}` || normalizedOrigin === `http://${h}`
  );
  if (isSameHost) return true;
  if (!isProduction) {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
    if (/^https:\/\/(ais-dev|ais-pre)-[a-z0-9-]+\.[a-z0-9.-]+\.run\.app$/i.test(origin)) return true;
  }
  return canonicalFrontendOrigins.has(origin) || configuredOrigins.has(origin);
}
