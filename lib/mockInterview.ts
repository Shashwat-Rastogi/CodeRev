export interface EvaluationReport {
  score: number;
  technicalCommunication: string;
  problemSolvingScore: number;
  codeQualityScore: number;
  summary: string;
  keyStrengths: string[];
  areasToImprove: string[];
  verdict: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'No Hire';
}

const VALID_VERDICTS = new Set(['Strong Hire', 'Hire', 'Lean Hire', 'No Hire']);

export function isValidEvaluationReport(value: unknown): value is EvaluationReport {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.score === 'number' && Number.isFinite(r.score) && r.score >= 1 && r.score <= 100 &&
    typeof r.problemSolvingScore === 'number' && Number.isFinite(r.problemSolvingScore) && r.problemSolvingScore >= 1 && r.problemSolvingScore <= 100 &&
    typeof r.codeQualityScore === 'number' && Number.isFinite(r.codeQualityScore) && r.codeQualityScore >= 1 && r.codeQualityScore <= 100 &&
    typeof r.technicalCommunication === 'string' && r.technicalCommunication.trim().length > 0 &&
    typeof r.summary === 'string' && r.summary.trim().length > 0 &&
    Array.isArray(r.keyStrengths) && r.keyStrengths.every((s) => typeof s === 'string') &&
    Array.isArray(r.areasToImprove) && r.areasToImprove.every((s) => typeof s === 'string') &&
    typeof r.verdict === 'string' && VALID_VERDICTS.has(r.verdict)
  );
}

const asScore = (value: unknown): number | null => {
  // Models also write "72", "72/100" or 0 for an interview that hardly began.
  const score = typeof value === 'number' ? value : typeof value === 'string' ? Number.parseFloat(value) : Number.NaN;
  return Number.isFinite(score) ? Math.min(100, Math.max(1, Math.round(score))) : null;
};
const asText = (value: unknown): string => {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(' ');
  return value && typeof value === 'object' ? asText(Object.values(value)) : '';
};
const asList = (value: unknown): string[] => (Array.isArray(value) ? value : [value]).map(asText).filter(Boolean);

/**
 * Turns a model's reply into a report. Small slips in its shape are repaired, because a student
 * who finished an interview should not lose the report over them. Null when a score is missing.
 */
export function readEvaluationReport(value: unknown): EvaluationReport | null {
  const source = (Array.isArray(value) ? value[0] : value) as Record<string, unknown> | null | undefined;
  if (!source || typeof source !== 'object') return null;
  const score = asScore(source.score);
  if (score === null) return null;
  const verdict = asText(source.verdict).toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  const report = {
    score,
    problemSolvingScore: asScore(source.problemSolvingScore) ?? score,
    codeQualityScore: asScore(source.codeQualityScore) ?? score,
    technicalCommunication: asText(source.technicalCommunication) || asText(source.summary),
    summary: asText(source.summary) || asText(source.technicalCommunication),
    keyStrengths: asList(source.keyStrengths),
    areasToImprove: asList(source.areasToImprove),
    verdict: [...VALID_VERDICTS].find((known) => known.toLowerCase() === verdict)
      ?? (/\bno\b|\bnot\b|reject/.test(verdict) ? 'No Hire' : score >= 85 ? 'Strong Hire' : score >= 70 ? 'Hire' : score >= 50 ? 'Lean Hire' : 'No Hire'),
  };
  return isValidEvaluationReport(report) ? report : null;
}
