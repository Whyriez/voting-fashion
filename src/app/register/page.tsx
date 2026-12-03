"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Lock, UserPlus } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { AuthShell } from "@/components/ui/AuthShell";
import { Input } from "@/components/ui/Input";
import { Button, ButtonLink } from "@/components/ui/Button";

interface SatkerOption {
  id: string;
  code: string | null;
  name: string;
}

interface RegistrationPublicPayload {
  event: {
    eventName: string;
    eventSubtitle: string;
  };
  registration: {
    canRegister: boolean;
    status: "open" | "closed" | "not_started" | "expired";
    message: string;
  };
  satkers: SatkerOption[];
}

export default function VoterRegisterPage() {
  const router = useRouter();
  const [meta, setMeta] = useState<RegistrationPublicPayload | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [satkerId, setSatkerId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/public/satker", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: RegistrationPublicPayload) => {
        setMeta(data);
        if (data.satkers?.length > 0) {
          setSatkerId(data.satkers[0].id);
        }
      })
      .catch(() => {
        setError("Gagal memuat informasi pendaftaran.");
      })
      .finally(() => {
        setLoadingMeta(false);
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/voter/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          satkerId,
          password,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal mendaftarkan akun.");
        setSubmitting(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
      setSubmitting(false);
    }
  }

  return (
    <AuthShell section="Akun Penonton" title="Daftar akun voting" description="Buat akun untuk mendapatkan saldo poin penilaian." eventName={meta?.event.eventName}>
      {loadingMeta ? (
        <Card className="p-6">
          <div className="space-y-3">
            <div className="h-10 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
            <div className="h-10 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
            <div className="h-10 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
            <div className="h-10 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          </div>
        </Card>
      ) : meta && !meta.registration.canRegister ? (
        <Card className="p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-danger-soft)] text-[var(--status-danger)]">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="font-editorial mt-4 text-xl font-semibold text-[var(--text-primary)]">
            Pendaftaran Tidak Tersedia
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {meta.registration.message}
          </p>
          <div className="mt-6 space-y-2">
            <ButtonLink href="/login" size="lg" className="h-auto min-h-12 w-full py-2">
              Masuk dengan akun yang sudah ada
            </ButtonLink>
            <ButtonLink href="/" variant="secondary" className="w-full">
              Lihat daftar peserta
            </ButtonLink>
          </div>
        </Card>
      ) : (
        <Card className="p-6 sm:p-8">
          {meta?.registration.message && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--accent-gold)]/35 bg-[var(--accent-gold-soft)]/70 px-3.5 py-2.5 text-xs text-[#78591E]">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
              <span>{meta.registration.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)] px-4 py-3 text-sm text-[var(--status-danger)]"
              >
                {error}
              </div>
            )}

            <Input
              label="Nama Lengkap"
              name="name"
              placeholder="Contoh: Budi Santoso"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <Input
              label="Username"
              name="username"
              autoComplete="username"
              placeholder="budi.santoso"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              hint="Huruf kecil, angka, titik (.), underscore (_), atau strip (-)."
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="satkerId"
                className="block text-sm font-semibold text-ink"
              >
                Satuan Kerja (BPS)
              </label>
              <select
                id="satkerId"
                value={satkerId}
                onChange={(e) => setSatkerId(e.target.value)}
                required
                className="min-h-11 w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base text-ink sm:text-sm"
              >
                {meta?.satkers.length === 0 ? (
                  <option value="">Belum ada satuan kerja aktif</option>
                ) : (
                  meta?.satkers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code ? `[${s.code}] ${s.name}` : s.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <Input
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimal 6 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Input
              label="Konfirmasi Password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Ulangi password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            <Button
              type="submit"
              size="lg"
              loading={submitting}
              disabled={!satkerId}
              className="w-full"
            >
              <UserPlus className="h-4 w-4" />
              Daftar &amp; Masuk
            </Button>
          </form>

          <div className="mt-5 border-t border-[var(--border-hairline)] pt-4 text-center text-sm text-[var(--text-secondary)]">
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--accent-gold)] hover:underline"
            >
              Masuk di sini
            </Link>
          </div>
        </Card>
      )}

    </AuthShell>
  );
}
