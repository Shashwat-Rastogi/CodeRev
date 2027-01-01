/** What the intro shows at a given moment, in seconds. Kept apart from the drawing so the story is easy to retime. */
/** The moment sent with the page itself. It shows until the animation has loaded, so it must make sense standing still. */
export const FIRST_FRAME = 0.3;
export const LAMP_ON = 3.4;
export const REVEAL_START = 4.8;
export const INTRO_END = 5.5;

export type Verdict = { text: string; tone: 'busy' | 'bad' | 'good' };
export type Screen = { lines: string[]; caretLine: number; verdict: Verdict | null };

const SLOW = ['for i in range(n):', '  for j in range(i):', '    if a[i] + a[j] == t:'];
const SOLVED = ['seen = {}', 'for i, x in enumerate(a):', '  if t - x in seen:', '    return seen[t - x], i'];

const progress = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
export const ease = (t: number, from: number, to: number) => {
  const p = progress(t, from, to);
  return p * p * (3 - 2 * p);
};
const typed = (text: string, p: number) => text.slice(0, Math.round(text.length * p));

function attempt(t: number): string {
  if (t < 2.1) return typed('# sort it first?', progress(t, 0.95, 1.45));
  if (t < 2.4) return typed('# sort it first?', 1 - progress(t, 2.1, 2.35));
  return typed('# why', progress(t, 2.45, 2.75));
}

function verdictAt(t: number): Verdict | null {
  if (t < 0.25) return null;
  if (t < 0.65) return { text: 'Running', tone: 'busy' };
  if (t < 1.5) return { text: 'Time Limit Exceeded', tone: 'bad' };
  if (t < 1.75) return { text: 'Running', tone: 'busy' };
  if (t < LAMP_ON) return { text: 'Wrong Answer', tone: 'bad' };
  if (t < 4.25) return null;
  return { text: 'Accepted', tone: 'good' };
}

export function screenAt(t: number): Screen {
  const verdict = verdictAt(t);
  if (t < LAMP_ON + 0.1) return { lines: [...SLOW, attempt(t)], caretLine: 3, verdict };
  let left = Math.round(SOLVED.join('').length * progress(t, LAMP_ON + 0.1, 4.15));
  const lines: string[] = [];
  for (const line of SOLVED) {
    lines.push(line.slice(0, left));
    left -= line.length;
    if (left <= 0) break;
  }
  return { lines, caretLine: lines.length - 1, verdict };
}

/** 0 is dark, 1 is fully lit. The bulb flickers once before it holds. */
export function lampAt(t: number): number {
  if (t < LAMP_ON) return 0;
  if (t < LAMP_ON + 0.07) return 0.7;
  if (t < LAMP_ON + 0.15) return 0.1;
  return 0.55 + 0.45 * ease(t, LAMP_ON + 0.15, LAMP_ON + 0.5);
}

/** How fast the code falls: faster and faster while the student is stuck, nearly still once the lamp is on. */
export function rainSpeedAt(t: number): number {
  return t < LAMP_ON ? 1 + 0.9 * ease(t, 0.6, LAMP_ON) : 1.9 - 1.78 * ease(t, LAMP_ON, LAMP_ON + 0.35);
}
