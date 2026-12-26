/**
 * Judge0-compatible execution server for local development and CI.
 *
 * It runs submitted code directly with the toolchains on this machine and has
 * NO sandbox, so it only listens on loopback and refuses to start in production.
 *
 *   npm run judge:local
 *   JUDGE0_API_URL=http://127.0.0.1:2358/submissions?wait=true npm run dev
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.LOCAL_JUDGE_PORT || 2358);
const root = mkdtempSync(path.join(tmpdir(), 'coderev-judge-'));
const MAX_OUTPUT = 1_000_000;

interface RunResult { code: number | null; stdout: string; stderr: string; timedOut: boolean; seconds: number }

function run(command: string, args: string[], cwd: string, stdin: string, timeoutMs: number, extraEnv: Record<string, string> = {}): Promise<RunResult> {
  return new Promise((resolve) => {
    const startedAt = process.hrtime.bigint();
    let timedOut = false;
    let stdout = '';
    let stderr = '';
    const env = { NODE_ENV: 'development' as const, PATH: process.env.PATH, HOME: root, GOCACHE: path.join(root, 'gocache'), GOFLAGS: '-mod=mod', GOTOOLCHAIN: 'local', ...extraEnv };
    const child = spawn(command, args, { cwd, env });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.stdout.on('data', (chunk) => { if (stdout.length < MAX_OUTPUT) stdout += chunk; });
    child.stderr.on('data', (chunk) => { if (stderr.length < MAX_OUTPUT) stderr += chunk; });
    child.stdin.on('error', () => undefined);
    child.on('error', (error) => { stderr += error.message; });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut, seconds: Number(process.hrtime.bigint() - startedAt) / 1e9 });
    });
    child.stdin.end(stdin);
  });
}

interface Toolchain { file: string; compile?: [string, string[]]; run: [string, string[]]; setup?: (dir: string) => void }

/** Keyed by Judge0 language id. C++ uses GCC 9's default standard, which Judge0's id 54 compiles with. */
const TOOLCHAINS: Record<number, Toolchain> = {
  71: { file: 'main.py', run: ['python3', ['main.py']] },
  63: { file: 'main.js', run: [process.execPath, ['main.js']] },
  54: { file: 'main.cpp', compile: ['g++', ['-std=gnu++14', '-O1', '-o', 'main', 'main.cpp']], run: ['./main', []] },
  62: { file: 'Main.java', compile: ['javac', ['-nowarn', '-J-XX:TieredStopAtLevel=1', 'Main.java']], run: ['java', ['-XX:TieredStopAtLevel=1', '-XX:+UseSerialGC', 'Main']] },
  60: {
    file: 'main.go', compile: ['go', ['build', '-o', 'main', '.']], run: ['./main', []],
    setup: (dir) => writeFileSync(path.join(dir, 'go.mod'), 'module solution\n\ngo 1.21\n'),
  },
};

const builds = new Map<string, Promise<RunResult | null>>();

async function submit(body: { language_id: number; source_code: string; stdin?: string; cpu_time_limit?: number }) {
  const toolchain = TOOLCHAINS[body.language_id];
  if (!toolchain) return { status: { id: 13, description: 'Internal Error' }, message: 'Unsupported language' };
  const id = createHash('sha256').update(`${body.language_id}\0${body.source_code}`).digest('hex').slice(0, 24);
  const dir = path.join(root, id);
  let build = builds.get(id);
  if (!build) {
    if (!existsSync(dir)) mkdirSync(dir);
    writeFileSync(path.join(dir, toolchain.file), body.source_code);
    toolchain.setup?.(dir);
    build = toolchain.compile ? run(toolchain.compile[0], toolchain.compile[1], dir, '', 60_000) : Promise.resolve(null);
    builds.set(id, build);
  }
  const compiled = await build;
  if (compiled && compiled.code !== 0) {
    return { status: { id: 6, description: 'Compilation Error' }, compile_output: compiled.stderr || compiled.stdout, stdout: null, stderr: null, time: null, memory: null };
  }
  const result = await run(toolchain.run[0], toolchain.run[1], dir, body.stdin ?? '', (body.cpu_time_limit ?? 4) * 1000 + 1000);
  const status = result.timedOut ? { id: 5, description: 'Time Limit Exceeded' } : result.code === 0 ? { id: 3, description: 'Accepted' } : { id: 11, description: 'Runtime Error (NZEC)' };
  return { status, stdout: result.stdout || null, stderr: result.stderr || null, compile_output: null, message: null, time: result.seconds.toFixed(3), memory: 8192 };
}

if (process.env.NODE_ENV === 'production') {
  console.error('The local judge has no sandbox and must not run in production.');
  process.exit(1);
}

const server = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on('data', (chunk: Buffer) => chunks.push(chunk));
  request.on('end', async () => {
    const reply = (status: number, value: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(value));
    };
    if (request.method === 'GET') return reply(200, { status: 'ok' });
    if (!request.url?.startsWith('/submissions')) return reply(404, { error: 'Not found' });
    try {
      reply(201, await submit(JSON.parse(Buffer.concat(chunks).toString('utf8'))));
    } catch (error) {
      reply(500, { error: String(error) });
    }
  });
});

// Go compiles its standard library on first use, which would exceed the app's request timeout.
const warmUp = 'package main\n\nimport ("bufio"; "encoding/json"; "fmt"; "math"; "os"; "reflect"; "sort"; "strconv"; "strings"; "container/heap")\n\nvar _ = []interface{}{bufio.NewReader, json.Marshal, math.Abs, os.Exit, reflect.TypeOf, sort.Ints, strconv.Itoa, strings.Split, heap.Init}\n\nfunc main() { fmt.Print("ok") }\n';
submit({ language_id: 60, source_code: warmUp }).then((result) => {
  if (result.status.id !== 3) console.warn('Go is unavailable:', result.compile_output || result.message);
  server.listen(PORT, '127.0.0.1', () => console.log(`Local judge ready on http://127.0.0.1:${PORT} (no sandbox, development only)`));
});
