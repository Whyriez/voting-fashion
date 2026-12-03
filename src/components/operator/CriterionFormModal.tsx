"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export interface CriterionItem {
  id: string;
  name: string;
  description: string | null;
  weight: number;
  sortOrder: number;
  isActive: boolean;
}

interface CriterionFormModalProps {
  open: boolean;
  onClose: () => void;
  editing: CriterionItem | null;
  defaultSortOrder: number;
  onSaved: () => void;
}

export function CriterionFormModal({
  open,
  onClose,
  editing,
  defaultSortOrder,
  onSaved,
}: CriterionFormModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [weight, setWeight] = useState("25");
  const [sortOrder, setSortOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setName(editing.name);
      setDescription(editing.description ?? "");
      setWeight(String(editing.weight));
      setSortOrder(String(editing.sortOrder));
      setIsActive(editing.isActive);
    } else {
      setName("");
      setDescription("");
      setWeight("25");
      setSortOrder(String(defaultSortOrder));
      setIsActive(true);
    }
  }, [open, editing, defaultSortOrder]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        name,
        description,
        weight: Number(weight),
        sortOrder: Number(sortOrder),
        isActive,
      };

      const url = editing
        ? `/api/operator/criteria/${editing.id}`
        : "/api/operator/criteria";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Gagal menyimpan aspek penilaian.");
        setSaving(false);
        return;
      }

      onSaved();
      onClose();
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit Aspek Penilaian" : "Tambah Aspek Penilaian"}
      subtitle="Bobot akan dinormalisasi otomatis berdasarkan seluruh aspek yang aktif."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)] px-4 py-3 text-sm text-[var(--status-danger)]">
            {error}
          </div>
        )}

        <Input
          label="Nama Aspek"
          name="name"
          placeholder="Contoh: Kesesuaian Tema & Kostum"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <div className="space-y-1.5">
          <label
            htmlFor="criterion-description"
            className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Deskripsi Singkat (Opsional)
          </label>
          <textarea
            id="criterion-description"
            rows={2}
            placeholder="Panduan singkat bagi penonton saat memberi rating"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-[var(--accent-gold)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Bobot Nilai"
            name="weight"
            type="number"
            step="0.1"
            min="0.1"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            hint="Misal 30 atau 1.5"
            required
          />
          <Input
            label="Urutan Tampil"
            name="sortOrder"
            type="number"
            min="0"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            required
          />
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)]">
              Aspek Aktif
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              Hanya aspek aktif yang ditampilkan ke penonton dan masuk hitungan skor.
            </span>
          </div>
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-gold)]"
          />
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? "Simpan Perubahan" : "Tambah Aspek"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
