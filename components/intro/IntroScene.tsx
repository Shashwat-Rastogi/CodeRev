import type { Screen } from './introTimeline';

const HOODIE = '#111921';
const SLEEVE = '#17212b';
const HAIR = '#070a0e';
const HAND = '#3a4653';
const TORSO = 'M180 560C178 470 178 402 226 374c22-12 42-14 64-14s42 2 64 14c48 28 48 96 46 186z';
const HEAD = 'M244 288c-5-30 4-50 20-57l-3-8 13 4 6-9 9 7 11-7 4 9 13-3-2 9c15 8 24 27 19 55c-3 30-19 50-44 50s-43-20-46-50z';
const TONES = { busy: '#9fb3c8', bad: '#ff6b6b', good: '#3fcf8e' };
const mix = (from: number, to: number, p: number) => from + (to - from) * p;

/**
 * The student seen from behind, in front of a monitor with a desk lamp beside it.
 * `calm` moves the hands from the head (0) to the keyboard (1); `lamp` is how bright the lamp is.
 */
export function IntroScene({ screen, calm, slump, lamp, caret }: {
  screen: Screen; calm: number; slump: number; lamp: number; caret: boolean;
}) {
  const rim = `rgb(${mix(46, 245, lamp)},${mix(200, 184, lamp)},${mix(118, 61, lamp)})`;
  const headDrop = mix(slump * 10, -4, calm);
  const limbs = ([-1, 1] as const).map((side) => {
    const x = (offset: number) => 290 + side * offset;
    const elbow = { x: x(mix(124, 104, calm)), y: mix(316, 470, calm) + headDrop };
    const hand = { x: x(mix(38, 62, calm)), y: mix(266, 416, calm) + headDrop };
    return { side, hand, path: `M${x(74)} 398 Q${x(mix(128, 104, calm))} ${mix(372, 420, calm)} ${elbow.x} ${elbow.y} L${hand.x} ${hand.y}` };
  });
  const arms = limbs.map(({ side, hand, path }) => (
    <g key={side}>
      <path d={path} fill="none" stroke={SLEEVE} strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
      {/* Fingers dug into the hair */}
      <g transform={`translate(${hand.x} ${hand.y}) scale(${side} 1) rotate(-32)`} stroke={HAND} strokeWidth="9" strokeLinecap="round">
        <circle r="13" fill={HAND} stroke="none" />
        <path d="M-4 -9L-20 -17M-8 -3L-27 -6M-8 4L-26 6M-5 10L-20 16" />
      </g>
    </g>
  ));
  const head = `translate(0 ${headDrop})`;

  return (
    <svg className="intro-scene" viewBox="0 0 640 560" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="intro-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.6" />
          <stop offset="1" stopColor="#f5b83d" stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id="intro-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10161c" />
          <stop offset="1" stopColor="#05080a" />
        </linearGradient>
      </defs>

      {/* Desk and monitor */}
      <path d="M262 318h56l8 78h-72z" fill="#141b22" />
      <rect x="84" y="54" width="412" height="268" rx="12" fill="#1a222b" stroke={rim} strokeOpacity="0.45" />
      <rect x="94" y="64" width="392" height="246" rx="5" fill="#070b0f" />
      <rect x="-3000" y="396" width="6640" height="164" fill="url(#intro-floor)" />
      <path d="M-3000 397h6640" stroke={rim} strokeOpacity={0.35 + lamp * 0.4} strokeWidth="2" />

      {/* What is on the screen */}
      <g className="intro-code" fontSize="17">
        {screen.lines.map((line, i) => (
          <text key={i} x="112" y={98 + i * 27} fill={line.startsWith('#') ? '#7d8da0' : '#dbe5ee'} xmlSpace="preserve">
            {line}
            {i === screen.caretLine && <tspan fill={caret ? '#ffffff' : 'transparent'}>▌</tspan>}
          </text>
        ))}
        {screen.verdict && (
          <text x="112" y="215" fontWeight="700" fill={TONES[screen.verdict.tone]}>{screen.verdict.text}</text>
        )}
      </g>

      {/* Lamp */}
      <path d="M522 196 L400 396 H628 L560 180z" fill="url(#intro-beam)" opacity={lamp} />
      <g fill="none" stroke="#3b4754" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M584 392 L606 276 L546 160" />
      </g>
      <path d="M552 396a32 11 0 0 1 64 0z" fill="#3b4754" />
      <circle cx="606" cy="276" r="7" fill="#55636f" />
      <ellipse cx="541" cy="189" rx="17" ry="10" transform="rotate(-23 541 189)" fill="#fff3d0" opacity={0.08 + lamp * 0.92} />
      <path d="M534 158q10-10 22-4l12 24-50 22z" fill={lamp > 0.5 ? '#f5b83d' : '#4a5865'} />

      {/* Student: one glowing outline first, then the body over it, so the outline runs round the whole shape */}
      <g fill={rim} stroke={rim} strokeWidth="5" strokeLinejoin="round" opacity="0.85">
        <path d={TORSO} />
        <path d={HEAD} transform={head} />
        {limbs.map(({ side, path }) => <path key={side} d={path} fill="none" strokeWidth="41" strokeLinecap="round" />)}
      </g>
      {calm > 0.5 && arms}
      <path d={TORSO} fill={HOODIE} />
      <g transform={head}>
        <path d="M268 316h44v50q-22 12-44 0z" fill={HAND} />
        <path d={HEAD} fill={HAIR} />
        <path d="M240 378q-2-26 24-36q26 14 52 0q26 10 24 36q-50 34-100 0z" fill={SLEEVE} />
      </g>
      {calm <= 0.5 && arms}
      <path d="M206 560v-62q0-26 26-26h116q26 0 26 26v62z" fill="#0a0f14" stroke={rim} strokeOpacity="0.3" strokeWidth="1.5" />
    </svg>
  );
}
