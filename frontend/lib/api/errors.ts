/**
 * Shared API error type. Lives in a directive-free module so both
 * `client.ts` ("use client") and `server.ts` ("server-only") can import it.
 */
export class ApiError extends Error {
  status: number;
  details: unknown;
  constructor(message: string, status: number, details: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
