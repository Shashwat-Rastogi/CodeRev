const COLORS = ['#b45309', '#0f766e', '#1d4ed8', '#7e22ce', '#be123c', '#15803d', '#a21caf', '#0369a1'];

/** Initials avatar as an inline image. Drawn locally so names are never sent to an image service. */
export function avatarFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : undefined]
    .map((word) => (word ? Array.from(word)[0] : ''))
    .join('')
    .toUpperCase()
    .replace(/[&<>"']/g, '') || '?';
  const hash = Array.from(name).reduce((sum, character) => (sum * 31 + character.codePointAt(0)!) >>> 0, 7);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${COLORS[hash % COLORS.length]}"/><text x="40" y="41" fill="#fff" font-family="system-ui,sans-serif" font-size="32" font-weight="600" text-anchor="middle" dominant-baseline="central">${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
