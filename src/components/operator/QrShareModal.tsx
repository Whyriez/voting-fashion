"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Printer, RotateCcw } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface QrShareModalProps {
  open: boolean;
  onClose: () => void;
  publicUrl: string;
  eventName: string;
  title?: string;
  subtitle?: string;
  posterBadge?: string;
  posterHeadline?: string;
  posterInstruction?: string;
  downloadFileName?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

async function generatePosterDataUrl(options: {
  qrDataUrl: string;
  eventName: string;
  badge: string;
  headline: string;
  instruction: string;
  targetUrl: string;
}): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1600;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung");

  // Warm editorial linen background
  ctx.fillStyle = "#f6f5ed";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer and inner decorative borders
  ctx.strokeStyle = "#c6cdbd";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 44, 44, canvas.width - 88, canvas.height - 88, 36);
  ctx.stroke();

  ctx.strokeStyle = "#dcded0";
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 64, 64, canvas.width - 128, canvas.height - 128, 26);
  ctx.stroke();

  // Top badge pill
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  const badgeText = options.badge.toUpperCase();
  const badgeWidth = Math.min(820, ctx.measureText(badgeText).width + 76);
  const badgeX = (canvas.width - badgeWidth) / 2;
  const badgeY = 126;
  ctx.fillStyle = "#e6eadb";
  drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, 58, 29);
  ctx.fill();
  ctx.strokeStyle = "#c6cdbd";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#36543e";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, canvas.width / 2, badgeY + 30);

  // Event name
  ctx.fillStyle = "#253126";
  ctx.font = "700 54px Georgia, 'Times New Roman', serif";
  const eventLines = wrapTextLines(ctx, options.eventName, 940).slice(0, 2);
  let cursorY = 258;
  for (const line of eventLines) {
    ctx.fillText(line, canvas.width / 2, cursorY);
    cursorY += 68;
  }

  // Headline
  ctx.fillStyle = "#36543e";
  ctx.font = "700 42px system-ui, -apple-system, sans-serif";
  ctx.fillText(options.headline, canvas.width / 2, cursorY + 26);

  // White QR Container Card
  const qrBoxSize = 760;
  const qrBoxX = (canvas.width - qrBoxSize) / 2;
  const qrBoxY = cursorY + 96;
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 36);
  ctx.fill();
  ctx.strokeStyle = "#dcded0";
  ctx.lineWidth = 3;
  ctx.stroke();

  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar QR"));
    img.src = options.qrDataUrl;
  });

  const qrPadding = 44;
  ctx.drawImage(
    qrImg,
    qrBoxX + qrPadding,
    qrBoxY + qrPadding,
    qrBoxSize - qrPadding * 2,
    qrBoxSize - qrPadding * 2
  );

  // Instruction lines
  ctx.fillStyle = "#525e51";
  ctx.font = "500 30px system-ui, -apple-system, sans-serif";
  const instructionLines = wrapTextLines(ctx, options.instruction, 940).slice(0, 2);
  let instrY = qrBoxY + qrBoxSize + 68;
  for (const line of instructionLines) {
    ctx.fillText(line, canvas.width / 2, instrY);
    instrY += 44;
  }

  // URL pill at bottom
  ctx.font = "600 24px ui-monospace, SFMono-Regular, Menlo, monospace";
  const displayUrl =
    options.targetUrl.length > 58
      ? `${options.targetUrl.slice(0, 55)}...`
      : options.targetUrl;
  const pillWidth = Math.min(980, Math.max(460, ctx.measureText(displayUrl).width + 72));
  const pillX = (canvas.width - pillWidth) / 2;
  const pillY = canvas.height - 178;
  ctx.fillStyle = "#fffdf6";
  drawRoundedRect(ctx, pillX, pillY, pillWidth, 62, 31);
  ctx.fill();
  ctx.strokeStyle = "#dcded0";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#253126";
  ctx.fillText(displayUrl, canvas.width / 2, pillY + 32);

  return canvas.toDataURL("image/png");
}

