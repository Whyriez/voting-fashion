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
  const src = photoUrl && failedSrc !== photoUrl ? photoUrl : null;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("");

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-subtle)] ${sizeClass} ${roundedClass}`}
    >
      {editorial && (!src || loadedSrc !== src) && (
        <div aria-hidden="true" className="participant-initials absolute inset-0 grid place-items-center bg-[linear-gradient(145deg,#6b3241,#23161b_80%)] text-[#e9c9a5]">
          <span className="font-editorial uppercase tracking-tight">{initials}</span>
        </div>
      )}
      {(src || !editorial) && (
        <img
          src={src ?? DEFAULT_PARTICIPANT_PHOTO}
          alt=""
          loading={loading}
          decoding="async"
          onLoad={editorial ? () => setLoadedSrc(src) : undefined}
          onError={() => { if (src) setFailedSrc(src); }}
          className="relative size-full object-cover object-[center_30%]"
        />
      )}
    </div>
  );
}
