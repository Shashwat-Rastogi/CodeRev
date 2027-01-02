export const SNIPPETS = [
  'while(lo<=hi){mid=(lo+hi)/2;}',
  'dp[i][j]=max(dp[i-1][j],dp[i][j-1]);',
  'def dfs(node):if not node:return 0',
  'heapq.heappush(pq,(dist,v))',
  'for(int i=0;i<n;i++)sum+=a[i];',
  'slow=slow.next;fast=fast.next.next;',
  'visited.add(node);queue.append(node)',
  'return memo[n]=fib(n-1)+fib(n-2);',
  'parent[find(x)]=find(y);',
  'if(stack.length===0)return false;',
  'left,right=0,len(s)-1',
  'ans=(ans*base)%1000000007;',
];
const GREEN = [46, 230, 128];
const AMBER = [245, 184, 61];
const TRAIL = 20;
const SHADES = 10;

type Drop = { head: number; speed: number; strength: number };

/** Draws the falling code. Every column is a real line of code, read downwards. */
export function createCodeRain(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-jetbrains-mono') || 'monospace';
  let width = 0;
  let height = 0;
  let cell = 16;
  let drops: Drop[] = [];
  let columns: string[] = [];

  const newDrop = (head: number): Drop => ({
    head,
    speed: 22 + Math.random() * 34,
    strength: 0.35 + Math.random() * 0.65,
  });

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    // Two runs of code share each column. At most 110 columns, so a very wide screen costs no more to draw than a laptop.
    cell = Math.max(width < 640 ? 14 : 16, width / 110);
    const rows = height / cell;
    columns = Array.from({ length: Math.ceil(width / cell) }, () => SNIPPETS[Math.floor(Math.random() * SNIPPETS.length)]);
    drops = Array.from({ length: columns.length * 2 }, () => newDrop(Math.random() * (rows + TRAIL)));
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.font = `500 ${Math.round(cell * 0.92)}px ${family}, monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
  }

  function draw(delta: number, speed: number, warmth: number) {
    if (!context) return;
    context.clearRect(0, 0, width, height);
    const [r, g, b] = GREEN.map((value, i) => Math.round(value + (AMBER[i] - value) * warmth));
    const shades = Array.from({ length: SHADES + 1 }, (_, i) => `rgba(${r},${g},${b},${i / SHADES})`);
    drops.forEach((drop, index) => {
      drop.head += drop.speed * speed * delta;
      if ((drop.head - TRAIL) * cell > height) Object.assign(drop, newDrop(-Math.random() * 12));
      const head = Math.floor(drop.head);
      const column = Math.floor(index / 2);
      const text = columns[column];
      const x = (column + 0.5) * cell;
      for (let back = 0; back < TRAIL; back += 1) {
        const row = head - back;
        const y = (row + 0.5) * cell;
        if (row < 0 || y > height + cell) continue;
        const shade = Math.round(drop.strength * (1 - back / TRAIL) * SHADES);
        if (shade === 0) break;
        context.fillStyle = back === 0 ? `rgba(235,255,244,${drop.strength})` : shades[shade];
        context.fillText(text[row % text.length], x, y);
      }
    });
  }

  resize();
  return { resize, draw };
}
