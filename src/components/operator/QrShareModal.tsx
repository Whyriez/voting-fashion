"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Printer } from "lucide-react";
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

const themes = {
  "Hijau sage": { ink: "#254432", paper: "#F0F3E8", line: "#CFD9C7" },
  "Biru BPS": { ink: "#164763", paper: "#EDF5F9", line: "#CADDE8" },
  Monokrom: { ink: "#232916", paper: "#F3F3EF", line: "#D6D6CC" },
};
type Theme = keyof typeof themes;

function imageFromUrl(src: string) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

function parseUrl(value: string) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function splitLines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (line && ctx.measureText(line + char).width > width) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function createPoster(options: {
  target: string; name: string; badge: string; headline: string; instruction: string; theme: Theme; registration: boolean;
}) {
  const { ink, paper, line } = themes[options.theme];
  const qr = await QRCode.toDataURL(options.target, {
    width: 1200, margin: 4, errorCorrectionLevel: "M", color: { dark: "#10231A", light: "#FFFFFF" },
  });
  const [logo, qrImage] = await Promise.all([
    imageFromUrl("/images/bps-logo.png"), imageFromUrl(qr), document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 2480;
  canvas.height = 3508;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia.");

  ctx.scale(2, 2);
  const center = 620;
  const sans = getComputedStyle(document.body).fontFamily || "Arial";
  const serif = getComputedStyle(document.documentElement).getPropertyValue("--font-source-serif").trim() || "Georgia";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 1240, 1754);
  ctx.fillStyle = paper;
  ctx.fillRect(60, 60, 1120, 1634);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(71, 71, 1098, 1612);

  const stripe = 11;
  ["#0099D4", "#63B547", "#EA8A21"].forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(504 + index * 78, 60, 78, stripe);
  });
  ctx.drawImage(logo, center - 55, 108, 110, 110 * logo.height / logo.width);
  ctx.fillStyle = ink;
  ctx.font = `650 24px ${sans}`;
  ctx.fillText("BADAN PUSAT STATISTIK", center, 223);

  ctx.font = `600 24px ${sans}`;
  ctx.fillText(options.badge, center, 296);
  let titleSize = 86;
  let titleLines: string[];
  do {
    ctx.font = `600 ${titleSize}px ${serif}`;
    titleLines = splitLines(ctx, options.name, 980);
    if (titleLines.length <= 2 || titleSize <= 44) break;
    titleSize -= 4;
  } while (true);
  titleLines.forEach((text, index) => ctx.fillText(text, center, 389 + (index - (titleLines.length - 1) / 2) * titleSize));

  ctx.font = `650 38px ${sans}`;
  ctx.fillText(options.headline, center, 527, 960);

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(304, 584, 632, 632, 34);
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.stroke();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrImage, 326, 606, 588, 588);
  ctx.imageSmoothingEnabled = true;

  ctx.fillStyle = ink;
  ctx.font = `500 26px ${sans}`;
  splitLines(ctx, options.instruction, 956).forEach((text, index) => ctx.fillText(text, center, 1258 + index * 33));
  const steps = options.registration ? ["Pindai QR", "Isi data akun", "Simpan akun"] : ["Pindai QR", "Masuk ke akun", "Pilih hingga 3 peserta"];
  steps.forEach((text, index) => {
    const x = 116 + index * 340;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(x, 1360, 328, 97, 14);
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = `650 22px ${sans}`;
    ctx.fillText(`${index + 1}. ${text}`, x + 164, 1409, 302);
  });

  ctx.font = `600 20px ${sans}`;
  ctx.fillText("BUKA TAUTAN SECARA LANGSUNG", center, 1535);
  ctx.font = `500 23px ${sans}`;
  const urlLines = splitLines(ctx, options.target, 950);
  urlLines.slice(0, 3).forEach((text, index) => ctx.fillText(
    index === 2 && urlLines.length > 3 ? `${text}…` : text, center, 1582 + index * 30, 950,
  ));

  return { poster: canvas.toDataURL("image/png"), qr };
}

