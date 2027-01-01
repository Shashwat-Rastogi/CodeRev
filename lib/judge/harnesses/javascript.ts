/** JavaScript driver; avoids syntax newer than Node 12 because that is Judge0's default runtime. */
export const JAVASCRIPT_HARNESS = String.raw`
;(function () {
  const [mode, rawArgs, kinds, returns, prefix, cycle] = JSON.parse(require('fs').readFileSync(0, 'utf8'));
  function buildTree(values) {
    if (!Array.isArray(values)) values = [values];
    if (!values.length || values[0] === null) return null;
    const root = new TreeNode(values[0]); const queue = [root];
    for (let i = 1, q = 0; i < values.length; q++) {
      const node = queue[q];
      if (!node) break;
      if (values[i] !== null) { node.left = new TreeNode(values[i]); queue.push(node.left); }
      i++;
      if (i < values.length && values[i] !== null) { node.right = new TreeNode(values[i]); queue.push(node.right); }
      i++;
    }
    return root;
  }
  function buildList(values) {
    if (values === null) return null;
    const nodes = values.map(function (value) { return new ListNode(value); });
    for (let i = 1; i < nodes.length; i++) nodes[i - 1].next = nodes[i];
    if (nodes.length && cycle >= 0 && cycle < nodes.length) nodes[nodes.length - 1].next = nodes[cycle];
    return nodes[0] || null;
  }
  function convert(value, kind) {
    if (kind === 'tree') return buildTree(value);
    if (kind === 'list') return buildList(value);
    if (kind === 'lists') return value.map(buildList);
    return value;
  }
  function plain(value) {
    if (value === undefined || value === null) return null;
    if (typeof value === 'bigint') return Number(value);
    if (typeof value !== 'object') return value;
    if (value instanceof Set) return Array.from(value, plain);
    if (Array.isArray(value) || ArrayBuffer.isView(value)) return Array.from(value, plain);
    if ('left' in value && 'right' in value) {
      const out = []; const queue = [value];
      for (let i = 0; i < queue.length; i++) {
        out.push(queue[i] ? queue[i].val : null);
        if (queue[i]) queue.push(queue[i].left, queue[i].right);
      }
      while (out.length && out[out.length - 1] === null) out.pop();
      return out;
    }
    if ('next' in value && 'val' in value) {
      const out = []; const seen = new Set();
      for (let node = value; node && !seen.has(node); node = node.next) { seen.add(node); out.push(node.val); }
      return out;
    }
    return value;
  }
  function show(value) { return JSON.stringify(plain(value)); }
  if (mode === 'design') {
    const operations = rawArgs[0]; const parameters = rawArgs[1];
    const instance = new (__CF_CLASS__)(...parameters[0].map(function (value, index) { return convert(value, kinds[index] || ''); }));
    const results = [null];
    for (let i = 1; i < operations.length; i++) results.push(plain(instance[operations[i]](...parameters[i])));
    console.log(JSON.stringify(results));
    return;
  }
  let args = kinds.length === 1 && rawArgs.length > 1 ? [rawArgs] : rawArgs;
  if (args.length < kinds.length) throw new Error('Input has ' + args.length + ' value(s) but the function takes ' + kinds.length + '.');
  if (kinds.length) args = args.slice(0, kinds.length);
  args = args.map(function (value, index) { return convert(value, kinds[index] || ''); });
  const result = __CF_CALL__(...args);
  if (prefix && typeof result === 'number') console.log(result + ', nums = ' + show(args[0].slice(0, result)));
  else if ((result === null || result === undefined) && (returns === 'tree' || returns === 'list')) console.log('[]');
  else if (result === undefined && args.length) console.log(args[0] === null ? '[]' : show(args[0]));
  else console.log(show(result));
})();
`;

export const JAVASCRIPT_NODES = {
  TreeNode: 'function TreeNode(val, left, right) { this.val = val === undefined ? 0 : val; this.left = left === undefined ? null : left; this.right = right === undefined ? null : right; }\n',
  ListNode: 'function ListNode(val, next) { this.val = val === undefined ? 0 : val; this.next = next === undefined ? null : next; }\n',
};
