import { ReactNode, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, FlaskConical, RotateCcw } from 'lucide-react';

interface ExploreModalProps {
  open: boolean;
  onClose: () => void;
  onReset: () => void;
  title: string;
  /** Plain-language explanation of the concept this section teaches. */
  explanation: ReactNode;
  /** A live re-render of this section (variant="explore") under the modal's local state. */
  children: ReactNode;
  /** A compact "canonical → current" comparison of the section's headline number. */
  delta?: ReactNode;
  dirty: boolean;
}

/**
 * The "look under the hood" frame.
 *
 * The page itself is static — it always tells the one canonical story. Interaction lives here:
 * the modal owns a LOCAL copy of state, so dragging a control changes only this preview and
 * never the page behind it. Closing discards the exploration.
 */
export default function ExploreModal({
  open,
  onClose,
  onReset,
  title,
  explanation,
  children,
  delta,
  dirty,
}: ExploreModalProps) {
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
          className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900/60 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="flex h-full w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-2xl"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <FlaskConical className="h-4 w-4 shrink-0 text-blue-600" />
                <h2 className="truncate font-display text-base font-bold text-slate-800">{title}</h2>
                <span className="hidden shrink-0 rounded bg-blue-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-blue-700 sm:inline">
                  under the hood
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onReset}
                  disabled={!dirty}
                  className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
                <button
                  onClick={onClose}
                  className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* body */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {/* explanation */}
              <div className="border-b border-slate-100 bg-blue-50/40 px-5 py-4 text-sm leading-relaxed text-slate-700">
                {explanation}
              </div>

              {/* dirty banner */}
              {dirty && (
                <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-[12px] font-semibold text-amber-800">
                  ◐ You are exploring a simulated variation. The page behind this frame is
                  unchanged — close to return to the real story.
                </div>
              )}

              {/* canonical → current comparison, full width above the live section */}
              {delta && <div className="border-b border-slate-100 px-5 py-3">{delta}</div>}

              {/* the section itself, rendered live in explore mode (its own controls + viz) */}
              <div className="p-5">{children}</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
