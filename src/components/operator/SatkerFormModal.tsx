"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export interface SatkerItem {
  id: string;
  code: string | null;
  name: string;
  isActive: boolean;
  _count: {
    voters: number;
  };
}

interface SatkerFormModalProps {
  open: boolean;
  onClose: () => void;
  editing: SatkerItem | null;
  onSaved: () => void;
}

export function SatkerFormModal({
  open,
  onClose,
  editing,
  onSaved,
}: SatkerFormModalProps) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setCode(editing.code ?? "");
      setName(editing.name);
      setIsActive(editing.isActive);
    } else {
      setCode("");
      setName("");
      setIsActive(true);
    }
  }, [open, editing]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const url = editing
        ? `/api/operator/satker/${editing.id}`
        : "/api/operator/satker";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name, isActive }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Gagal menyimpan satuan kerja.");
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
      title={editing ? "Edit Satuan Kerja" : "Tambah Satuan Kerja"}
      subtitle="Daftar satuan kerja aktif akan muncul sebagai pilihan saat penonton mendaftar akun."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)] px-4 py-3 text-sm text-[var(--status-danger)]">
            {error}
          </div>
        )}

        <Input
          label="Kode Satker (Opsional)"
          name="code"
          placeholder="Contoh: 7500 atau BPS-01"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />

        <Input
          label="Nama Satuan Kerja"
          name="name"
          placeholder="Contoh: BPS Provinsi Gorontalo"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3">
          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)]">
              Status Aktif
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              Hanya satuan kerja aktif yang tampil di formulir registrasi penonton.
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
            {editing ? "Simpan Perubahan" : "Tambah Satker"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
