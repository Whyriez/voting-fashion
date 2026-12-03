"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Check,
  QrCode,
  AlertTriangle,
  Power,
  Save,
  Trash2,
  Calculator,
  Lock,
  CalendarClock,
  X,
} from "lucide-react";
import { evaluateRegistrationWindow } from "@/lib/registration";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { QrShareModal } from "@/components/operator/QrShareModal";

interface EventSettingsData {
  id: number;
  eventName: string;
  eventSubtitle: string;
  votingOpen: boolean;
  allowEditVote: boolean;
  maxRating: number;
  pointBudget: number;
  registrationOpen: boolean;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
}

function toDatetimeLocalValue(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocalValue(localValue: string): string | null {
  if (!localValue.trim()) return null;
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

interface CountsData {
  activeParticipants: number;
  activeCriteria: number;
}

export default function OperatorSettingsPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingVote, setTogglingVote] = useState(false);

  const [eventName, setEventName] = useState("");
  const [eventSubtitle, setEventSubtitle] = useState("");
  const [votingOpen, setVotingOpen] = useState(false);
  const [allowEditVote, setAllowEditVote] = useState(true);
  const [maxRating, setMaxRating] = useState(10);
  const [pointBudget, setPointBudget] = useState(200);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [registrationStartLocal, setRegistrationStartLocal] = useState("");
  const [registrationEndLocal, setRegistrationEndLocal] = useState("");
  const [savingReg, setSavingReg] = useState(false);
  const [counts, setCounts] = useState<CountsData>({
    activeParticipants: 0,
    activeCriteria: 4,
  });

  const [publicUrl, setPublicUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [regQrOpen, setRegQrOpen] = useState(false);
  const [copiedRegUrl, setCopiedRegUrl] = useState(false);

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState("");
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPublicUrl(window.location.origin);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/operator/settings", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat pengaturan");
      const data: { settings: EventSettingsData; counts?: CountsData } =
        await res.json();
      setEventName(data.settings.eventName);
      setEventSubtitle(data.settings.eventSubtitle);
      setVotingOpen(data.settings.votingOpen);
      setAllowEditVote(data.settings.allowEditVote);
      setMaxRating(data.settings.maxRating);
      setPointBudget(data.settings.pointBudget);
      setRegistrationOpen(data.settings.registrationOpen);
      setRegistrationStartLocal(
        toDatetimeLocalValue(data.settings.registrationStartAt)
      );
      setRegistrationEndLocal(
        toDatetimeLocalValue(data.settings.registrationEndAt)
      );
      if (data.counts) {
        setCounts(data.counts);
      }
    } catch {
      showToast("Gagal memuat pengaturan acara.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  function broadcastUpdate(nextVotingOpen: boolean, nextEventName: string) {
    window.dispatchEvent(
      new CustomEvent("operator-settings-updated", {
        detail: { votingOpen: nextVotingOpen, eventName: nextEventName },
      })
    );
    router.refresh();
  }

  async function handleToggleVoting() {
    setTogglingVote(true);
    const nextValue = !votingOpen;
    try {
      const res = await fetch("/api/operator/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ votingOpen: nextValue }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal mengubah status voting.", "error");
        return;
      }
      setVotingOpen(nextValue);
      broadcastUpdate(nextValue, eventName);
      showToast(
        nextValue ? "Sesi voting resmi DIBUKA." : "Sesi voting DITUTUP.",
        "success"
      );
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setTogglingVote(false);
    }
  }

  function handleAutoCalculateBudget() {
    if (votingOpen) return;
    const recommended = Math.max(
      10,
      Math.round(counts.activeParticipants * counts.activeCriteria * maxRating * 0.5)
    );
    setPointBudget(recommended);
    showToast(
      `Saldo poin dihitung otomatis menjadi ${recommended} poin per penonton.`,
      "info"
    );
  }

  async function handleSaveRegistration(e: React.FormEvent) {
    e.preventDefault();
    setSavingReg(true);
    try {
      const res = await fetch("/api/operator/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationOpen,
          registrationStartAt: fromDatetimeLocalValue(registrationStartLocal),
          registrationEndAt: fromDatetimeLocalValue(registrationEndLocal),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan jadwal registrasi.", "error");
        return;
      }
      setRegistrationOpen(data.settings.registrationOpen);
      setRegistrationStartLocal(
        toDatetimeLocalValue(data.settings.registrationStartAt)
      );
      setRegistrationEndLocal(
        toDatetimeLocalValue(data.settings.registrationEndAt)
      );
      showToast("Pengaturan jadwal registrasi akun disimpan.", "success");
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setSavingReg(false);
    }
  }

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = votingOpen
        ? {
            eventName,
            eventSubtitle,
            allowEditVote,
          }
        : {
            eventName,
            eventSubtitle,
            allowEditVote,
            maxRating,
            pointBudget,
          };

      const res = await fetch("/api/operator/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan pengaturan.", "error");
        return;
      }
      broadcastUpdate(votingOpen, data.settings.eventName);
      showToast("Pengaturan acara disimpan.", "success");
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setSaving(false);
    }
  }

  const registerUrl = publicUrl
    ? `${publicUrl.replace(/\/+$/, "")}/register`
    : "";

  async function handleCopyUrl() {
    if (!publicUrl) return;
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    showToast("Link voting disalin ke clipboard.", "success");
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCopyRegisterUrl() {
    if (!registerUrl) return;
    await navigator.clipboard.writeText(registerUrl);
    setCopiedRegUrl(true);
    showToast("Link registrasi langsung disalin ke clipboard.", "success");
    setTimeout(() => setCopiedRegUrl(false), 2000);
  }

  async function handleResetVotes(e: React.FormEvent) {
    e.preventDefault();
    if (resetConfirmation !== "RESET VOTING") return;
    setResetting(true);
    try {
      const res = await fetch("/api/operator/reset-votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: resetConfirmation }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal mereset data voting.", "error");
        return;
      }
      showToast("Semua data voting berhasil dihapus (gladi resik bersih).", "success");
      setResetModalOpen(false);
      setResetConfirmation("");
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setResetting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-36 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
          Kontrol Acara
        </p>
        <h1 className="page-title mt-1">
          Pengaturan & Sesi Voting
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Buka atau tutup sesi voting, bagikan tautan QR ke penonton, serta kelola konfigurasi acara.
        </p>
      </div>

      {/* Voting Open/Close Control */}
      <Card
        className={`p-6 ${
          votingOpen
            ? "border-[var(--status-success)]/30 bg-[var(--status-success-soft)]/35"
            : "border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)]/35"
        }`}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <h2 className="section-title">
                Status Sesi Voting
              </h2>
              <Badge variant={votingOpen ? "success" : "danger"}>
                {votingOpen ? "VOTING DIBUKA" : "VOTING DITUTUP"}
              </Badge>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              {votingOpen
                ? "Penonton saat ini dapat mengakses formulir penilaian dan mengirim suara."
                : "Penilaian dikunci. Penonton hanya melihat pesan bahwa voting belum dibuka atau telah ditutup."}
            </p>
          </div>

          <Button
            variant={votingOpen ? "danger" : "primary"}
            size="lg"
            onClick={handleToggleVoting}
            loading={togglingVote}
            className="shrink-0"
          >
            <Power className="h-4 w-4" />
            {votingOpen ? "Tutup Sesi Voting" : "Buka Sesi Voting"}
          </Button>
        </div>
      </Card>

      {/* Share Link & QR */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-lg font-semibold tracking-tight">
              Bagikan Link Voting Penonton
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Bagikan tautan ini atau tampilkan QR Code di layar panggung untuk dipindai penonton.
            </p>
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
              <span className="truncate font-mono text-xs sm:text-sm">
                {publicUrl || "http://localhost:3000"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" onClick={handleCopyUrl}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Tersalin" : "Salin URL"}
            </Button>
            <Button onClick={() => setQrOpen(true)}>
              <QrCode className="h-4 w-4" />
              Tampilkan QR Code
            </Button>
          </div>
        </div>
      </Card>

      {/* Event Config Form */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold tracking-tight">
          Identitas Acara & Aturan Penilaian
        </h2>
        <form onSubmit={handleSaveForm} className="mt-4 space-y-4">
          <Input
            label="Nama Acara"
            name="eventName"
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            required
          />

          <Input
            label="Subjudul Acara"
            name="eventSubtitle"
            value={eventSubtitle}
            onChange={(e) => setEventSubtitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pointBudget"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Saldo Poin per Penonton
                </label>
                {votingOpen && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--status-danger)]">
                    <Lock className="h-3 w-3" />
                    Terkunci
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="pointBudget"
                  type="number"
                  min={1}
                  step={1}
                  disabled={votingOpen}
                  value={pointBudget}
                  onChange={(e) => setPointBudget(Number(e.target.value))}
                  required
                  className="tabular-nums w-32 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-70"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={votingOpen}
                  onClick={handleAutoCalculateBudget}
                >
                  <Calculator className="h-3.5 w-3.5" />
                  Hitung Otomatis (50%)
                </Button>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                Dengan {counts.activeParticipants} peserta aktif &amp; {counts.activeCriteria} aspek (maks {maxRating}), 50% saldo ={" "}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {Math.max(
                    10,
                    Math.round(
                      counts.activeParticipants * counts.activeCriteria * maxRating * 0.5
                    )
                  )}{" "}
                  poin
                </strong>{" "}
                per penonton.
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="maxRating"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Batas Maksimal per Aspek
                </label>
                {votingOpen && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--status-danger)]">
                    <Lock className="h-3 w-3" />
                    Terkunci
                  </span>
                )}
              </div>
              <select
                id="maxRating"
                value={maxRating}
                disabled={votingOpen}
                onChange={(e) => setMaxRating(Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-70"
              >
                <option value={10}>0 – 10 Poin (Rekomendasi — Minim Seri)</option>
                <option value={5}>0 – 5 Poin</option>
              </select>
              <p className="text-[11px] leading-relaxed text-[#78591E]">
                {votingOpen
                  ? "Tutup sesi voting terlebih dahulu untuk mengubah saldo poin atau skala maksimal."
                  : "Jika mengubah skala setelah ada suara uji coba masuk, lakukan Reset Semua Voting di Zona Bahaya."}
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
            <div>
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Izinkan Edit &amp; Geser Poin
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                Penonton dapat mengubah atau menarik poin ke peserta lain selama voting dibuka
              </span>
            </div>
            <input
              type="checkbox"
              checked={allowEditVote}
              onChange={(e) => setAllowEditVote(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-gold)]"
            />
          </label>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Simpan Pengaturan
            </Button>
          </div>
        </form>
      </Card>

      {/* Pengaturan Registrasi Akun Penonton */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[var(--accent-gold)]" />
            <h2 className="text-lg font-semibold tracking-tight">
              Jadwal Registrasi Akun Penonton
            </h2>
          </div>
          {(() => {
            const preview = evaluateRegistrationWindow({
              registrationOpen,
              registrationStartAt: registrationStartLocal
                ? new Date(registrationStartLocal)
                : null,
              registrationEndAt: registrationEndLocal
                ? new Date(registrationEndLocal)
                : null,
            });
            return (
              <Badge variant={preview.canRegister ? "success" : "danger"}>
                {preview.canRegister ? "REGISTRASI DIBUKA" : "REGISTRASI DITUTUP"}
              </Badge>
            );
          })()}
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Atur apakah penonton dapat membuat akun baru serta batas hari dan jam pendaftaran.
        </p>

        <form onSubmit={handleSaveRegistration} className="mt-4 space-y-4">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
            <div>
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Izinkan Pendaftaran Akun Baru
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                Matikan untuk langsung menutup halaman pendaftaran meskipun masih dalam rentang jadwal.
              </span>
            </div>
            <input
              type="checkbox"
              checked={registrationOpen}
              onChange={(e) => setRegistrationOpen(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-gold)]"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="registrationStartLocal"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Waktu Mulai (Opsional)
                </label>
                {registrationStartLocal && (
                  <button
                    type="button"
                    onClick={() => setRegistrationStartLocal("")}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3 w-3" /> Kosongkan
                  </button>
                )}
              </div>
              <input
                id="registrationStartLocal"
                type="datetime-local"
                value={registrationStartLocal}
                onChange={(e) => setRegistrationStartLocal(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="registrationEndLocal"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Batas Akhir Hari &amp; Jam (Opsional)
                </label>
                {registrationEndLocal && (
                  <button
                    type="button"
                    onClick={() => setRegistrationEndLocal("")}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3 w-3" /> Kosongkan
                  </button>
                )}
              </div>
              <input
                id="registrationEndLocal"
                type="datetime-local"
                value={registrationEndLocal}
                onChange={(e) => setRegistrationEndLocal(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
            {
              evaluateRegistrationWindow({
                registrationOpen,
                registrationStartAt: registrationStartLocal
                  ? new Date(registrationStartLocal)
                  : null,
                registrationEndAt: registrationEndLocal
                  ? new Date(registrationEndLocal)
                  : null,
              }).message
            }
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={savingReg}>
              <Save className="h-4 w-4" />
              Simpan Jadwal Registrasi
            </Button>
          </div>
        </form>

        <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-gold/35 bg-[var(--accent-gold-soft)]/35 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-ink">
              QR Code Meja Registrasi (Langsung ke Halaman Daftar)
            </p>
            <p className="text-xs text-muted">
              Cetak poster QR siap pakai untuk meja registrasi / tanda tangan di depan agar tamu langsung diarahkan ke halaman pendaftaran akun.
            </p>
            <p className="mt-1.5 truncate rounded-lg border border-hairline bg-surface px-3 py-1.5 font-mono text-xs text-ink">
              {registerUrl || "http://localhost:3000/register"}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleCopyRegisterUrl}>
              {copiedRegUrl ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedRegUrl ? "Tersalin" : "Salin Link Daftar"}
            </Button>
            <Button variant="gold" size="sm" onClick={() => setRegQrOpen(true)}>
              <QrCode className="h-3.5 w-3.5" />
              Generate QR Registrasi
            </Button>
          </div>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="border-[var(--status-danger)]/30 bg-[var(--status-danger-soft)]/30 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[var(--status-danger)]">
              <AlertTriangle className="h-4 w-4" />
              <h2 className="text-lg font-semibold tracking-tight">
                Zona Bahaya — Reset Data Voting
              </h2>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              Menghapus seluruh poin penilaian yang masuk (berguna setelah gladi resik). Akun penonton terdaftar, satuan kerja, daftar peserta, dan aspek penilaian tidak dihapus.
            </p>
          </div>

          <Button
            variant="danger"
            onClick={() => {
              setResetConfirmation("");
              setResetModalOpen(true);
            }}
            className="shrink-0"
          >
            <Trash2 className="h-4 w-4" />
            Reset Semua Voting
          </Button>
        </div>
      </Card>

      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        publicUrl={publicUrl}
        eventName={eventName}
      />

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

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Konfirmasi Reset Voting"
        subtitle="Tindakan ini permanen dan akan menghapus seluruh suara yang sudah masuk."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleResetVotes} className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Untuk melanjutkan, ketik persis{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--status-danger)]">
              RESET VOTING
            </code>{" "}
            pada kolom di bawah ini:
          </p>

          <Input
            name="resetConfirmation"
            placeholder="RESET VOTING"
            value={resetConfirmation}
            onChange={(e) => setResetConfirmation(e.target.value)}
            required
          />

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setResetModalOpen(false)}
              disabled={resetting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={resetting}
              disabled={resetConfirmation !== "RESET VOTING"}
            >
              Hapus Semua Suara
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
