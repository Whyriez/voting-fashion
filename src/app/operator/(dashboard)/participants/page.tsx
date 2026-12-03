"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  Check,
  X,
  Download,
  Upload,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  ParticipantFormModal,
  type ParticipantItem,
} from "@/components/operator/ParticipantFormModal";
import { ParticipantImportModal } from "@/components/operator/ParticipantImportModal";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";

export default function OperatorParticipantsPage() {
  const { showToast } = useToast();
  const [participants, setParticipants] = useState<ParticipantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editing, setEditing] = useState<ParticipantItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParticipantItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadParticipants = useCallback(async () => {
    try {
      const res = await fetch("/api/operator/participants", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat peserta");
      const data = await res.json();
      setParticipants(data.participants ?? []);
    } catch {
      showToast("Gagal memuat daftar peserta.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  async function toggleOnStage(item: ParticipantItem) {
    try {
      const res = await fetch(`/api/operator/participants/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isOnStage: !item.isOnStage }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal mengubah sorotan panggung.", "error");
        return;
      }
      showToast(
        !item.isOnStage
          ? `#${String(item.orderNo).padStart(2, "0")} ${item.name} ditandai Sedang Tampil.`
          : `Sorotan panggung untuk ${item.name} dimatikan.`,
        "success"
      );
      loadParticipants();
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    }
  }

  async function toggleActive(item: ParticipantItem) {
    try {
      const res = await fetch(`/api/operator/participants/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal memperbarui status peserta.", "error");
        return;
      }
      showToast(
        `${item.name} ${!item.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
        "success"
      );
      loadParticipants();
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/operator/participants/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal menghapus peserta.", "error");
        return;
      }
      showToast(`${deleteTarget.name} berhasil dihapus.`, "success");
      setDeleteTarget(null);
      loadParticipants();
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const nextOrderNo =
    participants.length > 0
      ? Math.max(...participants.map((p) => p.orderNo)) + 1
      : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            Manajemen Lineup
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Daftar Peserta
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Kelola nomor urut tampil, foto, dan tandai peserta yang sedang berada di panggung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            disabled={participants.length === 0}
            onClick={() => {
              window.location.href = "/api/operator/participants/export";
            }}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>

          <Button
            variant="secondary"
            onClick={() => setImportModalOpen(true)}
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>

          <Button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Peserta
          </Button>
        </div>
      </div>

      {loading ? (
        <Card className="p-6">
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-xl bg-[var(--bg-subtle)]"
              />
            ))}
          </div>
        </Card>
      ) : participants.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-editorial text-lg font-semibold text-[var(--text-primary)]">
            Belum Ada Peserta Terdaftar
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tambahkan peserta fashion show agar penonton bisa mulai memilih dan memberi penilaian.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setImportModalOpen(true)}
            >
              <Upload className="h-4 w-4" />
              Import CSV
            </Button>
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Tambah Peserta Pertama
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="px-4 py-3">No.</th>
                  <th className="px-4 py-3">Peserta</th>
                  <th className="px-4 py-3">Panggung</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {participants.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-[var(--bg-canvas)]/70 ${
                      item.isOnStage ? "bg-[var(--accent-gold-soft)]/35" : ""
                    } ${!item.isActive ? "opacity-60" : ""}`}
                  >
                    <td className="tabular-nums px-4 py-3.5 font-semibold text-[var(--text-primary)]">
                      #{String(item.orderNo).padStart(2, "0")}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <ParticipantAvatar
                          name={item.name}
                          photoUrl={item.photoUrl}
                          sizeClass="h-14 w-11"
                          roundedClass="rounded-xl"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--text-primary)]">
                            {item.name}
                          </p>
                          <p className="truncate text-xs text-[var(--text-secondary)]">
                            {[item.category, item.outfitTitle].filter(Boolean).join(" • ") ||
                              "Tanpa keterangan busana"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Button
                        variant={item.isOnStage ? "gold" : "secondary"}
                        size="sm"
                        onClick={() => toggleOnStage(item)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {item.isOnStage ? "Sedang Tampil" : "Tandai Tampil"}
                      </Button>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleActive(item)}
                        title="Klik untuk aktif/nonaktifkan"
                      >
                        <Badge variant={item.isActive ? "success" : "neutral"}>
                          {item.isActive ? (
                            <>
                              <Check className="h-3 w-3" /> Aktif
                            </>
                          ) : (
                            <>
                              <X className="h-3 w-3" /> Nonaktif
                            </>
                          )}
                        </Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => {
                            setEditing(item);
                            setModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Hapus ${item.name}`}
                          onClick={() => setDeleteTarget(item)}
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

      <ParticipantFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        defaultOrderNo={nextOrderNo}
        onSaved={() => {
          showToast(
            editing ? "Data peserta diperbarui." : "Peserta baru ditambahkan.",
            "success"
          );
          loadParticipants();
        }}
      />

      <ParticipantImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImported={(summary) => {
          showToast(
            `Import selesai: ${summary.created} ditambah, ${summary.updated} diperbarui, ${summary.skipped} dilewati.`,
            "success"
          );
          loadParticipants();
        }}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Peserta"
        subtitle="Seluruh suara/penilaian untuk peserta ini juga akan terhapus."
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Apakah Anda yakin ingin menghapus peserta{" "}
          <span className="font-semibold text-[var(--text-primary)]">
            #{String(deleteTarget?.orderNo ?? 0).padStart(2, "0")} {deleteTarget?.name}
          </span>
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
          <Button variant="danger" onClick={confirmDelete} loading={deleting}>
            Hapus Peserta
          </Button>
        </div>
      </Modal>
    </div>
  );
}
