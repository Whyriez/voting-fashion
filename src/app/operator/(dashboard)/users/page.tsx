"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  KeyRound,
  Trash2,
  Copy,
  Check,
  Dices,
  Users,
  UserCheck,
  Clock,
  QrCode,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { QrShareModal } from "@/components/operator/QrShareModal";
import { DEFAULT_EVENT_NAME } from "@/lib/event-brand.mjs";

interface VoterUserItem {
  id: string;
  name: string;
  username: string;
  satkerId: string;
  satker: {
    id: string;
    code: string | null;
    name: string;
  };
  usedPoints: number;
  participantsVoted: number;
  createdAt: string;
  lastSeenAt: string;
}

interface SatkerOption {
  id: string;
  code: string | null;
  name: string;
}

interface UsersResponse {
  summary: {
    totalUsers: number;
    activeVotersCount: number;
    inactiveVotersCount: number;
  };
  satkers: SatkerOption[];
  users: VoterUserItem[];
}

function generateReadablePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export default function OperatorUsersPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<UsersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [satkerId, setSatkerId] = useState("");

  const [resetTarget, setResetTarget] = useState<VoterUserItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [copiedPwd, setCopiedPwd] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<VoterUserItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [regQrOpen, setRegQrOpen] = useState(false);
  const [registerUrl, setRegisterUrl] = useState("");
  const [eventName, setEventName] = useState(DEFAULT_EVENT_NAME);

  useEffect(() => {
    setRegisterUrl(`${window.location.origin}/register`);
    fetch("/api/operator/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { settings?: { eventName?: string } } | null) => {
        if (json?.settings?.eventName) {
          setEventName(json.settings.eventName);
        }
      })
      .catch(() => {
        // Keep default event name cleanly
      });
  }, []);

  const loadUsers = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("q", search.trim());
        if (satkerId) params.set("satkerId", satkerId);
        const queryStr = params.toString();

        const res = await fetch(
          `/api/operator/users${queryStr ? `?${queryStr}` : ""}`,
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error("Gagal memuat akun");
        const json: UsersResponse = await res.json();
        setData(json);
      } catch {
        showToast("Gagal memuat daftar akun terdaftar.", "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, satkerId, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers(true);
    }, 180);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  function openResetModal(user: VoterUserItem) {
    setResetTarget(user);
    setNewPassword("");
    setCopiedPwd(false);
  }

  async function handleCopyPassword() {
    if (!newPassword) return;
    await navigator.clipboard.writeText(newPassword);
    setCopiedPwd(true);
    showToast("Password baru disalin ke clipboard.", "info");
    setTimeout(() => setCopiedPwd(false), 2000);
  }

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    try {
      const res = await fetch(
        `/api/operator/users/${resetTarget.id}/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || "Gagal mereset password.", "error");
        return;
      }
      showToast(
        `Password untuk @${resetTarget.username} berhasil direset.`,
        "success"
      );
      setResetTarget(null);
      setNewPassword("");
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setResetting(false);
    }
  }

  async function handleDeleteUser() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/operator/users/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || "Gagal menghapus akun.", "error");
        return;
      }
      showToast(`Akun @${deleteTarget.username} telah dihapus.`, "success");
      setDeleteTarget(null);
      loadUsers(false);
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            Manajemen Akun Penonton
          </p>
          <h1 className="page-title mt-1">
            Pengguna Terdaftar
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Pantau total pengguna terdaftar, status partisipasi poin, serta bantu reset password jika ada pengguna yang lupa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="gold" onClick={() => setRegQrOpen(true)}>
            <QrCode className="h-4 w-4" />
            QR Registrasi
          </Button>
          <Button
            variant="secondary"
            onClick={() => loadUsers(false)}
            loading={refreshing}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Total Akun Terdaftar</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {data?.summary.totalUsers ?? 0}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Sudah Memberi Poin</span>
            <UserCheck className="h-4 w-4 text-[var(--status-success)]" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--status-success)]">
            {data?.summary.activeVotersCount ?? 0}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Belum Memberi Poin</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {data?.summary.inactiveVotersCount ?? 0}
          </p>
        </Card>
      </div>

      {/* Search & Satker Filter */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, username, atau satuan kerja..."
              aria-label="Cari pengguna"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/65 focus:border-[var(--accent-gold)] focus:outline-none"
            />
          </div>

          <select
            value={satkerId}
            onChange={(e) => setSatkerId(e.target.value)}
            aria-label="Filter satuan kerja"
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
          >
            <option value="">Semua Satuan Kerja</option>
            {(data?.satkers ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.code ? `[${s.code}] ${s.name}` : s.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6">
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-[var(--bg-subtle)]"
              />
            ))}
          </div>
        </Card>
      ) : !data || data.users.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-lg font-semibold tracking-tight">
            {data?.summary.totalUsers === 0
              ? "Belum Ada Akun Terdaftar"
              : "Tidak Ada Akun yang Cocok"}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {data?.summary.totalUsers === 0
              ? "Akun akan muncul di sini setelah penonton mendaftar melalui halaman registrasi."
              : "Coba ubah kata kunci pencarian atau pilih semua satuan kerja."}
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Satuan Kerja</th>
                  <th className="px-4 py-3 text-right">Poin Terpakai</th>
                  <th className="px-4 py-3">Waktu Daftar</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {data.users.map((user) => (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-[var(--bg-canvas)]/70"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {user.name}
                      </p>
                      <p className="font-mono text-xs text-[var(--text-secondary)]">
                        @{user.username}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="neutral">
                        {user.satker.code
                          ? `${user.satker.code} • ${user.satker.name}`
                          : user.satker.name}
                      </Badge>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {user.usedPoints} poin
                      </span>
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        {user.participantsVoted} peserta
                      </span>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                      {new Date(user.createdAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openResetModal(user)}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset Password
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Hapus akun ${user.username}`}
                          onClick={() => setDeleteTarget(user)}
                          className="text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)] hover:text-[var(--status-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Password Pengguna"
        subtitle={
          resetTarget
            ? `${resetTarget.name} (@${resetTarget.username}) • ${resetTarget.satker.name}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <div className="space-y-2">
            <Input
              label="Password Baru"
              name="newPassword"
              type="text"
              placeholder="Minimal 6 karakter"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setNewPassword(generateReadablePassword())}
              >
                <Dices className="h-3.5 w-3.5" />
                Generate Acak
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!newPassword}
                onClick={handleCopyPassword}
              >
                {copiedPwd ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedPwd ? "Tersalin" : "Salin Password"}
              </Button>
            </div>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            Salin dan berikan password baru ini kepada pengguna agar mereka dapat masuk kembali melalui halaman login.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setResetTarget(null)}
              disabled={resetting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              loading={resetting}
              disabled={newPassword.length < 6}
            >
              Simpan Password Baru
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Akun Pengguna"
        subtitle="Tindakan ini menghapus akun beserta seluruh poin penilaian yang pernah dikirim oleh akun ini."
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Yakin ingin menghapus akun{" "}
          <strong className="text-[var(--text-primary)]">
            {deleteTarget?.name} (@{deleteTarget?.username})
          </strong>
          ?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
          >
            Batal
          </Button>
          <Button
            variant="danger"
            onClick={handleDeleteUser}
            loading={deleting}
          >
            Hapus Akun
          </Button>
        </div>
      </Modal>

      <QrShareModal
        open={regQrOpen}
        onClose={() => setRegQrOpen(false)}
        publicUrl={registerUrl}
        eventName={eventName}
        title="QR Code Registrasi Akun Penonton"
        subtitle="Siap cetak untuk meja tanda tangan / registrasi depan. Langsung mengarah ke halaman pendaftaran akun."
        posterBadge="MEJA REGISTRASI PENILAI"
        posterHeadline="Scan untuk Daftar Akun"
        posterInstruction="Arahkan kamera HP untuk langsung menuju halaman pendaftaran akun penilai."
        downloadFileName="qr-registrasi-akun"
      />
    </div>
  );
}
