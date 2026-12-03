"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Trophy,
  Users,
  SlidersHorizontal,
  Building2,
  UserCheck,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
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

const navItems = [
  { href: "/operator/leaderboard", label: "Peringkat", icon: Trophy },
  { href: "/operator/participants", label: "Peserta", icon: Users },
  { href: "/operator/criteria", label: "Aspek Penilaian", icon: SlidersHorizontal },
  { href: "/operator/satker", label: "Satuan Kerja", icon: Building2 },
  { href: "/operator/users", label: "Pengguna / Akun", icon: UserCheck },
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

  const sidebarContent = (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-6 overflow-y-auto p-4">
      <div className="space-y-5">
        <div className="flex items-center gap-3 border-b border-[#f1c79532] px-1 pb-5">
          <RunwayMark />
          <div className="min-w-0">
            <p className="editorial-label text-[var(--runway-gold)]">Operator</p>
            <p className="font-editorial mt-0.5 line-clamp-2 text-xl font-semibold leading-tight [overflow-wrap:anywhere]" title={eventName}>
              {eventName}
            </p>
          </div>
        </div>

        <nav className="space-y-1" aria-label="Navigasi Operator">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => mobileMenu.current?.close()}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#f1c79523] text-[var(--runway-gold)]"
                    : "text-[#e5d5ce] hover:bg-white/10 hover:text-[var(--runway-ivory)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-[#f1c79532] pt-4">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-10 items-center justify-between rounded-lg border border-[#f1c79532] px-3 py-2 text-xs font-semibold text-[#e5d5ce] hover:bg-white/10"
        >
          <span>Lihat Halaman Voting</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>

        <div className="px-2">
          <p className="truncate text-xs font-semibold">
            {operator.name}
          </p>
          <p className="truncate text-[11px] text-[#e5d5ce]">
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-[var(--runway-dark)] text-[var(--runway-ivory)] lg:flex">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <dialog
        ref={mobileMenu}
        aria-label="Menu operator"
        className="m-0 h-dvh max-h-none w-[min(18rem,90vw)] bg-[var(--runway-dark)] text-[var(--runway-ivory)] backdrop:bg-black/55 open:flex open:flex-col"
        onClick={(event) => { if (event.target === event.currentTarget) mobileMenu.current?.close(); }}
      >
        <div className="flex justify-end px-3 pt-3">
          <button
            type="button"
            onClick={() => mobileMenu.current?.close()}
            aria-label="Tutup menu"
            className="grid size-10 place-items-center rounded-lg hover:bg-white/10"
          >
            <X className="size-5" />
          </button>
        </div>
        {sidebarContent}
      </dialog>

      {/* Main Content */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => mobileMenu.current?.showModal()}
                aria-label="Buka menu navigasi"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <Link
                href="/operator/settings"
                className="inline-flex items-center gap-2"
                title="Kelola status voting di Pengaturan"
              >
                <Badge variant={votingOpen ? "success" : "danger"}>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      votingOpen ? "bg-[var(--status-success)]" : "bg-[var(--status-danger)]"
                    }`}
                  />
                  {votingOpen ? "VOTING DIBUKA" : "VOTING DITUTUP"}
                </Badge>
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <ButtonLink href="/operator/settings" variant="secondary" size="sm" aria-label="Pengaturan sesi">
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pengaturan Sesi</span>
              </ButtonLink>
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
