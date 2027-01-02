/** The AlgoLamp desk lamp, drawn in the current text colour. Keep the shapes in step with app/icon.svg. */
export function LampMark({ className }: { className?: string }) {
  return (
    <svg viewBox="8 7.5 48 48" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 52h24" strokeWidth="5.5" />
      <path d="M27 52 17 33 33 20" strokeWidth="5" />
      <g transform="translate(38 23) rotate(-38)" fill="currentColor">
        <path d="M-13 3C-13-7-7-13 0-13S13-7 13 3z" strokeWidth="3" />
        <path d="M-6 8.5a6 5 0 0 0 12 0z" stroke="none" />
      </g>
    </svg>
  );
}
