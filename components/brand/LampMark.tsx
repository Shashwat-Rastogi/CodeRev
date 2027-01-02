import Image from 'next/image';

/** The AlgoLamp symbol. app/icon.svg is the only copy of the drawing, so the site and the browser tab always match. */
export function LampMark({ className }: { className?: string }) {
  return <Image src="/icon.svg" alt="" width={64} height={64} unoptimized className={className} />;
}
