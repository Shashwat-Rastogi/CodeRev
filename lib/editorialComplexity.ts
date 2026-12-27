function firstBound(editorial: string, kind: 'time' | 'space'): string | null {
  const match = editorial.match(new RegExp(`${kind} complexity[^$]{0,60}?\\$(O\\([^$]*?\\))\\$`, 'i'));
  if (!match) return null;
  return match[1]
    .replace(/\\(?:left|right)\b\s*/g, '')
    .replace(/\\Sigma\b/g, 'Σ')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\^\{([^}]{2,})\}/g, '^($1)')
    .replace(/\s*\\(?:times|cdot)\s*/g, ' × ')
    .replace(/\\sqrt\s*\{([^}]*)\}/g, '√($1)')
    .replace(/\\(?:textit|text|mathrm)\{([^}]*)\}/g, '$1')
    .replace(/\\(log|min|max)\b/g, '$1')
    .replace(/\\\|?|[{}]/g, '');
}

/** Reads the complexity stated in a problem's editorial. Null when the editorial does not give both bounds. */
export function editorialComplexity(editorial: string | null | undefined): { time: string; space: string } | null {
  if (!editorial) return null;
  const time = firstBound(editorial, 'time');
  const space = firstBound(editorial, 'space');
  return time && space ? { time, space } : null;
}
