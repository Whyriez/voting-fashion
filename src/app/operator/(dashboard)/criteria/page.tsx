"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, AlertTriangle, Check, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  CriterionFormModal,
  type CriterionItem,
} from "@/components/operator/CriterionFormModal";

export default function OperatorCriteriaPage() {
  const { showToast } = useToast();
  const [criteria, setCriteria] = useState<CriterionItem[]>([]);
  const [hasVotes, setHasVotes] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CriterionItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CriterionItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCriteria = useCallback(async () => {
    try {
      const res = await fetch("/api/operator/criteria", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat aspek");
      const data = await res.json();
      setCriteria(data.criteria ?? []);
      setHasVotes(Boolean(data.hasVotes));
    } catch {
      showToast("Gagal memuat daftar aspek penilaian.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCriteria();
  }, [loadCriteria]);

  const totalActiveWeight = useMemo(
    () =>
      criteria
        .filter((c) => c.isActive && c.weight > 0)
        .reduce((acc, c) => acc + c.weight, 0),
    [criteria]
  );

  async function toggleActive(item: CriterionItem) {
    try {
      const res = await fetch(`/api/operator/criteria/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal memperbarui status aspek.", "error");
        return;
      }
      showToast(
        `Aspek "${item.name}" ${!item.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
        "success"
      );
      loadCriteria();
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/operator/criteria/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal menghapus aspek.", "error");
        return;
      }
      showToast(`Aspek "${deleteTarget.name}" dihapus.`, "success");
      setDeleteTarget(null);
      loadCriteria();
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const nextSortOrder =
    criteria.length > 0 ? Math.max(...criteria.map((c) => c.sortOrder)) + 1 : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            Komponen Penilaian
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            Aspek Penilaian
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Atur aspek penilaian dan bobotnya. Sistem menormalisasi bobot aktif ke total 100% secara otomatis.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Tambah Aspek
        </Button>
      </div>

      {hasVotes && (
        <div className="flex items-start gap-3 rounded-2xl border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-soft)] px-4 py-3 text-sm text-[#78591E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
          <div>
            <span className="font-semibold">Perhatian:</span> Sudah ada suara penonton yang masuk. Mengubah atau menonaktifkan aspek di tengah acara akan langsung memengaruhi perhitungan skor leaderboard.
          </div>
        </div>
      )}

      {loading ? (
        <Card className="p-6">
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-[var(--bg-subtle)]"
              />
            ))}
          </div>
        </Card>
      ) : criteria.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-editorial text-lg font-semibold text-[var(--text-primary)]">
            Belum Ada Aspek Penilaian
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tambahkan minimal satu aspek penilaian aktif agar penonton dapat memberikan rating.
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Tambah Aspek Pertama
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Aspek</th>
                  <th className="px-4 py-3 text-right">Bobot Input</th>
                  <th className="px-4 py-3 text-right">Bobot Efektif</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {criteria.map((item) => {
                  const effectivePct =
                    item.isActive && totalActiveWeight > 0
                      ? ((item.weight / totalActiveWeight) * 100).toFixed(1)
                      : "0.0";

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors hover:bg-[var(--bg-canvas)]/70 ${
                        !item.isActive ? "opacity-60" : ""
                      }`}
                    >
                      <td className="tabular-nums px-4 py-3.5 font-medium text-[var(--text-secondary)]">
                        #{item.sortOrder}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="mt-0.5 max-w-md text-xs text-[var(--text-secondary)]">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-right font-medium text-[var(--text-primary)]">
                        {item.weight}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-right">
                        <Badge variant={item.isActive ? "gold" : "neutral"}>
                          {effectivePct}%
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => toggleActive(item)}
                          title="Klik untuk ubah status aktif"
                          className="inline-flex items-center"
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <CriterionFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        defaultSortOrder={nextSortOrder}
        onSaved={() => {
          showToast(
            editing ? "Aspek penilaian diperbarui." : "Aspek penilaian ditambahkan.",
            "success"
          );
          loadCriteria();
        }}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Aspek Penilaian"
        subtitle="Tindakan ini juga menghapus seluruh skor pada aspek ini."
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Apakah Anda yakin ingin menghapus aspek{" "}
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
            Hapus Aspek
          </Button>
        </div>
      </Modal>
    </div>
  );
}
