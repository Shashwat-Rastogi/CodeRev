export interface WeeklyReportResponse {
  summary: string;
  strengths: string[];
  focusAreas: string[];
  recommendations: string[];
}

export interface TopicWeek {
  topic: string;
  attempts: number;
  accepted: number;
}

export interface WeekActivity {
  userName: string;
  submissions: number;
  accepted: number;
  solvedProblems: number;
  streak: number;
  dueCards: number;
  topics: TopicWeek[];
}

/** Every line here comes from the user's own records, so it stays true when the AI coach is offline. */
export function buildWeeklyReport(week: WeekActivity): WeeklyReportResponse {
  const { userName, submissions, accepted, solvedProblems, streak, dueCards, topics } = week;
  const strong = topics.filter((topic) => topic.accepted > 0 && topic.accepted / topic.attempts >= 0.5)
    .sort((a, b) => b.accepted - a.accepted).slice(0, 2);
  const weak = topics.filter((topic) => topic.accepted / topic.attempts < 0.5)
    .sort((a, b) => (b.attempts - b.accepted) - (a.attempts - a.accepted)).slice(0, 3);
  const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

  if (submissions === 0) {
    return {
      summary: `${userName}, you have no judged submissions in the last 7 days. Solve one problem to start your week.`,
      strengths: ['Nothing to report yet. Your strongest topics appear here after a few submissions.'],
      focusAreas: ['Nothing to report yet. Topics with repeated misses appear here.'],
      recommendations: [
        dueCards > 0 ? `Review ${plural(dueCards, 'due revision card')}.` : 'Pick one Easy problem and submit a solution.',
        'Solve one problem a day to build a streak.',
      ],
    };
  }

  const strengths = [
    ...strong.map((topic) => `${topic.topic}: ${topic.accepted} of ${plural(topic.attempts, 'submission')} accepted.`),
    ...(streak > 1 ? [`${streak}-day streak of accepted solutions.`] : []),
  ];
  return {
    summary: `${userName}, in the last 7 days you solved ${plural(solvedProblems, 'problem')} with ${accepted} of ${plural(submissions, 'submission')} accepted.`,
    strengths: strengths.length ? strengths : ['No topic is above a 50% acceptance rate this week yet.'],
    focusAreas: weak.length
      ? weak.map((topic) => `${topic.topic}: ${topic.attempts - topic.accepted} of ${plural(topic.attempts, 'submission')} missed.`)
      : ['No topic is below a 50% acceptance rate this week.'],
    recommendations: [
      ...(dueCards > 0 ? [`Review ${plural(dueCards, 'due revision card')}.`] : []),
      weak.length ? `Retry a problem you missed in ${weak[0].topic}.` : 'Try a harder problem in a topic you already solve well.',
      ...(streak === 0 ? ['Solve one problem today to start a streak.'] : []),
    ],
  };
}
