"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  SatkerFormModal,
  type SatkerItem,
} from "@/components/operator/SatkerFormModal";

export default function OperatorSatkerPage() {
  const { showToast } = useToast();
  const [satkers, setSatkers] = useState<SatkerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SatkerItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SatkerItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSatkers = useCallback(async () => {
    try {
      const res = await fetch("/api/operator/satker", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat satker");
      const data = await res.json();
      setSatkers(data.satkers ?? []);
    } catch {
      showToast("Gagal memuat daftar satuan kerja.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSatkers();
  }, [loadSatkers]);

  async function toggleActive(item: SatkerItem) {
    try {
      const res = await fetch(`/api/operator/satker/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal memperbarui status satuan kerja.", "error");
        return;
      }
      showToast(
        `${item.name} ${!item.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
        "success"
      );
      loadSatkers();
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/operator/satker/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Gagal menghapus satuan kerja.", "error");
        return;
      }
      showToast(`${deleteTarget.name} berhasil dihapus.`, "success");
      setDeleteTarget(null);
      loadSatkers();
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
            Referensi Unit Kerja
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Manajemen Satuan Kerja
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Kelola daftar Satuan Kerja BPS / unit tamu yang dapat dipilih penonton saat mendaftar akun.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Tambah Satuan Kerja
        </Button>
      </div>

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
      ) : satkers.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-editorial text-lg font-semibold text-[var(--text-primary)]">
            Belum Ada Satuan Kerja
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tambahkan minimal satu satuan kerja agar penonton bisa mendaftarkan akun.
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Satker Pertama
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Satuan Kerja</th>
                  <th className="px-4 py-3 text-right">Akun Terdaftar</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {satkers.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-[var(--bg-canvas)]/70 ${
                      !item.isActive ? "opacity-60" : ""
                    }`}
                  >
                    <td className="tabular-nums px-4 py-3.5 font-mono text-xs font-semibold text-[var(--text-secondary)]">
                      {item.code || "—"}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[var(--text-primary)]">
                      {item.name}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right font-medium text-[var(--text-primary)]">
                      {item._count.voters}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleActive(item)}
                        title="Klik untuk ubah status aktif"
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

      <SatkerFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        onSaved={() => {
          showToast(
            editing ? "Satuan kerja diperbarui." : "Satuan kerja ditambahkan.",
            "success"
          );
          loadSatkers();
        }}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Satuan Kerja"
        subtitle="Satuan kerja yang sudah memiliki akun pemilih tidak dapat dihapus permanen."
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Apakah Anda yakin ingin menghapus satuan kerja{" "}
          <span className="font-semibold text-[var(--text-primary)]">
            {deleteTarget?.name}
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
            Hapus Satker
          </Button>
        </div>
      </Modal>
    </div>
  );
}
