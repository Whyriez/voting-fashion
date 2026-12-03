"use client";

import { useState } from "react";

export const DEFAULT_PARTICIPANT_PHOTO = "/images/default-participant.svg";

interface ParticipantAvatarProps {
  name: string;
  photoUrl: string | null;
  sizeClass?: string;
  roundedClass?: string;
  editorial?: boolean;
  loading?: "eager" | "lazy";
}

export function ParticipantAvatar({
  name,
  photoUrl,
  sizeClass = "h-20 w-16",
  roundedClass = "rounded-xl",
  editorial = false,
  loading = "lazy",
}: ParticipantAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const customSrc = photoUrl && failedSrc !== photoUrl ? photoUrl : null;
  const activeSrc = customSrc ?? DEFAULT_PARTICIPANT_PHOTO;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("");

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-subtle)] ${sizeClass} ${roundedClass}`}
    >
      {editorial && loadedSrc !== activeSrc && (
        <div
          aria-hidden="true"
          className="participant-initials absolute inset-0 grid place-items-center bg-[linear-gradient(145deg,#edf0e1,#d4dec8)] text-action"
        >
          <span className="font-editorial uppercase tracking-tight">
            {initials}
          </span>
        </div>
      )}
      <img
        src={activeSrc}
        alt=""
        loading={loading}
        decoding="async"
        onLoad={() => setLoadedSrc(activeSrc)}
        onError={() => {
          if (customSrc) setFailedSrc(customSrc);
        }}
        className="relative size-full object-cover object-[center_30%] transition-transform duration-500 ease-out group-hover:scale-[1.04]"
      />
    </div>
  );
}
