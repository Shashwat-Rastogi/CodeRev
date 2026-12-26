export const UNIVERSAL_CPP_HEADER = '#include <bits/stdc++.h>\nusing namespace std;';

export const DEFAULT_CPP_FALLBACK = `${UNIVERSAL_CPP_HEADER}\n\nint main() {\n    return 0;\n}`;

export function standardizeCppStarterCode(source: string): string {
  const normalized = (source || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) {
    return DEFAULT_CPP_FALLBACK;
  }

  const lines = normalized.split('\n');
  const keptLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#include\s*[<"].+[>"]\s*$/.test(trimmed)) {
      continue;
    }
    if (/^using\s+namespace\s+std\s*;\s*$/.test(trimmed)) {
      continue;
    }
    keptLines.push(line.replace(/\bstd::/g, ''));
  }

  const body = keptLines.join('\n').replace(/^\n+/, '').replace(/\n+$/, '');
  if (!body.trim()) {
    return DEFAULT_CPP_FALLBACK;
  }

  return `${UNIVERSAL_CPP_HEADER}\n\n${body}\n`;
}

export function standardizeCodeTemplates<T extends { language: string; code: string }>(templates: T[]): T[] {
  return templates.map((template) =>
    template.language.toLowerCase() === 'cpp'
      ? { ...template, code: standardizeCppStarterCode(template.code) }
      : template,
  );
}
