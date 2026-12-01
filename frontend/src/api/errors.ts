import type { AxiosError } from 'axios';

// Kept apart from client.ts so code shipped in the canvas SDK can read API
// errors without bundling axios.
export function describeError(error: unknown, fallback: string): string {
  const err = error as AxiosError<{ message?: string }>;
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.request && !err.response) return 'Can’t reach the server. Check your connection.';
  return fallback;
}

export function statusOf(error: unknown): number | undefined {
  return (error as AxiosError)?.response?.status;
}
