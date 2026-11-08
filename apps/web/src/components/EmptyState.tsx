import React, { ReactNode } from "react";
import { Inbox, ArrowRight } from "lucide-react";

export interface EmptyStateProps {
  icon?: ReactNode;
  badge?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  children?: ReactNode;
}

export function EmptyState({
  icon,
  badge = "NO RECORDS FOUND",
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  children,
}: EmptyStateProps) {
  return (
    <div className="w-full p-8 sm:p-12 rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/40 text-center flex flex-col items-center justify-center my-4 animate-in fade-in duration-300">
      <div className="w-14 h-14 rounded-2xl border border-rose-900/40 bg-gradient-to-br from-rose-950/40 to-zinc-900 flex items-center justify-center text-rose-400 mb-4 shadow-lg shadow-rose-950/20">
        {icon || <Inbox className="w-6 h-6 text-rose-400" />}
      </div>

      <span className="text-[10px] font-bold tracking-widest text-rose-400 uppercase font-mono px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 mb-2">
        {badge}
      </span>

      <h3 className="text-base sm:text-lg font-bold text-zinc-100 tracking-tight mb-1.5">
        {title}
      </h3>

      <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
        {description}
      </p>

      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <button
              onClick={onAction}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40 transition active:scale-[0.98]"
            >
              {actionLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <button
              onClick={onSecondaryAction}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}

      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
