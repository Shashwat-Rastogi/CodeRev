/**
 * Turns what the judge printed into what the student needs: their own line, and nothing about the
 * code we wrap around their solution. Text that is not recognised is left as it was.
 */
export function readableErrors(stderr: string, language: string, code: string, lineOffset: number, compiled: boolean): string {
  if (!stderr) return stderr;
  const lines = code.split('\n');
  if (['cpp', 'c++'].includes(language)) return readableCpp(stderr, lines, compiled) || (compiled ? '' : stderr);
  if (language.startsWith('py')) return readablePython(stderr, lines.length, lineOffset);
  if (['javascript', 'js'].includes(language)) return readableJavaScript(stderr, lines.length);
  if (language === 'java') return readableJava(stderr, lines.length);
  if (['go', 'golang'].includes(language)) return readableGo(stderr, lines.length);
  return stderr;
}

const CPP_DIAGNOSTIC = /^([^\s:][^:\n]*\.(?:cc|cpp|cxx|h|hpp)|\/[^:\n]+):(\d+):(?:(\d+):)? (fatal error|error|warning|note): (.*)$/;
const CPP_CONTEXT = /^(?:In file included from |\s+from \/|[^\s:][^:\n]*\.(?:cc|cpp|cxx): (?:In |At )|[^\s:][^:\n]*:\d+:(?:\d+:)?\s+(?:required|recursively))/;
/** Warnings that usually explain a wrong answer. The rest, such as comparing int with size(), only distract. */
const USEFUL_WARNING = /\[-W(?:return-type|uninitialized|maybe-uninitialized|parentheses|sequence-point|overflow|div-by-zero|infinite-recursion)=?\]$/;

/**
 * g++ numbers lines from our #line directive but quotes them from the whole file, so its snippets
 * show the wrong line. We quote the student's line ourselves.
 */
function readableCpp(stderr: string, source: string[], compiled: boolean): string {
  const shown: string[] = [];
  let inDiagnostic = false;
  let keepNotes = false;
  for (const line of stderr.split('\n')) {
    const match = line.match(CPP_DIAGNOSTIC);
    if (match) {
      inDiagnostic = true;
      const [, file, row, column, kind, message] = match;
      const ours = /__cf|__Cf/.test(message);
      const inSource = !file.startsWith('/usr') && Number(row) >= 1 && Number(row) <= source.length;
      if (kind === 'note') {
        if (!keepNotes || !inSource || ours) continue;
      } else {
        keepNotes = false;
        if (ours) continue;
        if (kind === 'warning' && (!inSource || !USEFUL_WARNING.test(message))) continue;
        // An error past the student's code comes from calling it, for example a wrong signature.
        if (!inSource) {
          if (!shown.some((text) => text.includes('error:'))) shown.push(`error: ${message}`);
          continue;
        }
        keepNotes = true;
      }
      shown.push(`Line ${row}: ${kind}: ${message}`);
      const text = source[Number(row) - 1].replace(/\t/g, ' ').trimEnd();
      if (text.trim()) {
        const gutter = `${row} | `;
        shown.push(`${gutter}${text}`);
        if (column && Number(column) <= text.length + 1) shown.push(' '.repeat(gutter.length + Number(column) - 1) + '^');
      }
      continue;
    }
    if (CPP_CONTEXT.test(line)) {
      inDiagnostic = true;
      continue;
    }
    if (inDiagnostic && /^\s*(?:\d+|\+{3})? \|/.test(line)) continue;
    // With a clean compile, what is left is the program's own output to stderr.
    if (compiled || !/^(?:compilation terminated|make: |\s*$)/.test(line)) shown.push(line);
    inDiagnostic = false;
  }
  return shown.join('\n').trim();
}

function readablePython(stderr: string, lineCount: number, offset: number): string {
  const ownFile = stderr.match(/^\s*File "([^"]+)", line \d+/m)?.[1];
  const shown: string[] = [];
  let hidden = false;
  for (const line of stderr.split('\n')) {
    const frame = line.match(/^(\s*File "([^"]+)", line )(\d+)(, in (.*))?/);
    if (frame) {
      const [, head, file, number, where = ''] = frame;
      const at = Number(number) - offset;
      hidden = file === ownFile && where !== '' && (at < 1 || at > lineCount);
      if (!hidden) shown.push(file === ownFile && Number(number) > offset ? `${head}${at}${where}` : line);
      continue;
    }
    if (hidden && /^\s{4}/.test(line)) continue;
    hidden = false;
    shown.push(line);
  }
  return shown.join('\n');
}

function readableJavaScript(stderr: string, lineCount: number): string {
  return stderr.split('\n').filter((line) => {
    if (/^Node\.js v\d/.test(line)) return false;
    const frame = line.match(/^\s+at .*?([^\s(]+?):(\d+):\d+\)?$/);
    return !frame || (!frame[1].startsWith('node:') && Number(frame[2]) <= lineCount);
  }).join('\n').trim();
}

function readableJava(stderr: string, lineCount: number): string {
  return stderr.split('\n').filter((line) => {
    if (/^\s+at java\.base\/(?:jdk\.internal|java\.lang\.reflect|java\.lang\.Thread)/.test(line)) return false;
    const frame = line.match(/^\s+at .*\(Main\.java:(\d+)\)$/);
    return !frame || Number(frame[1]) <= lineCount;
  }).join('\n').trim();
}

function readableGo(stderr: string, lineCount: number): string {
  const lines = stderr.split('\n');
  const shown: string[] = [];
  for (let index = 0; index < lines.length; index++) {
    // A frame is two lines: the call, then where it is.
    const place = lines[index + 1]?.match(/^\t(.+\.go):(\d+)/);
    if (place && !lines[index].startsWith('\t')) {
      const mine = !place[1].startsWith('/usr/') && Number(place[2]) <= lineCount && !/__cf/.test(lines[index]);
      if (mine) shown.push(lines[index], lines[index + 1]);
      index++;
    } else if (!/^# command-line-arguments$/.test(lines[index])) {
      shown.push(lines[index]);
    }
  }
  return shown.join('\n').trim();
}
