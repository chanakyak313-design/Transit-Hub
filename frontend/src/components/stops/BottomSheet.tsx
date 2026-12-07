import { useState, type ReactNode } from "react";
import { motion, type PanInfo } from "framer-motion";
import { ChevronUp } from "lucide-react";
import { cn } from "../../utils/cn";

type SnapPoint = "peek" | "half" | "full";

const SNAP_HEIGHTS: Record<SnapPoint, string> = {
  peek: "24vh",
  half: "50vh",
  full: "82vh",
};

interface BottomSheetProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function BottomSheet({ title, subtitle, children }: BottomSheetProps) {
  const [snap, setSnap] = useState<SnapPoint>("half");

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y < -50 || info.velocity.y < -300) {
      setSnap((prev) => (prev === "peek" ? "half" : "full"));
    } else if (info.offset.y > 50 || info.velocity.y > 300) {
      setSnap((prev) => (prev === "full" ? "half" : "peek"));
    }
  };

  const cycleSnap = () => {
    setSnap((prev) =>
      prev === "peek" ? "half" : prev === "half" ? "full" : "peek"
    );
  };

  return (
    <>
      {/* Desktop Left Side Panel */}
      <aside
        aria-label={title}
        className="glass-panel absolute bottom-4 left-4 top-28 z-20 hidden w-[388px] flex-col overflow-hidden rounded-2xl shadow-lg dark:shadow-glass-dark lg:flex"
      >
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
        <div className="flex-1 divide-y divide-[var(--border)] overflow-y-auto">
          {children}
        </div>
      </aside>

      {/* Mobile Draggable Bottom Sheet */}
      <motion.section
        aria-label={title}
        initial={false}
        animate={{ height: SNAP_HEIGHTS[snap] }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="glass-panel fixed bottom-16 left-0 right-0 z-20 flex flex-col overflow-hidden rounded-t-2xl shadow-lg dark:shadow-glass-dark lg:hidden"
      >
        <motion.div
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.12}
          onDragEnd={handleDragEnd}
          onClick={cycleSnap}
          className="flex cursor-grab flex-col items-center border-b border-[var(--border)] px-5 pb-3 pt-2 active:cursor-grabbing"
        >
          <div className="mb-2 h-1 w-9 rounded-full bg-slate-300 dark:bg-slate-600" />
          <div className="flex w-full items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {subtitle}
                </p>
              )}
            </div>
            <ChevronUp
              className={cn(
                "h-4 w-4 text-slate-400 transition-transform",
                snap === "full" && "rotate-180"
              )}
            />
          </div>
        </motion.div>

        <div className="flex-1 divide-y divide-[var(--border)] overflow-y-auto">
          {children}
        </div>
      </motion.section>
    </>
  );
}
