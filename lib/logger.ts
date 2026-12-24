export type LogLevel = 'info' | 'warn' | 'error';

const MAX_STRING_LENGTH = 500;
const MAX_DEPTH = 6;

const EXACT_SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'secret',
  'authorization',
  'cookie',
  'setcookie',
  'apikey',
  'code',
  'devcode',
  'verificationcode',
  'otp',
  'databaseurl',
  'databasebackupurl',
  'dsn',
  'credential',
  'credentials',
  'privatekey',
  'clientsecret',
  'jwtsecret',
  'session',
]);

const SUBSTRING_SENSITIVE_TOKENS = [
  'password',
  'secret',
  'token',
  'authorization',
  'cookie',
  'apikey',
  'api_key',
  'api-key',
  'database_url',
  'database-url',
  'backup_url',
  'dsn',
  'private_key',
  'private-key',
  'client_secret',
];

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  const normalized = lower.replace(/[-_]/g, '');
  if (EXACT_SENSITIVE_KEYS.has(normalized)) {
    return true;
  }
  return SUBSTRING_SENSITIVE_TOKENS.some((pattern) => lower.includes(pattern));
}

function truncateString(value: string): string {
  if (value.length <= MAX_STRING_LENGTH) {
    return value;
  }
  return `${value.slice(0, MAX_STRING_LENGTH)}...[truncated]`;
}

function sanitizeValue(
  value: unknown,
  depth: number,
  ancestors: WeakSet<object>,
): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    return truncateString(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (typeof value === 'symbol' || typeof value === 'function') {
    return '[NonSerializable]';
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  }
  if (depth >= MAX_DEPTH) {
    return '[MAX_DEPTH]';
  }
  if (typeof value === 'object') {
    if (ancestors.has(value)) {
      return '[Circular]';
    }
    ancestors.add(value);
    try {
      if (value instanceof Error) {
        return {
          name: truncateString(value.name),
          message: truncateString(value.message),
          ...(value.stack ? { stack: truncateString(value.stack) } : {}),
        };
      }
      if (Array.isArray(value)) {
        return value.map((item) => sanitizeValue(item, depth + 1, ancestors));
      }
      const output: Record<string, unknown> = {};
      for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
        if (entryValue === undefined) {
          continue;
        }
        if (isSensitiveKey(key)) {
          output[key] = '[REDACTED]';
        } else {
          output[key] = sanitizeValue(entryValue, depth + 1, ancestors);
        }
      }
      return output;
    } finally {
      ancestors.delete(value);
    }
  }
  return String(value);
}

function sanitizeFields(fields?: Record<string, unknown>): Record<string, unknown> {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    return {};
  }
  const ancestors = new WeakSet<object>();
  const sanitized = sanitizeValue(fields, 0, ancestors);
  if (!sanitized || typeof sanitized !== 'object' || Array.isArray(sanitized)) {
    return {};
  }
  const record = { ...(sanitized as Record<string, unknown>) };
  delete record.timestamp;
  delete record.level;
  delete record.event;
  return record;
}

function emit(level: LogLevel, event: string, fields?: Record<string, unknown>): void {
  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    ...sanitizeFields(fields),
  });
  if (level === 'error') {
    console.error(payload);
  } else if (level === 'warn') {
    console.warn(payload);
  } else {
    console.log(payload);
  }
}

export const logger = {
  info(event: string, fields?: Record<string, unknown>): void {
    emit('info', event, fields);
  },
  warn(event: string, fields?: Record<string, unknown>): void {
    emit('warn', event, fields);
  },
  error(event: string, fields?: Record<string, unknown>): void {
    emit('error', event, fields);
  },
};
