import React from "react";

interface CardProps {
  className?: string;
  children: React.ReactNode;
}

export function Card({ className = "", children }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] ${className}`}
    >
      {children}
    </div>
  );
}
