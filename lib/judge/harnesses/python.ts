/**
 * Converts arguments, calls the solution and formats its answer. Goes inside a function that already
 * holds `sys`, `json` and the request: mode, args, kinds, returns, prefix and cycle.
 */
export const PYTHON_CALL = String.raw`
    def build_tree(values):
        if not isinstance(values, list): values = [values]
        if not values or values[0] is None: return None
        root = TreeNode(values[0]); queue = [root]; i = 1
        for node in queue:
            if i >= len(values): break
            if values[i] is not None:
                node.left = TreeNode(values[i]); queue.append(node.left)
            i += 1
            if i < len(values) and values[i] is not None:
                node.right = TreeNode(values[i]); queue.append(node.right)
            i += 1
        return root

    def build_list(values):
        if values is None: return None
        nodes = [ListNode(value) for value in values]
        for left, right in zip(nodes, nodes[1:]): left.next = right
        if nodes and 0 <= cycle < len(nodes): nodes[-1].next = nodes[cycle]
        return nodes[0] if nodes else None

    def convert(value, kind):
        if kind == 'tree': return build_tree(value)
        if kind == 'list': return build_list(value)
        if kind == 'lists': return [build_list(item) for item in value]
        return value

    def plain(value):
        if hasattr(value, 'left') and hasattr(value, 'right'):
            out = []; queue = [value]
            for node in queue:
                out.append(node.val if node else None)
                if node: queue.append(node.left); queue.append(node.right)
            while out and out[-1] is None: out.pop()
            return out
        if hasattr(value, 'next') and hasattr(value, 'val'):
            out = []; seen = set()
            while value and id(value) not in seen:
                seen.add(id(value)); out.append(value.val); value = value.next
            return out
        if isinstance(value, dict): return {str(k): plain(v) for k, v in value.items()}
        if isinstance(value, (str, int, float, bool)) or value is None: return value
        try: return [plain(item) for item in value]
        except TypeError: return str(value)

    def show(value): return json.dumps(plain(value), separators=(',', ':'), ensure_ascii=False)

    def answer(target, args):
        if mode == 'design':
            operations, parameters = args
            instance = target(*[convert(value, kinds[i] if i < len(kinds) else '') for i, value in enumerate(parameters[0])]); results = [None]
            for name, values in zip(operations[1:], parameters[1:]):
                results.append(plain(getattr(instance, name)(*values)))
            return show(results)
        if len(kinds) == 1 and len(args) > 1: args = [args]
        if len(args) < len(kinds): sys.exit('Input has %d value(s) but the function takes %d.' % (len(args), len(kinds)))
        if kinds: args = args[:len(kinds)]
        args = [convert(value, kinds[i] if i < len(kinds) else '') for i, value in enumerate(args)]
        result = target(*args)
        if prefix and isinstance(result, int): return '%d, nums = %s' % (result, show(args[0][:result]))
        if result is None and returns in ('tree', 'list'): return '[]'
        if result is None and returns == 'void' and args: return show(args[0]) if args[0] is not None else '[]'
        return show(result)
`;

/** Python 3.8+ driver. `__CF_ENTRY__` is replaced with an expression for the callable or class. */
export const PYTHON_HARNESS = String.raw`

def __cf_main():
    import sys, json
    sys.setrecursionlimit(20000)
    mode, args, kinds, returns, prefix, cycle = json.loads(sys.stdin.read())
${PYTHON_CALL}
    print(answer(__CF_ENTRY__, args))

__cf_main()
`;

export const PYTHON_NODES = {
  TreeNode: 'class TreeNode:\n    def __init__(self, val=0, left=None, right=None):\n        self.val = val; self.left = left; self.right = right\n',
  ListNode: 'class ListNode:\n    def __init__(self, val=0, next=None):\n        self.val = val; self.next = next\n',
};

/** One physical line, so reported line numbers are off by exactly one and can be corrected. */
export const PYTHON_PRELUDE =
  'from __future__ import annotations; from typing import *; from collections import *; from functools import *; from itertools import *; from heapq import *; from bisect import *; from math import *; from operator import *; from random import *; import collections, functools, itertools, heapq, bisect, math, operator, string, re, random; pow = __builtins__.pow\n';