export function QrShareModal({
  open,
  onClose,
  publicUrl,
  eventName,
  title = "QR Code Voting Penonton",
  subtitle,
  posterBadge = "VOTING PENONTON",
  posterHeadline = "Scan untuk Voting",
  posterInstruction = "Arahkan kamera HP untuk membuka halaman penilaian.",
  downloadFileName = "qr-voting",
}: QrShareModalProps) {
  const [targetUrl, setTargetUrl] = useState(publicUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [generatingPoster, setGeneratingPoster] = useState(false);

  useEffect(() => {
    if (open) {
      setTargetUrl(publicUrl);
    }
  }, [open, publicUrl]);

  const effectiveUrl = targetUrl.trim() || publicUrl;

  useEffect(() => {
    if (!open || !effectiveUrl) {
      setQrDataUrl("");
      return;
    }

    let active = true;
    QRCode.toDataURL(effectiveUrl, {
      width: 800,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#1f2b21",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, effectiveUrl]);

  async function copyLink() {
    if (!effectiveUrl) return;
    await navigator.clipboard.writeText(effectiveUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadPlainQr() {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `${downloadFileName}-qr.png`;
    a.click();
  }

  async function downloadPosterPng() {
    if (!qrDataUrl) return;
    setGeneratingPoster(true);
    try {
      const posterUrl = await generatePosterDataUrl({
        qrDataUrl,
        eventName,
        badge: posterBadge,
        headline: posterHeadline,
        instruction: posterInstruction,
        targetUrl: effectiveUrl,
      });
      const a = document.createElement("a");
      a.href = posterUrl;
      a.download = `${downloadFileName}-poster.png`;
      a.click();
    } finally {
      setGeneratingPoster(false);
    }
  }

  async function handlePrintPoster() {
    if (!qrDataUrl) return;
    setGeneratingPoster(true);
    try {
      const posterUrl = await generatePosterDataUrl({
        qrDataUrl,
        eventName,
        badge: posterBadge,
        headline: posterHeadline,
        instruction: posterInstruction,
        targetUrl: effectiveUrl,
      });

      const printWin = window.open("", "_blank", "width=840,height=1020");
      if (!printWin) return;
      const safeTitle = title.replace(/[<>&"]/g, "");
      printWin.document.open();
      printWin.document.write(
        `<!doctype html><html><head><title>${safeTitle}</title><style>@page{margin:8mm;}body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f6f5ed;}img{max-width:100%;max-height:96vh;object-fit:contain;}</style></head><body><img id="poster" src="${posterUrl}" alt="${safeTitle}" /></body></html>`
      );
      printWin.document.close();
      printWin.addEventListener("load", () => {
        printWin.focus();
        printWin.print();
      });
    } finally {
      setGeneratingPoster(false);
    }
  }

  const resolvedSubtitle =
    subtitle ?? `Tampilkan di layar proyektor atau cetak poster langsung untuk ${eventName}.`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={resolvedSubtitle}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* Live Poster Preview */}
        <div className="rounded-2xl border border-[#c6cdbd] bg-[radial-gradient(ellipse_at_50%_18%,#fffaf0,#e6eadb_92%)] p-5 text-center">
          <div className="rounded-xl border border-hairline bg-canvas/70 px-4 py-5">
            <span className="inline-flex rounded-full border border-hairline bg-sage px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-action">
              {posterBadge}
            </span>
            <p className="font-editorial mt-2.5 text-lg font-semibold leading-tight text-ink">
              {eventName}
            </p>
            <p className="mt-0.5 text-sm font-bold text-action">{posterHeadline}</p>

            <div className="mx-auto mt-3.5 flex h-52 w-52 items-center justify-center rounded-2xl border border-hairline bg-white p-2.5 shadow-xs">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={title}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-muted">Membuat QR Code...</span>
              )}
            </div>

            <p className="mx-auto mt-3 max-w-[34ch] text-xs leading-relaxed text-muted">
              {posterInstruction}
            </p>
            <p className="mx-auto mt-2.5 max-w-full truncate rounded-full border border-hairline bg-surface px-3 py-1 font-mono text-[11px] font-medium text-ink">
              {effectiveUrl}
            </p>
          </div>
        </div>

        {/* Editable Target URL */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="qr-target-url"
              className="text-xs font-semibold uppercase tracking-wider text-muted"
            >
              URL Tujuan QR Code (Bisa disesuaikan jika perlu domain custom)
            </label>
            {targetUrl !== publicUrl && (
              <button
                type="button"
                onClick={() => setTargetUrl(publicUrl)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-action hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="qr-target-url"
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://domain-anda.com/register"
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-hairline bg-surface px-3 py-2 font-mono text-xs text-ink focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
            />
            <Button variant="secondary" size="sm" onClick={copyLink} disabled={!effectiveUrl}>
              {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Tersalin" : "Salin URL"}
            </Button>
          </div>
        </div>

        {/* Download & Print Actions */}
        <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
          <Button
            onClick={downloadPosterPng}
            disabled={!qrDataUrl || generatingPoster}
            loading={generatingPoster}
            className="sm:col-span-2"
          >
            <Download className="h-4 w-4" />
            Unduh Poster Siap Cetak (PNG)
          </Button>
          <Button variant="secondary" onClick={downloadPlainQr} disabled={!qrDataUrl}>
            <Download className="h-4 w-4" />
            Unduh QR Polos
          </Button>
          <Button
            variant="secondary"
            onClick={handlePrintPoster}
            disabled={!qrDataUrl || generatingPoster}
          >
            <Printer className="h-4 w-4" />
            Cetak Poster
          </Button>
        </div>
      </div>
    </Modal>
  );
}
