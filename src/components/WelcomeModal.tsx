import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, FlaskConical, ArrowRight } from 'lucide-react';

const STEPS: Array<{ n: string; title: string; blurb: string; color: string }> = [
  { n: '0', title: 'The claim', blurb: 'A stakeholder wants to reorder two partners in Bing.', color: 'bg-slate-500' },
  { n: '1', title: 'Shape', blurb: 'Is the average even trustworthy?', color: 'bg-violet-500' },
  { n: '2', title: 'Clustering', blurb: 'How much data is really there?', color: 'bg-amber-500' },
  { n: '3', title: 'Significance', blurb: 'Is the gap real, or a coin-flip?', color: 'bg-blue-500' },
  { n: '5', title: 'Bayes', blurb: 'Does it survive the partner’s history?', color: 'bg-emerald-500' },
  { n: '6', title: 'Trend', blurb: 'Is that history still valid?', color: 'bg-rose-500' },
  { n: '✓', title: 'Verdict', blurb: 'One honest recommendation.', color: 'bg-slate-800' },
];

/**
 * A one-time-per-session welcome that explains what the page is and how it flows.
 * Purely orienting — no analysis state involved.
 */
export default function WelcomeModal({
  open,
  onClose,
  onJump,
}: {
  open: boolean;
  onClose: () => void;
  onJump: (id: string) => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            initial={{ y: 24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 pt-5 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Is this difference real — or noise?
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  A stakeholder says <strong>Summit beats Cedar on Bing ($12.60 vs $7.60)</strong>{' '}
                  — reorder the chart? This page walks the <strong>deterministic procedure</strong>{' '}
                  that decides, one gated step at a time.
                </p>
              </div>
              <button
                onClick={onClose}
                className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-5">
              <span className="mb-3 block font-sans text-[11px] font-bold uppercase tracking-widest text-slate-400">
                The flow — each step gates the next
              </span>
              <div className="flex flex-col gap-2">
                {STEPS.map((s, i) => (
                  <div key={s.n} className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-white ${s.color}`}
                    >
                      {s.n}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="font-sans text-sm font-bold text-slate-800">{s.title}</span>
                      <span className="ml-2 text-[13px] text-slate-500">{s.blurb}</span>
                    </div>
                    {i < STEPS.length - 1 && (
                      <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-300 sm:block" />
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/60 p-3">
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <p className="text-[13px] leading-relaxed text-slate-700">
                  Each section reads as a story. To change the assumptions and watch the result
                  move, hit <strong>“I want to look under the hood”</strong> at the bottom of any
                  section.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row">
              <button
                onClick={() => {
                  onClose();
                  onJump('section-question');
                }}
                className="text-sm font-semibold text-slate-500 transition-colors hover:text-slate-800"
              >
                Start from the top ↓
              </button>
              <button
                onClick={onClose}
                className="w-full rounded-lg bg-blue-600 px-5 py-2.5 font-sans text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700 sm:w-auto"
              >
                Got it — explore
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
