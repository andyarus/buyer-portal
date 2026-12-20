// Leave time for the serverless function to start and return the database result.
export const NEON_QUERY_TIMEOUT_MS = 12_500
export const ORDER_REQUEST_TIMEOUT_MS = NEON_QUERY_TIMEOUT_MS + 3_500
