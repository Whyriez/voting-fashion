"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { AuthShell } from "@/components/ui/AuthShell";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

function sanitizeNextPath(raw: string | null): string {
  if (!raw) return "/";
  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }
  return "/";
}

function VoterLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/voter/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal masuk. Periksa username dan password Anda.");
        setLoading(false);
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
      setLoading(false);
    }
  }

  return (
    <AuthShell section="Akun Penonton" title="Masuk untuk menilai" description="Masuk dengan akun Anda untuk menggunakan dompet poin voting.">
      <Card className="p-6 sm:p-8">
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
            label="Username"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="nama.pengguna"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />

          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button type="submit" size="lg" loading={loading} className="w-full">
            <LogIn className="h-4 w-4" />
            Masuk
          </Button>
        </form>

        <div className="mt-5 border-t border-[var(--border-hairline)] pt-4 text-center text-sm text-[var(--text-secondary)]">
          Belum memiliki akun?{" "}
          <Link
            href="/register"
            className="font-semibold text-[var(--accent-gold)] hover:underline"
          >
            Daftar Akun Baru
          </Link>
        </div>
      </Card>

    </AuthShell>
  );
}

export default function VoterLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4">
          <div className="h-72 w-full max-w-md animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        </main>
      }
    >
      <VoterLoginForm />
    </Suspense>
  );
}
