/**
 * Checks the transactional email settings without printing any secret.
 * Set VERIFY_EMAIL_TO=you@example.com to also send one real test message.
 */
import './load-env';
import { hasConfiguredEmailSender, sendVerificationEmail } from '../lib/email';

async function main() {
  const problems: string[] = [];
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) problems.push('RESEND_API_KEY is not set.');
  else if (!key.startsWith('re_')) problems.push('RESEND_API_KEY does not look like a Resend key (they start with "re_").');
  if (!hasConfiguredEmailSender()) {
    problems.push('RESEND_FROM_EMAIL must be an address on a domain you verified in Resend.');
  }
  if (problems.length) throw new Error(`Email is not ready:\n- ${problems.join('\n- ')}`);
  console.log('Email settings look valid.');

  const recipient = process.env.VERIFY_EMAIL_TO?.trim();
  if (!recipient) {
    console.log('Set VERIFY_EMAIL_TO to send a test message.');
    return;
  }
  const result = await sendVerificationEmail({ email: recipient, code: '000000', purpose: 'LOGIN', name: 'Email check' });
  if (!result.success || result.devCode) throw new Error(`Test message was not sent: ${result.error ?? 'email delivery is not active'}`);
  console.log('Test message accepted by Resend.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
