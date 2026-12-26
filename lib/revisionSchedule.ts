export type RevisionQuality = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';

export function isRevisionQuality(value: unknown): value is RevisionQuality {
  return value === 'AGAIN' || value === 'HARD' || value === 'GOOD' || value === 'EASY';
}

export function nextRevisionInterval(currentInterval: number, quality: RevisionQuality): number {
  const safeInterval = Number.isFinite(currentInterval) && currentInterval > 0
    ? currentInterval
    : 1;

  if (quality === 'AGAIN' || quality === 'HARD') return 1;
  if (quality === 'GOOD') return Math.max(2, Math.round(safeInterval * 2));
  return Math.max(3, Math.round(safeInterval * 3.5));
}

export const MIN_EASE_FACTOR = 1.3;
export const MAX_EASE_FACTOR = 3.0;
export const MAX_INTERVAL_DAYS = 180;

export interface Sm2ScheduleInput {
  interval: number;
  easeFactor: number;
  repetitions: number;
  quality: RevisionQuality;
  now?: Date;
}

export interface Sm2ScheduleResult {
  nextInterval: number;
  nextEaseFactor: number;
  nextRepetitions: number;
  nextDueDate: Date;
}

export function computeSm2Update(input: Sm2ScheduleInput): Sm2ScheduleResult {
  const safeInterval = Number.isFinite(input.interval) && input.interval > 0 ? input.interval : 1;
  const safeEase = Number.isFinite(input.easeFactor)
    ? Math.max(MIN_EASE_FACTOR, Math.min(MAX_EASE_FACTOR, input.easeFactor))
    : 2.5;
  const safeReps = Number.isFinite(input.repetitions) && input.repetitions >= 0 ? input.repetitions : 0;
  const now = input.now ?? new Date();

  let nextInterval = 1;
  let nextEaseFactor = safeEase;
  let nextRepetitions = 0;

  if (input.quality === 'AGAIN') {
    nextInterval = 1;
    nextRepetitions = 0;
    nextEaseFactor = Math.max(MIN_EASE_FACTOR, Number((safeEase - 0.2).toFixed(2)));
  } else if (input.quality === 'HARD') {
    nextRepetitions = safeReps + 1;
    nextInterval = safeInterval <= 1 ? 1 : Math.min(MAX_INTERVAL_DAYS, Math.max(1, Math.round(safeInterval * 1.2)));
    nextEaseFactor = Math.max(MIN_EASE_FACTOR, Number((safeEase - 0.14).toFixed(2)));
  } else if (input.quality === 'GOOD') {
    nextRepetitions = safeReps + 1;
    if (safeReps === 0) nextInterval = 1;
    else if (safeReps === 1) nextInterval = 6;
    else nextInterval = Math.min(MAX_INTERVAL_DAYS, Math.max(2, Math.round(safeInterval * safeEase)));
    nextEaseFactor = safeEase;
  } else {
    nextRepetitions = safeReps + 1;
    nextInterval = Math.min(MAX_INTERVAL_DAYS, Math.max(4, Math.round(safeInterval * (safeEase + 0.3))));
    nextEaseFactor = Math.min(MAX_EASE_FACTOR, Number((safeEase + 0.15).toFixed(2)));
  }

  const nextDueDate = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);
  return {
    nextInterval,
    nextEaseFactor,
    nextRepetitions,
    nextDueDate,
  };
}
