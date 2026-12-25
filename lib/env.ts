const PLACEHOLDER_SECRETS = new Set([
  'replace-with-a-long-random-secret',
  'codeforge-jwt-secret-key-2026',
  'your-freemodel-api-key',
]);

export interface EnvValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

function isNonEmpty(value: string | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

export function validateStartupEnv(options?: {
  env?: Record<string, string | undefined>;
  strict?: boolean;
}): EnvValidationResult {
  const env = options?.env ?? process.env;
  const isBuildPhase = env.NEXT_PHASE === 'phase-production-build';
  const strict = options?.strict ?? (env.NODE_ENV === 'production' && !isBuildPhase);

  const errors: string[] = [];
  const warnings: string[] = [];

  const databaseUrl = env.DATABASE_URL?.trim() || '';
  if (!databaseUrl) {
    errors.push('DATABASE_URL is required.');
  } else if (!databaseUrl.startsWith('postgresql://') && !databaseUrl.startsWith('postgres://')) {
    errors.push('DATABASE_URL must be a PostgreSQL connection string.');
  }

  const jwtSecret = env.JWT_SECRET?.trim() || '';
  if (!jwtSecret) {
    if (strict) {
      errors.push('JWT_SECRET is required in production.');
    } else {
      warnings.push('JWT_SECRET is not set.');
    }
  } else if (strict && (jwtSecret.length < 32 || PLACEHOLDER_SECRETS.has(jwtSecret))) {
    errors.push('JWT_SECRET must be at least 32 characters and not a placeholder value.');
  }

  const appUrl = env.APP_URL?.trim() || '';
  if (strict) {
    if (!appUrl) {
      errors.push('APP_URL is required in production.');
    } else {
      try {
        new URL(appUrl);
      } catch {
        errors.push('APP_URL must be a valid URL.');
      }
    }
  }

  const emailOtpFlag = env.NEXT_PUBLIC_ENABLE_EMAIL_OTP?.trim().toLowerCase();
  const emailOtpEnabled =
    emailOtpFlag === 'true' ||
    (emailOtpFlag !== 'false' && env.NODE_ENV !== 'production');
  const resendKey = env.RESEND_API_KEY?.trim() || '';
  const resendFrom = env.RESEND_FROM_EMAIL?.trim() || '';
  const isVercelPreview = env.VERCEL_ENV === 'preview';
  if (strict && emailOtpEnabled) {
    if (!resendKey) {
      errors.push('RESEND_API_KEY is required in production.');
    }
    if (
      !resendFrom ||
      resendFrom.includes('yourdomain.com') ||
      (!isVercelPreview && resendFrom.toLowerCase().includes('onboarding@resend.dev'))
    ) {
      errors.push('RESEND_FROM_EMAIL must use a verified sender domain in production.');
    }
  }

  const upstashUrl = env.UPSTASH_REDIS_REST_URL?.trim() || '';
  const upstashToken = env.UPSTASH_REDIS_REST_TOKEN?.trim() || '';
  if (strict && (!upstashUrl || !upstashToken)) {
    errors.push('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required for shared rate limiting in production.');
  }

  const hasExecution = isNonEmpty(env.JUDGE0_API_URL) || isNonEmpty(env.PISTON_API_URL);
  if (strict && !hasExecution) {
    errors.push('At least one code execution endpoint (JUDGE0_API_URL or PISTON_API_URL) must be configured in production.');
  }

  const hasAiProvider =
    isNonEmpty(env.GEMINI_API_KEY) ||
    isNonEmpty(env.GEMINI_API_KEY_2) ||
    (isNonEmpty(env.FREEMODEL_API_KEY) && !PLACEHOLDER_SECRETS.has(env.FREEMODEL_API_KEY!.trim()));
  if (!hasAiProvider) {
    warnings.push('No AI provider keys configured (GEMINI_API_KEY or FREEMODEL_API_KEY).');
  }

  if (strict && errors.length > 0) {
    throw new Error(`Startup environment validation failed:\n- ${errors.join('\n- ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
