"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Trophy,
  MonitorPlay,
  Users,
  Building2,
  UserCheck,
  Settings,
  SlidersHorizontal,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Lock,
  ChevronRight,
  ClipboardList,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { RunwayMark } from "@/components/ui/RunwayMark";

interface OperatorShellProps {
  operator: {
    id: string;
    username: string;
    name: string;
  };
  initialEventName: string;
  initialVotingOpen: boolean;
  children: React.ReactNode;
}

const navItems: Array<{
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}> = [
  { href: "/operator/leaderboard", label: "Peringkat", icon: Trophy, exact: true },
  { href: "/operator/leaderboard/control", label: "Kontrol Panggung", icon: MonitorPlay },
  { href: "/operator/ratings", label: "Detail Penilaian", icon: ClipboardList },
  { href: "/operator/participants", label: "Peserta", icon: Users },
  { href: "/operator/satker", label: "Satuan Kerja", icon: Building2 },
  { href: "/operator/users", label: "Pengguna / Akun", icon: UserCheck },
  { href: "/operator/criteria", label: "Aspek Penilaian", icon: SlidersHorizontal },
  { href: "/operator/settings", label: "Pengaturan & Sesi", icon: Settings },
];

export function OperatorShell({
  operator,
  initialEventName,
  initialVotingOpen,
  children,
}: OperatorShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const mobileMenu = useRef<HTMLDialogElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [votingOpen, setVotingOpen] = useState(initialVotingOpen);
  const [eventName, setEventName] = useState(initialEventName);

  useEffect(() => {
    setVotingOpen(initialVotingOpen);
  }, [initialVotingOpen]);

  useEffect(() => {
    setEventName(initialEventName);
  }, [initialEventName]);

  useEffect(() => {
    const handleStatusChange = (event: Event) => {
      const custom = event as CustomEvent<{ votingOpen?: boolean; eventName?: string }>;
      if (typeof custom.detail?.votingOpen === "boolean") {
        setVotingOpen(custom.detail.votingOpen);
      }
      if (typeof custom.detail?.eventName === "string") {
        setEventName(custom.detail.eventName);
      }
    };
    window.addEventListener("operator-settings-updated", handleStatusChange);
    return () => {
      window.removeEventListener("operator-settings-updated", handleStatusChange);
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/operator/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const currentNavItem = navItems.find((item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const currentPageLabel = currentNavItem?.label ?? "Dashboard Operator";

  const sidebarContent = (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-6 overflow-y-auto p-4">
      <div className="space-y-5">
        <div className="flex items-center gap-3 border-b border-hairline px-1 pb-5">
          <RunwayMark />
          <div className="min-w-0">
            <p className="editorial-label text-action">Operator</p>
            <p className="mt-0.5 line-clamp-2 text-base font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]" title={eventName}>
              {eventName}
            </p>
          </div>
        </div>

        <nav className="space-y-1" aria-label="Navigasi Operator">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => mobileMenu.current?.close()}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-action text-white"
                    : "text-muted hover:bg-surface/70 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-hairline pt-4">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-10 items-center justify-between rounded-lg border border-hairline bg-surface/60 px-3 py-2 text-xs font-semibold text-action hover:bg-surface"
        >
          <span>Lihat Halaman Voting</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>

        <div className="px-2">
          <p className="truncate text-xs font-semibold">
            {operator.name}
          </p>
          <p className="truncate text-[11px] text-muted">
            @{operator.username}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleLogout}
          loading={loggingOut}
          className="w-full justify-start"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-hairline bg-sage text-ink lg:flex">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <dialog
        ref={mobileMenu}
        aria-label="Menu operator"
        className="m-0 h-dvh max-h-none w-[min(18rem,90vw)] bg-sage text-ink backdrop:bg-black/40 open:flex open:flex-col"
        onClick={(event) => { if (event.target === event.currentTarget) mobileMenu.current?.close(); }}
      >
        <div className="flex justify-end px-3 pt-3">
          <button
            type="button"
            onClick={() => mobileMenu.current?.close()}
            aria-label="Tutup menu"
            className="grid size-10 place-items-center rounded-lg hover:bg-surface/70"
          >
            <X className="size-5" />
          </button>
        </div>
        {sidebarContent}
      </dialog>

      {/* Main Content */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2.5 px-4 sm:h-16 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => mobileMenu.current?.showModal()}
                aria-label="Buka menu navigasi"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-hairline bg-canvas/80 text-ink transition-colors hover:bg-subtle lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="block truncate text-sm font-bold tracking-tight text-ink lg:hidden">
                {currentPageLabel}
              </span>
              <span className="hidden text-xs font-semibold uppercase tracking-[0.12em] text-muted lg:inline">
                {currentPageLabel}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/operator/settings"
                aria-label={votingOpen ? "Voting Dibuka — Kelola status voting di Pengaturan Sesi" : "Voting Ditutup — Kelola status voting di Pengaturan Sesi"}
                title="Kelola status voting di Pengaturan Sesi"
                className={
                  votingOpen
                    ? "inline-flex h-9 items-center gap-2 rounded-full border border-[var(--status-success)]/25 bg-[var(--status-success-soft)] pl-1.5 pr-2.5 text-xs font-semibold text-[var(--status-success)] shadow-[0_1px_2px_rgba(31,110,74,0.08)] transition-colors hover:border-[var(--status-success)]/45"
                    : "inline-flex h-9 items-center gap-2 rounded-full border border-hairline bg-canvas/90 pl-1.5 pr-2.5 text-xs font-semibold text-ink shadow-[0_1px_2px_rgba(37,49,38,0.04)] transition-colors hover:border-action/35 hover:bg-subtle/70"
                }
              >
                {votingOpen ? (
                  <>
                    <span className="relative grid size-6 shrink-0 place-items-center rounded-full bg-[var(--status-success)]/15">
                      <span className="absolute inline-flex size-2.5 animate-ping rounded-full bg-[var(--status-success)]/50" />
                      <span className="relative inline-flex size-2 rounded-full bg-[var(--status-success)]" />
                    </span>
                    <span className="whitespace-nowrap">Voting Dibuka</span>
                    <ChevronRight className="size-3.5 opacity-70" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--status-danger-soft)] text-[var(--status-danger)]">
                      <Lock className="size-3" strokeWidth={2.25} aria-hidden="true" />
                    </span>
                    <span className="whitespace-nowrap">Voting Ditutup</span>
                    <ChevronRight className="size-3.5 text-muted opacity-70" aria-hidden="true" />
                  </>
                )}
              </Link>

              <span className="hidden h-5 w-px bg-hairline md:block" aria-hidden="true" />

              <div className="hidden md:block">
                <ButtonLink href="/operator/settings" variant="secondary" size="sm" aria-label="Pengaturan sesi">
                  <Settings className="h-3.5 w-3.5" />
                  <span>Pengaturan Sesi</span>
                </ButtonLink>
              </div>
              <div className="hidden sm:block">
                <Button variant="ghost" size="sm" onClick={handleLogout} loading={loggingOut}>
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </Button>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
