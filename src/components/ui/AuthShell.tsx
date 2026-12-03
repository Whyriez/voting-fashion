import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RunwayMark } from "@/components/ui/RunwayMark";
import { DEFAULT_EVENT_NAME } from "@/lib/event-brand.mjs";

export function AuthShell({
  children,
  title,
  description,
  section,
  eventName = DEFAULT_EVENT_NAME,
}: {
  children: ReactNode;
  title: string;
  description: string;
  section: string;
  eventName?: string;
}) {
  return (
    <main className="editorial-shell grid min-h-dvh content-start items-center gap-4 py-4 sm:gap-8 sm:py-8 lg:grid-cols-[1fr_1fr] lg:content-normal lg:gap-14">
      <div className="auth-art animate-fade-in px-6 py-5 sm:p-9 lg:sticky lg:top-8 lg:self-start">
        <div className="animate-fade-up">
          <RunwayMark className="mb-3 sm:mb-4" />
          <p className="font-editorial text-3xl font-semibold leading-none tracking-tight [overflow-wrap:anywhere] sm:text-4xl lg:max-w-[12ch] lg:text-5xl">{eventName}</p>
        </div>
      </div>
      <div className="animate-fade-up mx-auto w-full max-w-md space-y-5 px-0.5 pb-4" style={{ animationDelay: "70ms" }}>
        <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-action">
          <ArrowLeft className="size-4" /> Kembali ke peserta
        </Link>
        <header>
          <p className="editorial-label text-gold">{section}</p>
          <h1 className="page-title mt-2">{title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">{description}</p>
        </header>
        {children}
      </div>
    </main>
  );
}
