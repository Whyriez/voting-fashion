import React from "react";

type BadgeVariant = "neutral" | "gold" | "success" | "danger";

const variantStyles: Record<BadgeVariant, string> = {
  neutral:
    "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]",
  gold:
    "bg-[var(--accent-gold-soft)] text-[#8A6928] border-[var(--accent-gold)]/30",
  success:
    "bg-[var(--status-success-soft)] text-[var(--status-success)] border-[var(--status-success)]/20",
  danger:
    "bg-[var(--status-danger-soft)] text-[var(--status-danger)] border-[var(--status-danger)]/20",
};

interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}

export function Badge({
  variant = "neutral",
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
