import type { LessonFrame } from './types';

export interface PracticePrompt {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/** Asks which line of code the following step runs. Undefined on the last step. */
export function nextStepQuestion(frames: LessonFrame[], code: string[], step: number): PracticePrompt | undefined {
  const next = frames[step + 1];
  if (!next) return undefined;
  const answer = code[next.codeLine - 1];
  // Prefer lines this run really visits: they are the believable wrong answers.
  const visited = frames.map((frame) => frame.codeLine);
  const candidates = [...new Set([...visited.slice(step), ...visited, ...code.map((_, i) => i + 1)])];
  const others = candidates.filter((line) => code[line - 1].trim() !== answer.trim()).slice(0, 3);
  const lines = [next.codeLine, ...others].sort((a, b) => a - b);
  if (lines.length < 2) return undefined;
  return {
    question: 'Which line does the next step run?',
    options: lines.map((line) => `${line}. ${code[line - 1].trim()}`),
    correctIndex: lines.indexOf(next.codeLine),
    explanation: next.commentary,
  };
}
