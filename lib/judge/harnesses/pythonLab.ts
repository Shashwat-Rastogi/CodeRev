import { PYTHON_CALL, PYTHON_NODES, PYTHON_PRELUDE } from './python';

/**
 * Runs many versions of one Python solution in a single judge run.
 * `check` returns what each version prints for each input. `trace` runs two versions side by side
 * and returns the first moment their variables or their path differ.
 */
export const PYTHON_LAB = `${PYTHON_PRELUDE}${PYTHON_NODES.TreeNode}${PYTHON_NODES.ListNode}${String.raw`
import sys, json, io, time

def __cf_caller(request):
    mode, args, kinds, returns, prefix, cycle = request
`}${PYTHON_CALL}${String.raw`
    return answer, args, plain

class __cf_Stop(BaseException): pass

def __cf_lab():
    sys.setrecursionlimit(5000)
    job = json.loads(sys.stdin.read())
    base = job['code'].split('\n')
    deadline = time.time() + 2.5
    FILE = '<your code>'
    clean = dict(globals())

    def run(edits, request, tracer):
        lines = list(base)
        for number, text in edits: lines[number - 1] = text
        space = dict(clean)
        exec(compile('\n'.join(lines), FILE, 'exec'), space)
        answer, args, plain = __cf_caller(json.loads(json.dumps(request)))
        target = eval(job['entry'], space)
        printed, sys.stdout = sys.stdout, io.StringIO()
        sys.settrace(tracer)
        try: return answer(target, args)
        finally:
            sys.settrace(None)
            sys.stdout = printed

    def check(edits, request):
        steps = [0]
        def tracer(frame, event, value):
            if frame.f_code.co_filename != FILE: return None
            steps[0] += 1
            if steps[0] > 20000 or time.time() > deadline: raise __cf_Stop()
            return tracer
        try: return run(edits, request, tracer)
        except (Exception, SystemExit, __cf_Stop): return None

    def text(value, depth=0):
        if value is None or isinstance(value, (bool, int, float, complex)): return repr(value)
        if isinstance(value, str): return repr(value if len(value) <= 60 else value[:57] + '...')
        if depth > 3: return '...'
        if hasattr(value, 'val') and (hasattr(value, 'next') or hasattr(value, 'left')): return 'node(' + text(value.val, depth + 1) + ')'
        name = type(value).__name__
        if isinstance(value, dict):
            body = ', '.join(text(k, depth + 1) + ': ' + text(v, depth + 1) for k, v in list(value.items())[:12])
            return '{' + body + (', ...' if len(value) > 12 else '') + '}'
        if isinstance(value, (list, tuple, collections.deque)):
            body = ', '.join(text(v, depth + 1) for v in list(value)[:12]) + (', ...' if len(value) > 12 else '')
            return '(' + body + ')' if isinstance(value, tuple) else '[' + body + ']'
        if isinstance(value, (set, frozenset)):
            return '{' + ', '.join(sorted(text(v, depth + 1) for v in value)[:12]) + '}'
        return name

    def record(edits, request):
        events = []
        def tracer(frame, event, value):
            code = frame.f_code
            if code.co_filename != FILE or code.co_name.startswith('<'): return None
            if len(events) >= 3000 or time.time() > deadline: raise __cf_Stop()
            if event in ('line', 'return'):
                seen = {}
                for name, held in frame.f_locals.items():
                    if name in ('self', '__class__') or name.startswith('.') or callable(held) or type(held).__name__ == 'module': continue
                    seen[name] = text(held)
                events.append({'kind': event, 'line': frame.f_lineno, 'in': code.co_name, 'vars': seen, 'value': text(value) if event == 'return' else None})
            return tracer
        ended = True
        try: run(edits, request, tracer)
        except __cf_Stop: ended = False
        except (Exception, SystemExit) as error:
            line = events[-1]['line'] if events else 0
            while events and events[-1]['kind'] == 'return': events.pop()
            events.append({'kind': 'crash', 'line': line, 'in': '', 'vars': {}, 'value': type(error).__name__ + ': ' + str(error)[:200]})
        return events, ended

    if job['mode'] == 'check':
        print(json.dumps([[check(edits, request) for request in job['requests']] if time.time() < deadline else None for edits in job['versions']]))
        return
    mine, mine_ended = record([], job['requests'][0])
    right, right_ended = record(job['versions'][0], job['requests'][0])
    at = 0
    while at < len(mine) and at < len(right) and mine[at] == right[at]: at += 1
    if at >= len(mine) or at >= len(right):
        print(json.dumps(None)); return
    print(json.dumps({'step': at, 'recent': mine[max(0, at - 5):at], 'mine': mine[at], 'right': right[at]}))

__cf_lab()
`}`;
