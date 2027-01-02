'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { createCodeRain, SNIPPETS } from './codeRain';
import { IntroScene } from './IntroScene';
import { FIRST_FRAME, INTRO_END, LAMP_ON, REVEAL_START, ease, lampAt, rainSpeedAt, screenAt } from './introTimeline';

const root = () => document.documentElement;
const isPlaying = () => 'intro' in root().dataset;
function watchRoot(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(root(), { attributes: true, attributeFilter: ['data-intro'] });
  return () => observer.disconnect();
}

/** A short intro over the home page. INTRO_GATE_SCRIPT decides whether it plays; without that it stays hidden. */
export function IntroOverlay() {
  // The server always sends the first moment of the intro, hidden by CSS, so it is there for the very first paint.
  const playing = useSyncExternalStore(watchRoot, isPlaying, () => true);
  const isHome = usePathname() === '/';
  return playing && isHome ? <Intro /> : null;
}

function Intro() {
  const overlay = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const [time, setTime] = useState(FIRST_FRAME);
  const finish = useCallback(() => { delete root().dataset.intro; }, []);

  useEffect(() => {
    if (!isPlaying() || !canvas.current) return;
    root().dataset.intro = 'running';
    overlay.current?.focus({ preventScroll: true });

    const rain = createCodeRain(canvas.current);
    let elapsed = FIRST_FRAME;
    let previous: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      // A long gap means the tab was in the background, so carry on from where the story was.
      const delta = Math.min((now - (previous ?? now)) / 1000, 0.1);
      previous = now;
      elapsed += delta;
      if (elapsed >= INTRO_END) {
        finish();
        return;
      }
      rain.draw(delta, rainSpeedAt(elapsed), lampAt(elapsed));
      setTime(elapsed);
      if (elapsed >= REVEAL_START && overlay.current) openFromLamp(overlay.current, ease(elapsed, REVEAL_START, INTRO_END));
      frame = requestAnimationFrame(step);
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') finish();
      // Skip is the only control here, so Tab must not wander into the page behind.
      if (event.key === 'Tab') {
        event.preventDefault();
        skip.current?.focus();
      }
    };
    window.addEventListener('resize', rain.resize);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', rain.resize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [finish]);

  const lamp = lampAt(time);
  return (
    <div ref={overlay} className="intro-overlay" tabIndex={-1} role="dialog" aria-modal="true" aria-label="AlgoLamp intro">
      <canvas ref={canvas} className="intro-rain" aria-hidden="true" />
      <EarlyRain />
      <div className="intro-shade" />
      <div className="intro-glow" style={{ opacity: lamp }} />
      <IntroScene
        screen={screenAt(time)}
        calm={ease(time, LAMP_ON + 0.15, LAMP_ON + 0.6)}
        slump={ease(time, 1.7, 2.9)}
        lamp={lamp}
        caret={time % 0.5 < 0.35}
      />
      <button ref={skip} type="button" data-intro-skip onClick={finish} className="intro-skip">Skip intro</button>
    </div>
  );
}

/** Code falling by CSS alone. It is part of the page, so it moves while the animation's own code is still loading. */
function EarlyRain() {
  return (
    <div className="intro-early" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 100) / 44}%`,
            opacity: 0.35 + ((i * 7) % 11) * 0.06,
            animationDuration: `${1.1 + ((i * 5) % 9) * 0.14}s`,
            animationDelay: `${-((i * 37) % 23) * 0.11}s`,
          }}
        >
          {SNIPPETS[(i * 5) % SNIPPETS.length]}
        </span>
      ))}
    </div>
  );
}

/** Opens a growing hole in the cover, centred on the bulb, so the lamp's light becomes the home page. */
function openFromLamp(cover: HTMLElement, p: number) {
  const bulb = cover.querySelector('ellipse')?.getBoundingClientRect();
  const x = bulb ? bulb.left + bulb.width / 2 : innerWidth / 2;
  const y = bulb ? bulb.top + bulb.height / 2 : innerHeight / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 160;
  const mask = `radial-gradient(circle at ${x}px ${y}px, transparent ${Math.max(0, reach * p - 160)}px, #000 ${reach * p}px)`;
  cover.style.setProperty('-webkit-mask-image', mask);
  cover.style.setProperty('mask-image', mask);
}
