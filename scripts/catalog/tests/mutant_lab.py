"""Runs many versions of one program against many inputs, each in a fresh namespace.

stdin: {"programs": [source, ...], "inputs": [text, ...], "limit": seconds}
stdout: for every program a list with what it printed for each input, or null when it crashed or ran too long.
Used only by build.ts, on code from this repository.
"""
import builtins, io, json, resource, signal, sys, time

resource.setrlimit(resource.RLIMIT_AS, (2 << 30, 2 << 30))

class TooLong(BaseException):
    pass

running = False

def stop(_signal, _frame):
    if running: raise TooLong()

job = json.load(sys.stdin)
signal.signal(signal.SIGALRM, stop)
out, results, used = sys.stdout, [], None
for source in job['programs']:
    row, slow = [], 0
    try:
        program = compile(source.replace('\n__cf_start()', '\n__cf_main()'), '<solution>', 'exec')
    except SyntaxError:
        results.append(None)
        continue
    began = time.monotonic()
    for at, text in enumerate(job['inputs']):
        # Programs that need long for every input are compared on fewer of them: the same ones for all.
        if not results and used is None and time.monotonic() - began > 1.5: used = at
        if used is not None and at >= used:
            row.append(results[0][at] if results else None)
            continue
        if slow >= 3:
            row.append(None)
            continue
        sys.stdin, sys.stdout = io.StringIO(text), io.StringIO()
        signal.setitimer(signal.ITIMER_REAL, job['limit'], 0.5)
        try:
            # The alarm may also ring just after the program has finished; stop() ignores it then.
            running = True
            exec(program, {'__builtins__': builtins, '__name__': '__main__'})
            running = False
            row.append(sys.stdout.getvalue().strip())
        except TooLong:
            slow += 1
            row.append(None)
        except BaseException:
            row.append(None)
        finally:
            running = False
            signal.setitimer(signal.ITIMER_REAL, 0)
    results.append(row)
sys.stdout = out
json.dump(results, out)
