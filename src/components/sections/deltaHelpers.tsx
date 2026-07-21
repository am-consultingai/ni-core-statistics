import { ReactNode } from 'react';

/** One "canonical → current" line in an explore-frame delta panel. */
export function DeltaRow({
  label,
  was,
  now,
  highlight,
}: {
  label: string;
  was: string;
  now: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-slate-500">{label}</span>
      <span className="flex items-center gap-1.5">
        <span className="text-slate-400">{was}</span>
        <span className="text-slate-300">→</span>
        <span className={`font-bold ${highlight ? 'text-amber-600' : 'text-slate-800'}`}>{now}</span>
      </span>
    </div>
  );
}

/** The delta-panel wrapper: a horizontal row of comparisons above the live section. */
export function DeltaPanel({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-1.5 font-mono text-[11px]">
      <div className="font-sans text-[10px] font-bold uppercase tracking-wider text-slate-400">
        Canonical → your variation
      </div>
      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-8">{children}</div>
    </div>
  );
}
