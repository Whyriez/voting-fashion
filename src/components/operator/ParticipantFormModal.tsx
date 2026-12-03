"use client";

import React, { useEffect, useState } from "react";
import { Upload, X } from "lucide-react";
import { DEFAULT_PARTICIPANT_PHOTO } from "@/components/voter/ParticipantAvatar";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export interface ParticipantItem {
  id: string;
  orderNo: number;
  name: string;
  category: string | null;
  outfitTitle: string | null;
  photoUrl: string | null;
  isActive: boolean;
  isOnStage: boolean;
}

interface ParticipantFormModalProps {
  open: boolean;
  onClose: () => void;
  editing: ParticipantItem | null;
  defaultOrderNo: number;
  onSaved: () => void;
}

export function ParticipantFormModal({
  open,
  onClose,
  editing,
  defaultOrderNo,
  onSaved,
}: ParticipantFormModalProps) {
  const [orderNo, setOrderNo] = useState("1");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [outfitTitle, setOutfitTitle] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isOnStage, setIsOnStage] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setOrderNo(String(editing.orderNo));
      setName(editing.name);
      setCategory(editing.category ?? "");
      setOutfitTitle(editing.outfitTitle ?? "");
      setPhotoUrl(editing.photoUrl ?? "");
      setIsActive(editing.isActive);
      setIsOnStage(editing.isOnStage);
    } else {
      setOrderNo(String(defaultOrderNo));
      setName("");
      setCategory("");
      setOutfitTitle("");
      setPhotoUrl("");
      setIsActive(true);
      setIsOnStage(false);
    }
  }, [open, editing, defaultOrderNo]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/operator/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal mengunggah foto.");
        return;
      }
      setPhotoUrl(data.url);
    } catch {
      setError("Koneksi gagal saat mengunggah foto.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        orderNo: Number(orderNo),
        name,
        category,
        outfitTitle,
        photoUrl,
        isActive,
        isOnStage,
      };

      const url = editing
        ? `/api/operator/participants/${editing.id}`
        : "/api/operator/participants";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan data peserta.");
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
      title={editing ? "Edit Peserta" : "Tambah Peserta"}
      subtitle="Lengkapi identitas tampil dan foto peserta (opsional)."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)] px-4 py-3 text-sm text-[var(--status-danger)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="No. Urut"
            name="orderNo"
            type="number"
            min="1"
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            required
          />
          <div className="sm:col-span-2">
            <Input
              label="Nama Peserta / Tim"
              name="name"
              placeholder="Contoh: Alya Putri"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Kategori / Asal (Opsional)"
            name="category"
            placeholder="Contoh: Kategori Umum"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <Input
            label="Nama Busana / Tema (Opsional)"
            name="outfitTitle"
            placeholder="Contoh: Kain Karawo Modern"
            value={outfitTitle}
            onChange={(e) => setOutfitTitle(e.target.value)}
          />
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Foto Peserta (Opsional — Upload atau URL)
            </span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {photoUrl ? "Foto Kustom" : "Foto Default"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative h-16 w-12 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              <img
                src={photoUrl || DEFAULT_PARTICIPANT_PHOTO}
                alt="Preview peserta"
                className="h-full w-full object-cover"
              />
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl("")}
                  aria-label="Hapus foto kustom"
                  className="absolute right-0.5 top-0.5 rounded-full bg-black/65 p-0.5 text-white hover:bg-black"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? "Mengunggah..." : "Unggah Foto (Maks 2MB)"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>

          <Input
            name="photoUrl"
            placeholder="Atau tempel URL foto: https://..."
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            hint="Tidak wajib diisi. Jika dikosongkan, foto default runway akan ditampilkan otomatis."
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <div>
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Peserta Aktif
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Tampil di daftar voting
              </span>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-gold)]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <div>
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Sedang di Panggung
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Disorot di urutan teratas
              </span>
            </div>
            <input
              type="checkbox"
              checked={isOnStage}
              onChange={(e) => setIsOnStage(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-gold)]"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving || uploading}>
            Batal
          </Button>
          <Button type="submit" loading={saving} disabled={uploading}>
            {editing ? "Simpan Perubahan" : "Tambah Peserta"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
