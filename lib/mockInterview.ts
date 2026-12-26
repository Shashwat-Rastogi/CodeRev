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