export function QrShareModal({
  open, onClose, publicUrl, eventName,
  title = "Poster QR Voting",
  subtitle = "Siap dicetak dalam ukuran A4.",
  posterBadge = "PENILAIAN PENONTON",
  posterHeadline = "Pindai untuk Memilih",
  posterInstruction = "Arahkan kamera ponsel ke kode QR.",
  downloadFileName = "qr-voting",
}: QrShareModalProps) {
  const [url, setUrl] = useState(publicUrl);
  const [theme, setTheme] = useState<Theme>("Hijau sage");
  const [images, setImages] = useState<{ poster: string; qr: string } | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const target = parseUrl(url.trim());
  const href = target?.href ?? "";
  const localUrl = ["localhost", "127.0.0.1", "[::1]"].includes(target?.hostname ?? "");

  useEffect(() => {
    if (open) setUrl(publicUrl);
  }, [open, publicUrl]);

  useEffect(() => {
    setImages(null);
    setError("");
    if (!open || !href) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void createPoster({
        target: href, name: eventName, badge: posterBadge, headline: posterHeadline,
        instruction: posterInstruction, theme, registration: downloadFileName === "qr-registrasi-akun",
      }).then((output) => { if (active) setImages(output); })
        .catch(() => { if (active) setError("Poster gagal dibuat. Periksa panjang dan format tautan."); });
    }, 120);
    return () => { active = false; window.clearTimeout(timer); };
  }, [open, href, theme, eventName, posterBadge, posterHeadline, posterInstruction, downloadFileName]);

  function download(src: string, filename: string) {
    const link = document.createElement("a");
    link.href = src;
    link.download = filename;
    link.click();
  }

  async function printPoster() {
    if (!images) return;
    const print = window.open("", "_blank", "width=840,height=1050");
    if (!print) {
      setError("Browser memblokir jendela cetak. Anda bisa mengunduh poster A4.");
      return;
    }
    print.document.title = eventName;
    const style = print.document.createElement("style");
    style.textContent = "@page{size:A4 portrait;margin:0}body{margin:0}img{display:block;width:210mm;height:297mm;object-fit:contain}";
    print.document.head.append(style);
    const image = print.document.createElement("img");
    image.alt = title;
    image.src = images.poster;
    print.document.body.append(image);
    try {
      await image.decode();
      print.focus();
      print.print();
    } catch {
      setError("Poster belum siap dicetak. Unduh poster A4 lalu buka dari perangkat Anda.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} maxWidthClass="max-w-4xl">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-h-44 items-center justify-center rounded-xl border border-hairline bg-canvas p-3">
          {images ? <img src={images.poster} alt="Pratinjau poster QR A4" className="max-h-[55vh] w-auto max-w-full rounded-md shadow-sm" />
            : <p className="text-center text-sm text-muted">{href ? (error || "Menyiapkan poster…") : "Masukkan tautan untuk melihat poster."}</p>}
        </div>
        <div className="min-w-0 space-y-4">
          <label className="block space-y-1.5 text-sm font-semibold">
            <span>Tautan tujuan QR</span>
            <input type="url" value={url} onChange={(event) => setUrl(event.target.value)}
              aria-invalid={Boolean(url && !href)}
              className="h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-base font-normal" />
          </label>
          {url && !href && <p role="alert" className="text-xs text-danger">Masukkan URL lengkap dengan https:// atau http://.</p>}
          {localUrl && <p className="text-xs text-gold">Gunakan alamat acara yang bisa dibuka dari ponsel peserta sebelum mencetak.</p>}
          <label className="block space-y-1.5 text-sm font-semibold">
            <span>Warna poster</span>
            <select value={theme} onChange={(event) => setTheme(event.target.value as Theme)}
              className="h-11 w-full rounded-xl border border-hairline bg-surface px-3 font-normal">
              {Object.keys(themes).map((key) => <option key={key}>{key}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-xs text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => images && download(images.poster, `${downloadFileName}-a4.png`)} disabled={!images}>
              <Download className="size-4" /> Unduh poster A4
            </Button>
            <Button variant="secondary" onClick={printPoster} disabled={!images}>
              <Printer className="size-4" /> Cetak A4
            </Button>
            <Button variant="secondary" disabled={!images} onClick={() => images && download(images.qr, `${downloadFileName}.png`)}>
              <Download className="size-4" /> Unduh QR
            </Button>
            <Button variant="ghost" disabled={!href} onClick={async () => {
              try {
                await navigator.clipboard.writeText(href);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              } catch {
                setError("Tautan bisa disalin dari kolom URL.");
              }
            }}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Tersalin" : "Salin tautan"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
