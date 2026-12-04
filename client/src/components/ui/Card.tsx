import type { ReactNode } from "react";

export interface CardProps {
  variant?: "default" | "highlight";
  className?: string;
  children: ReactNode;
}

export function Card({
  variant = "default",
  className = "",
  children,
}: CardProps) {
  const classes = [
    "ngwu-card",
    variant === "highlight" ? "ngwu-card--highlight" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return <div className={classes}>{children}</div>;
}
