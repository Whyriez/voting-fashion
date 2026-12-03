"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Copy, Check } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface QrShareModalProps {
  open: boolean;
  onClose: () => void;
  publicUrl: string;
  eventName: string;
}

export function QrShareModal({
  open,
  onClose,
  publicUrl,
  eventName,
}: QrShareModalProps) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !publicUrl) return;
    let active = true;
    QRCode.toDataURL(publicUrl, {
      width: 640,
      margin: 2,
      color: {
        dark: "#161614",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, publicUrl]);

  async function copyLink() {
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadPng() {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = "qr-voting-fashion-show.png";
    a.click();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="QR Code Voting Penonton"
      subtitle={`Tampilkan di layar proyektor atau cetak untuk ${eventName}.`}
      maxWidthClass="max-w-sm"
    >
      <div className="flex flex-col items-center space-y-4 text-center">
        <div className="flex h-64 w-64 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-white p-3">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="QR Code Halaman Voting"
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xs text-[var(--text-secondary)]">
              Membuat QR Code...
            </span>
          )}
        </div>

        <p className="w-full truncate rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
          {publicUrl}
        </p>

        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="secondary" onClick={copyLink}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Tersalin" : "Salin URL"}
          </Button>
          <Button onClick={downloadPng} disabled={!dataUrl}>
            <Download className="h-4 w-4" />
            Unduh PNG
          </Button>
        </div>
      </div>
    </Modal>
  );
}
