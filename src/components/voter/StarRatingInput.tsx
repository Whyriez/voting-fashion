"use client";

import React from "react";
import { RotateCcw, Star } from "lucide-react";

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

  const groupName = `rating-${criterionId}`;

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2.5">
      <legend className="sr-only">Rating bintang untuk {criterionName}</legend>

      <div
        className="grid grid-cols-5 gap-1.5 sm:gap-2 lg:grid-cols-[repeat(var(--rating-columns),minmax(0,1fr))]"
        style={{ "--rating-columns": maxRating } as React.CSSProperties}
      >
        {positiveOptions.map((pointValue) => {
          const isSelected = value === pointValue;
          const isFilled = pointValue <= value;
          const exceedsBudget = pointValue > clampedMaxAllowed;

          return (
            <label key={pointValue} className="relative min-w-0">
              <input
                type="radio"
                name={groupName}
                value={pointValue}
                checked={isSelected}
                aria-label={`${pointValue} dari ${maxRating} bintang untuk ${criterionName}`}
                disabled={exceedsBudget}
                onChange={() => onChange(pointValue)}
                className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
              <span
                className={`grid min-h-[46px] place-items-center rounded-xl border transition-all duration-200 active:scale-95 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold ${
                  exceedsBudget
                    ? "border-hairline bg-subtle/60 text-muted/45"
                    : isSelected
                      ? "animate-point-pop border-action bg-action text-[var(--runway-gold)] shadow-xs"
                      : isFilled
                        ? "border-gold/45 bg-gold-soft text-gold"
                        : "border-hairline bg-canvas text-gold peer-hover:scale-[1.03] peer-hover:border-gold/60"
                }`}
              >
                <Star
                  aria-hidden="true"
                  className={`size-5 sm:size-[1.35rem] ${isFilled ? "fill-current" : ""}`}
                  strokeWidth={1.65}
                />
              </span>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div aria-live="polite" className="text-xs">
          <p className={value > 0 ? "font-semibold text-gold" : "text-muted"}>
            {getRatingLabel(value, maxRating)}
          </p>
          {clampedMaxAllowed < maxRating && (
            <p className="mt-1 text-amber-800">Maksimal {clampedMaxAllowed} bintang sesuai sisa saldo.</p>
          )}
        </div>

        <label className="relative">
          <input
            type="radio"
            name={groupName}
            value={0}
            checked={value === 0}
            onChange={() => onChange(0)}
            aria-label={`Kosongkan rating untuk ${criterionName}`}
            className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
          <span className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted peer-hover:bg-subtle peer-hover:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold peer-checked:text-muted/75">
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Kosongkan
          </span>
        </label>
      </div>
    </fieldset>
  );
}
