import { ReactNode } from 'react';
import { ShieldCheck, ShieldAlert, CornerRightDown, FlaskConical } from 'lucide-react';
import { motion } from 'motion/react';

interface SectionFrameProps {
  id: string;
  title: string;
  stepBadge?: string;
  inputChipText?: string | ReactNode;
  outputChipText?: string | ReactNode;
  controls: ReactNode;
  visualization: ReactNode;
  gateResult?: {
    status: 'pass' | 'warn' | 'fail' | 'info';
    title: string;
    description: string;
  };
  className?: string;
  /**
   * 'page' (default): static story card — the controls column is replaced by a
   *   "look under the hood" button and `controls` is not rendered.
   * 'explore': the interactive form shown inside the modal, with `controls` visible.
   */
  variant?: 'page' | 'explore';
  onExplore?: () => void;
  /** One line describing what a learner can change in this section's frame. */
  exploreHint?: string;
}

export default function SectionFrame({
  id,
  title,
  stepBadge,
  inputChipText,
  outputChipText,
  controls,
  visualization,
  gateResult,
  className = '',
  variant = 'page',
  onExplore,
  exploreHint,
}: SectionFrameProps) {
  const isPage = variant === 'page';
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 15 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.5 }}
      className={`relative w-full border border-slate-200 bg-white p-6 shadow-sm rounded-xl md:p-8 ${className}`}
    >
      {/* Header with Title and Step Badge */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-800 md:text-2xl">
          {title}
        </h2>
        {stepBadge && (
          <span className="self-start rounded bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-slate-600 uppercase sm:self-auto">
            {stepBadge}
          </span>
        )}
      </div>

      {/* Input Chip */}
      {inputChipText && (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600 border border-slate-100/50">
          <span className="font-semibold text-slate-400 uppercase tracking-wider">IN:</span>
          <span className="truncate">{inputChipText}</span>
        </div>
      )}

      {/* Main Content Layout.
          Page: the visualization is full-width and static; the "look under the hood" button
          sits at the bottom of the section. Explore (inside the modal): controls on the left,
          live visualization on the right. */}
      {isPage ? (
        <div className="mt-6 rounded-xl bg-slate-900/5 p-4 border border-slate-100/50">
          {visualization}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
            <h3 className="font-sans text-xs font-bold uppercase tracking-widest text-slate-400">
              Assumptions &amp; Knobs
            </h3>
            <div className="space-y-5">{controls}</div>
          </div>
          <div className="flex flex-col justify-between lg:col-span-8 min-h-[300px]">
            <div className="flex-1 rounded-xl bg-slate-900/5 p-4 border border-slate-100/50">
              {visualization}
            </div>
          </div>
        </div>
      )}

      {/* Gate Status Panel */}
      {gateResult && (
        <div
          className={`mt-6 flex flex-col gap-4 rounded-xl border p-4 md:flex-row md:items-start ${
            gateResult.status === 'pass'
              ? 'border-emerald-200 bg-emerald-50/40 text-emerald-900'
              : gateResult.status === 'warn'
              ? 'border-amber-200 bg-amber-50/40 text-amber-900'
              : gateResult.status === 'fail'
              ? 'border-rose-200 bg-rose-50/40 text-rose-900'
              : 'border-blue-200 bg-blue-50/40 text-blue-900'
          }`}
        >
          <div className="mt-0.5 shrink-0">
            {gateResult.status === 'pass' && <ShieldCheck className="h-5 w-5 text-emerald-600" />}
            {gateResult.status === 'warn' && <ShieldAlert className="h-5 w-5 text-amber-600" />}
            {gateResult.status === 'fail' && <ShieldAlert className="h-5 w-5 text-rose-600" />}
            {gateResult.status === 'info' && <ShieldCheck className="h-5 w-5 text-blue-600" />}
          </div>
          <div>
            <h4 className="font-sans text-sm font-bold uppercase tracking-wider">
              Gate: {gateResult.title}
            </h4>
            <p className="mt-1 font-sans text-sm leading-relaxed opacity-90">
              {gateResult.description}
            </p>
          </div>
        </div>
      )}

      {/* Output Chip */}
      {outputChipText && (
        <div className="mt-4 flex items-center justify-end gap-2 font-mono text-xs text-slate-500">
          <span className="font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <CornerRightDown className="h-3 w-3" /> OUT:
          </span>
          <span className="rounded bg-slate-50 border border-slate-100 px-2 py-1 truncate">{outputChipText}</span>
        </div>
      )}

      {/* Look-under-the-hood button — page only, at the bottom of the section */}
      {isPage && onExplore && (
        <div className="mt-6 flex flex-col items-center gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
          <p className="text-[13px] leading-relaxed text-slate-500">
            {exploreHint ??
              'Change this step’s assumptions and watch the result move.'}
          </p>
          <button
            onClick={onExplore}
            className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-sans text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            <FlaskConical className="h-4 w-4" /> I want to look under the hood
          </button>
        </div>
      )}
    </motion.section>
  );
}
