"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { AuthShell } from "@/components/ui/AuthShell";

export default function OperatorLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Gagal masuk. Periksa kembali kredensial Anda.");
        setLoading(false);
        return;
      }

      router.replace("/operator/leaderboard");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
      setLoading(false);
    }
  }

  return (
    <AuthShell section="Panel Operator" title="Masuk sebagai operator" description="Kelola sesi voting, peserta, dan hasil penilaian.">
      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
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
            placeholder="operator"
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

          <Button
            type="submit"
            size="lg"
            loading={loading}
            className="w-full"
          >
            <Lock className="h-4 w-4" />
            Masuk sebagai Operator
          </Button>
        </form>
      </Card>

    </AuthShell>
  );
}
