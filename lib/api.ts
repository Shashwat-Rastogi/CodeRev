/** Browser helper: sends JSON and turns every failure into an error with a readable message. */
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function requestJson<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, body === undefined
      ? { signal }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (error: unknown) {
    if (signal?.aborted) throw error;
    throw new ApiError('AlgoLamp could not be reached. Check your connection and try again.', 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(data?.error || 'Something went wrong. Please try again.', response.status);
  return data as T;
}
