"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Building2, ChevronDown } from "lucide-react";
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

interface SatkerOption {
  id: string;
  code: string | null;
  name: string;
  isActive: boolean;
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
  const [isActive, setIsActive] = useState(true);
  const [isOnStage, setIsOnStage] = useState(false);

  const [satkers, setSatkers] = useState<SatkerOption[]>([]);
  const [loadingSatkers, setLoadingSatkers] = useState(false);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);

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
      setIsActive(editing.isActive);
      setIsOnStage(editing.isOnStage);
    } else {
      setOrderNo(String(defaultOrderNo));
      setName("");
      setCategory("");
      setOutfitTitle("");
      setIsActive(true);
      setIsOnStage(false);
    }
    setCustomCategoryMode(false);
  }, [open, editing, defaultOrderNo]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingSatkers(true);

    fetch("/api/operator/satker", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("fetch failed"))))
      .then((data: { satkers?: SatkerOption[] }) => {
        if (cancelled) return;
        const active = (data.satkers ?? []).filter((s) => s.isActive);
        setSatkers(active);
      })
      .catch(() => {
        if (!cancelled) setSatkers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSatkers(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  const satkerNames = useMemo(() => new Set(satkers.map((s) => s.name)), [satkers]);

  // Keep existing custom category values editable if they don't match an active Satker
  useEffect(() => {
    if (!open || loadingSatkers) return;
    const trimmed = category.trim();
    if (trimmed && !satkerNames.has(trimmed)) {
      setCustomCategoryMode(true);
    }
  }, [open, loadingSatkers, category, satkerNames]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        orderNo: Number(orderNo),
        name,
        category: category.trim(),
        outfitTitle: outfitTitle.trim(),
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

  const selectValue = customCategoryMode
    ? "__custom__"
    : category && satkerNames.has(category)
      ? category
      : "";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit Peserta" : "Tambah Peserta"}
      subtitle="Lengkapi nomor urut, nama peserta, asal satuan kerja, dan tema busana."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)] px-4 py-3 text-sm text-[var(--status-danger)]"
          >
            {error}
          </div>
        )}

        {/* Row 1: Identitas Utama */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
          <Input
            label="No. Urut"
            name="orderNo"
            type="number"
            min="1"
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            className="tabular-nums text-center font-semibold"
            required
          />
          <Input
            label="Nama Peserta / Tim"
            name="name"
            placeholder="Contoh: Alya Putri"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {/* Row 2: Satker & Nama Busana */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="participant-satker"
              className="flex items-center gap-1.5 text-sm font-semibold text-ink"
            >
              <Building2 className="size-3.5 text-muted" aria-hidden="true" />
              <span>Satuan Kerja (Satker)</span>
            </label>
            <div className="relative">
              <select
                id="participant-satker"
                value={selectValue}
                disabled={loadingSatkers}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__custom__") {
                    setCustomCategoryMode(true);
                    if (satkerNames.has(category)) {
                      setCategory("");
                    }
                  } else {
                    setCustomCategoryMode(false);
                    setCategory(val);
                  }
                }}
                className="min-h-11 w-full appearance-none rounded-xl border border-[var(--border-hairline)] bg-surface pl-3.5 pr-9 py-2.5 text-base text-ink focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60 sm:text-sm"
              >
                <option value="">
                  {loadingSatkers ? "Memuat daftar Satker..." : "— Pilih Satuan Kerja (Opsional) —"}
                </option>
                {satkers.map((satker) => (
                  <option key={satker.id} value={satker.name}>
                    {satker.code ? `${satker.code} — ${satker.name}` : satker.name}
                  </option>
                ))}
                <option value="__custom__">Lainnya (Ketik Manual)...</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
            </div>

            {customCategoryMode && (
              <div className="pt-1.5">
                <Input
                  name="categoryCustom"
                  placeholder="Ketik nama Satker atau kategori asal..."
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            )}
          </div>

          <Input
            label="Nama Busana (Opsional)"
            name="outfitTitle"
            placeholder="Contoh: Kain Karawo Modern"
            value={outfitTitle}
            onChange={(e) => setOutfitTitle(e.target.value)}
          />
        </div>

        {/* Status Tampil */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-hairline bg-canvas/75 px-4 py-3 transition-colors hover:border-action/35">
            <div className="min-w-0">
              <span className="block text-sm font-semibold text-ink">
                Peserta Aktif
              </span>
              <span className="block text-xs text-muted">
                Tampil di daftar voting penilai
              </span>
            </div>
            <span className="relative inline-flex shrink-0 items-center">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="peer sr-only"
              />
              <span className="h-6 w-11 rounded-full bg-hairline transition-colors peer-checked:bg-action peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold" />
              <span className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-xs transition-transform peer-checked:translate-x-5" />
            </span>
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-hairline bg-canvas/75 px-4 py-3 transition-colors hover:border-gold/50">
            <div className="min-w-0">
              <span className="block text-sm font-semibold text-ink">
                Sedang di Panggung
              </span>
              <span className="block text-xs text-muted">
                Disorot di papan atas penilai
              </span>
            </div>
            <span className="relative inline-flex shrink-0 items-center">
              <input
                type="checkbox"
                checked={isOnStage}
                onChange={(e) => setIsOnStage(e.target.checked)}
                className="peer sr-only"
              />
              <span className="h-6 w-11 rounded-full bg-hairline transition-colors peer-checked:bg-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold" />
              <span className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-xs transition-transform peer-checked:translate-x-5" />
            </span>
          </label>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-hairline pt-4 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="w-full sm:w-auto"
          >
            Batal
          </Button>
          <Button
            type="submit"
            loading={saving}
            className="w-full sm:w-auto"
          >
            {editing ? "Simpan Perubahan" : "Tambah Peserta"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
