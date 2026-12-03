import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RunwayMark } from "@/components/ui/RunwayMark";

export function AuthShell({
  children,
  title,
  description,
  section,
  eventName = "Fashion Show",
}: {
  children: ReactNode;
  title: string;
  description: string;
  section: string;
  eventName?: string;
}) {
  return (
    <main className="editorial-shell grid min-h-dvh content-start items-center gap-4 py-4 sm:gap-8 sm:py-8 lg:grid-cols-[1fr_1fr] lg:content-normal lg:gap-14">
      <div className="auth-art px-6 py-5 sm:p-9 lg:sticky lg:top-8 lg:self-start">
        <div>
          <RunwayMark className="mb-3 bg-[#2b1819] sm:mb-4" />
          <p className="font-editorial text-3xl font-medium leading-none [overflow-wrap:anywhere] sm:text-5xl lg:max-w-[12ch] lg:text-6xl">{eventName}</p>
        </div>
      </div>
      <div className="mx-auto w-full max-w-md space-y-5 px-0.5 pb-4">
        <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-action">
          <ArrowLeft className="size-4" /> Kembali ke peserta
        </Link>
        <header>
          <p className="editorial-label text-gold">{section}</p>
          <h1 className="font-editorial mt-2 text-[clamp(2.35rem,4vw,3.6rem)] font-medium leading-none tracking-tight">{title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">{description}</p>
        </header>
        {children}
      </div>
    </main>
  );
}
