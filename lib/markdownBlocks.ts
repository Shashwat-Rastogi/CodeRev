export type MarkdownBlock =
  | { kind: 'text'; text: string }
  | { kind: 'code'; samples: Array<{ label: string; code: string }> }
  | { kind: 'math'; text: string }
  | { kind: 'table'; rows: string[][] };

const LANGUAGE_NAMES: Record<string, string> = {
  python: 'Python', java: 'Java', cpp: 'C++', go: 'Go', js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript',
  rust: 'Rust', cs: 'C#', c: 'C', php: 'PHP', swift: 'Swift', kotlin: 'Kotlin', rb: 'Ruby', sql: 'SQL', bash: 'Shell',
};

/**
 * Splits markdown into text and the blocks that must keep their layout. Code that follows a
 * `#### Language` heading joins the code before it, so one solution in many languages is one block.
 */
export function splitMarkdown(content: string): MarkdownBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let text: string[] = [];
  const flush = () => {
    if (text.join('').trim()) blocks.push({ kind: 'text', text: text.join('\n').replace(/^\n+|\n+$/g, '') });
    text = [];
  };

  for (let index = 0; index < lines.length; index += 1) {
    const fence = lines[index].match(/^\s*```\s*([\w+#-]*)\s*$/);
    const closing = fence ? lines.findIndex((line, at) => at > index && /^\s*```\s*$/.test(line)) : -1;
    if (fence && closing > 0) {
      const code = lines.slice(index + 1, closing).join('\n');
      index = closing;
      while (text.length && !text[text.length - 1].trim()) text.pop();
      const heading = text[text.length - 1]?.match(/^####\s+(.+)$/)?.[1];
      if (heading) text.pop();
      const sample = { label: heading ?? LANGUAGE_NAMES[fence[1].toLowerCase()] ?? 'Code', code };
      const previous = blocks[blocks.length - 1];
      if (heading && previous?.kind === 'code' && !text.join('').trim()) {
        previous.samples.push(sample);
        text = [];
      } else {
        flush();
        blocks.push({ kind: 'code', samples: [sample] });
      }
    } else if (/^\s*\$\$/.test(lines[index])) {
      const single = lines[index].trim().match(/^\$\$(.+)\$\$$/);
      const end = single ? index : lines.findIndex((line, at) => at > index && line.trim().endsWith('$$'));
      if (end < 0) {
        text.push(lines[index]);
        continue;
      }
      flush();
      blocks.push({ kind: 'math', text: single ? single[1] : lines.slice(index, end + 1).join('\n').replace(/\$\$/g, '').trim() });
      index = end;
    } else if (/^\s*\|.*\|\s*$/.test(lines[index]) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[index + 1] ?? '')) {
      flush();
      const rows: string[][] = [];
      for (; /^\s*\|.*\|\s*$/.test(lines[index] ?? ''); index += 1) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[index])) rows.push(lines[index].trim().slice(1, -1).split('|').map((cell) => cell.trim()));
      }
      index -= 1;
      blocks.push({ kind: 'table', rows });
    } else {
      text.push(lines[index]);
    }
  }
  flush();
  return blocks;
}

const SYMBOLS: Record<string, string> = {
  times: '×', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', lt: '<', gt: '>', ll: '≪', gg: '≫', in: '∈', oplus: '⊕', land: '∧', lor: '∨',
  cdot: '·', cdots: '⋯', ldots: '…', dots: '…', infty: '∞', sum: '∑', Sigma: 'Σ', alpha: 'α', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
  leftarrow: '←', gets: '←', rightarrow: '→', to: '→', Rightarrow: '⇒', bmod: 'mod', mod: 'mod', div: '÷', sim: '∼', lvert: '|', rvert: '|',
  quad: ' ', left: '', right: '',
};

/** Plain-text version of the small part of LaTeX that problems and editorials use. */
export function readableMath(value: string): string {
  let text = value
    .replace(/\\begin\{(\w+)\}(\{[^}]*\})?|\\end\{\w+\}/g, '')
    .replace(/\\tag\{([^}]*)\}/g, '  ($1)')
    .replace(/\\(?:textit|text|texttt|textbf|mathrm|mathit)\s*\{([^}]*)\}/g, '$1');
  for (let previous = ''; previous !== text;) {
    previous = text;
    text = text
      .replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_match, top: string, bottom: string) => {
        const wrap = (part: string) => (/^[\w.]+$/.test(part.trim()) ? part.trim() : `(${part.trim()})`);
        return `${wrap(top)}/${wrap(bottom)}`;
      })
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
  }
  return text
    .replace(/\\\\(?:\[[^\]]*\])?/g, '\n')
    .replace(/\\([a-zA-Z]+)/g, (_match, name: string) => SYMBOLS[name] ?? name)
    .replace(/\\([_{}%&#$|])/g, (_match, symbol: string) => (symbol === '{' ? '\uE000' : symbol === '}' ? '\uE001' : symbol === '&' ? '\uE002' : symbol))
    .replace(/\\[,;:! ]/g, ' ')
    .replace(/&/g, ' ')
    .replace(/([_^])\{([^{}]*)\}/g, (_match, mark: string, inner: string) => (/^[+-]?\w+$/.test(inner) ? `${mark}${inner}` : `${mark}(${inner})`))
    .replace(/[{}]/g, '')
    .replace(/\uE000/g, '{').replace(/\uE001/g, '}').replace(/\uE002/g, '&')
    .split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}
