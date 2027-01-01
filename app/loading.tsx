import { Loader2 } from 'lucide-react';

export default function Loading() {
  return (
    <div className="min-h-[calc(100svh-56px)] bg-[#08080a] text-slate-100 flex items-center justify-center p-6 font-sans">
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-300">Loading AlgoLamp...</p>
      </div>
    </div>
  );
}
