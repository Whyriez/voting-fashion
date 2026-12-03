"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface RowErrorItem {
  row: number;
  message: string;
}

interface ImportSummary {
  totalRows: number;
  created: number;
  updated: number;
  skipped: number;
}

interface ParticipantImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (summary: ImportSummary) => void;
}

export function ParticipantImportModal({
  open,
  onClose,
  onImported,
}: ParticipantImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"upsert" | "skip">("upsert");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<RowErrorItem[]>([]);

  function resetState() {
    setFile(null);
    setError(null);
    setRowErrors([]);
  }

  function handleClose() {
    if (uploading) return;
    resetState();
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setError(null);
    setRowErrors([]);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", mode);

      const res = await fetch("/api/operator/participants/import", {
        method: "POST",
        body: formData,
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(json.error || "Gagal mengimpor file.");
        if (Array.isArray(json.rowErrors)) {
          setRowErrors(json.rowErrors);
        }
        return;
      }

      onImported(json.summary as ImportSummary);
      resetState();
      onClose();
    } catch {
      setError("Koneksi bermasalah saat mengimpor file.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import Peserta dari Excel"
      subtitle="Unggah file Excel (.xlsx) yang rapi tanpa perlu mengisi satu per satu atau memusingkan format CSV."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            1. Unduh &amp; Isi Template Excel (.xlsx)
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Kolom sudah rapi lengkap dengan dropdown <strong>Ya / Tidak</strong> di Microsoft Excel &amp; Google Sheets.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-2.5"
            onClick={() => {
              window.location.href = "/api/operator/participants/template";
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Unduh Template Excel (.xlsx)
          </Button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="excel-file-input"
            className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            2. Pilih File Excel (.xlsx)
          </label>
          <label
            htmlFor="excel-file-input"
            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-sm transition-colors hover:border-[var(--accent-gold)]"
          >
            <span className="flex items-center gap-2 truncate text-[var(--text-primary)]">
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
              <span className="truncate">
                {file ? file.name : "Klik untuk memilih file .xlsx (atau .csv)"}
              </span>
            </span>
            <span className="shrink-0 text-xs font-medium text-[var(--accent-gold)]">
              Pilih File
            </span>
            <input
              id="excel-file-input"
              type="file"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setError(null);
                setRowErrors([]);
              }}
              className="hidden"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="import-mode"
            className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            3. Jika Nomor Urut Sudah Ada
          </label>
          <select
            id="import-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as "upsert" | "skip")}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
          >
            <option value="upsert">
              Perbarui data peserta yang nomor urutnya sama
            </option>
            <option value="skip">
              Lewati baris yang nomor urutnya sudah terdaftar
            </option>
          </select>
        </div>

        {error && (
          <div className="space-y-2 rounded-xl border border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)] px-4 py-3 text-xs text-[var(--status-danger)]">
            <p className="font-semibold">{error}</p>
            {rowErrors.length > 0 && (
              <ul className="max-h-36 list-disc space-y-1 overflow-y-auto pl-4">
                {rowErrors.map((item, idx) => (
                  <li key={`${item.row}-${idx}`}>
                    Baris {item.row}: {item.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={uploading}
          >
            Batal
          </Button>
          <Button type="submit" loading={uploading} disabled={!file}>
            <Upload className="h-4 w-4" />
            Import Sekarang
          </Button>
        </div>
      </form>
    </Modal>
  );
}
