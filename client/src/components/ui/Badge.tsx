import type { ReactNode } from "react";

export type BadgeTone = "ready" | "gold" | "forest" | "open";

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
}

export function Badge({ tone = "gold", dot = false, children }: BadgeProps) {
  return (
    <span className={`ngwu-badge ngwu-badge--${tone}`}>
      {dot ? <span className="ngwu-badge-dot" aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}
