import { NextResponse } from 'next/server';

/** Request fields that every route treats as text. */
const TEXT_FIELDS = [
  'title', 'slug', 'statement', 'inputFormat', 'outputFormat', 'constraints', 'editorial',
  'problemId', 'problemSlug', 'problemTitle', 'problemStatement', 'problemDescription',
  'code', 'userCode', 'language', 'verdict', 'difficulty',
];

export class InvalidRequestError extends Error {}

/** Reads a JSON object body. Anything that is not one is the caller's mistake, not a server error. */
export async function readJsonObject(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new InvalidRequestError('Invalid JSON request body.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new InvalidRequestError('The request body must be a JSON object.');
  }
  const fields = body as Record<string, unknown>;
  for (const field of TEXT_FIELDS) {
    if (fields[field] !== undefined && fields[field] !== null && typeof fields[field] !== 'string') {
      throw new InvalidRequestError(`${field} must be text.`);
    }
  }
  // PostgreSQL cannot store this character in text.
  if (/(?<!\\)(?:\\\\)*\\u0000/.test(JSON.stringify(body))) {
    throw new InvalidRequestError('The request contains an unsupported character.');
  }
  // Routes check the remaining fields they use.
  return body as any;
}

export function invalidRequestResponse(error: unknown): NextResponse | null {
  return error instanceof InvalidRequestError ? NextResponse.json({ error: error.message }, { status: 400 }) : null;
}
