"use client";

import React from "react";

interface StarRatingInputProps {
  criterionId: string;
  criterionName: string;
  maxRating: number;
  maxAllowed: number;
  value: number;
  onChange: (points: number) => void;
  disabled?: boolean;
}

function getRatingLabel(points: number, maxRating: number): string {
  if (points === 0) return "Tidak dialokasikan";

  if (maxRating <= 5) {
    const labels: Record<number, string> = {
      1: "Kurang",
      2: "Cukup",
      3: "Baik",
      4: "Sangat Baik",
      5: "Istimewa",
    };
    return labels[points] ?? "";
  }

  if (maxRating === 10) {
    if (points <= 2) return "Kurang";
    if (points <= 4) return "Cukup";
    if (points <= 6) return "Baik";
    if (points <= 8) return "Sangat Baik";
    return "Istimewa";
  }

  const ratio = points / maxRating;
  if (ratio <= 0.2) return "Kurang";
  if (ratio <= 0.4) return "Cukup";
  if (ratio <= 0.6) return "Baik";
  if (ratio <= 0.8) return "Sangat Baik";
  return "Istimewa";
}

export function StarRatingInput({
  criterionId,
  criterionName,
  maxRating,
  maxAllowed,
  value,
  onChange,
  disabled = false,
}: StarRatingInputProps) {
  const positiveOptions = Array.from({ length: maxRating }, (_, idx) => idx + 1);
  const clampedMaxAllowed = Math.max(0, Math.min(maxRating, maxAllowed));

  return (
    <div className="space-y-2.5">
      <div
        role="radiogroup"
        aria-label={`Alokasi poin ${criterionName}`}
        className="space-y-2"
      >
        {/* Row 0: Zero reset button + remaining cap info */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            role="radio"
            aria-checked={value === 0}
            aria-label={`0 poin untuk ${criterionName}`}
            disabled={disabled}
            onClick={() => onChange(0)}
            className={`tabular-nums inline-flex min-h-[44px] min-w-[76px] items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
              value === 0
                ? "border-[var(--action-primary)] bg-[var(--action-primary)] text-white"
                : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--text-primary)]/40"
            }`}
          >
            0 Poin
          </button>

          {clampedMaxAllowed < maxRating && (
            <span className="tabular-nums text-[11px] font-medium text-amber-800">
              Maks tersisa: {clampedMaxAllowed} poin
            </span>
          )}
        </div>

        {/* Grid 1..maxRating (5 columns -> 2x5 for 10, 1x5 for 5) */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {positiveOptions.map((pointValue) => {
            const isSelected = value === pointValue;
            const isFilled = value > 0 && pointValue <= value;
            const exceedsBudget = pointValue > clampedMaxAllowed;
            const isButtonDisabled = disabled || exceedsBudget;

            return (
              <button
                key={`${criterionId}-${pointValue}`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${pointValue} dari ${maxRating} poin untuk ${criterionName}`}
                disabled={isButtonDisabled}
                onClick={() => onChange(pointValue)}
                className={`tabular-nums flex min-h-[46px] min-w-0 items-center justify-center rounded-xl border text-base font-semibold transition-colors active:scale-95 ${
                  exceedsBudget
                    ? "cursor-not-allowed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)]/35 opacity-55"
                    : isSelected
                      ? "border-[var(--accent-gold)] bg-[var(--accent-gold)] text-white shadow-xs"
                      : isFilled
                        ? "border-[var(--accent-gold)]/45 bg-[var(--accent-gold-soft)] text-[#78591E]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]/55"
                } disabled:pointer-events-none`}
              >
                {pointValue}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-h-[20px] items-center justify-between text-xs">
        <span className="text-[var(--text-secondary)]">Alokasi aspek:</span>
        <span
          className={`tabular-nums font-semibold ${
            value > 0 ? "text-[var(--accent-gold)]" : "text-[var(--text-secondary)]"
          }`}
        >
          {value} / {maxRating} Poin — {getRatingLabel(value, maxRating)}
        </span>
      </div>
    </div>
  );
}
