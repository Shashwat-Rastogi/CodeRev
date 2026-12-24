export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { validateStartupEnv } = await import('@/lib/env');
    const result = validateStartupEnv();
    for (const warning of result.warnings) {
      console.warn(`[env] ${warning}`);
    }
  }
}
