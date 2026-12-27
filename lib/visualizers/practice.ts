import type { LessonFrame } from './types';

export interface PracticePrompt {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/**
 * Asks which line of code the following step highlights. Undefined on the last step.
 *
 * Some lines run between two steps without a step of their own: loop and condition checks, and small
 * updates. Offering one as a wrong answer would mark a reasonable choice as a mistake, so they are
 * only used when a lesson has no other wrong answer to offer.
 */
export function nextStepQuestion(frames: LessonFrame[], code: string[], step: number): PracticePrompt | undefined {
  const next = frames[step + 1];
  if (!next) return undefined;
  const answer = code[next.codeLine - 1];
  const visited = frames.map((frame) => frame.codeLine);
  const text = (line: number) => code[line - 1].trim();
  const isCheck = (line: number) => text(line).endsWith(':');
  const wrong = [...new Set([...visited.slice(step), ...visited, ...code.map((_, i) => i + 1)])].filter((line) => text(line) !== answer.trim());
  const fair = wrong.filter((line) => !isCheck(line) && (visited.includes(line) || text(line).startsWith('return')));
  const fallback = wrong.filter((line) => !fair.includes(line)).sort((a, b) => Number(isCheck(a)) - Number(isCheck(b)));
  const others = fair.length ? fair.slice(0, 3) : fallback.slice(0, 1);
  if (!others.length) return undefined;
  const lines = [next.codeLine, ...others].sort((a, b) => a - b);
  return {
    question: 'Which line will be highlighted next?',
    options: lines.map((line) => `${line}. ${text(line)}`),
    correctIndex: lines.indexOf(next.codeLine),
    explanation: next.commentary,
  };
}
