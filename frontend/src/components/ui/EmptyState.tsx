import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-slate-300/80 bg-white/60 px-6 py-12 text-center dark:border-slate-700/80 dark:bg-slate-900/40">
      <svg
        width="84"
        height="84"
        viewBox="0 0 84 84"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mb-4 text-indigo-500/80"
        aria-hidden="true"
      >
        <circle cx="42" cy="42" r="38" fill="currentColor" fillOpacity="0.09" />
        <rect
          x="24"
          y="24"
          width="36"
          height="30"
          rx="8"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <path d="M24 38H60" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="32" cy="46" r="2.5" fill="currentColor" />
        <circle cx="52" cy="46" r="2.5" fill="currentColor" />
        <path
          d="M31 54V59M53 54V59"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1.5 max-w-xs text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
