"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  Loader2,
  Palette,
  Printer,
  RotateCcw,
} from "lucide-react";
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

type PosterThemeId = "emerald" | "bps_navy" | "noir";

interface PosterTheme {
  id: PosterThemeId;
  label: string;
  swatch: string;
  paperTop: string;
  paperBottom: string;
  glowColor: string;
  outerFrame: string;
  innerFrame: string;
  headerStart: string;
  headerEnd: string;
  headerBorder: string;
  accent: string;
  headlineColor: string;
  bodyInk: string;
  mutedInk: string;
  qrModule: string;
  qrEyeOuter: string;
  qrEyeInner: string;
  stepCardBg: string;
  stepBorder: string;
  stepBadgeBg: string;
  stepBadgeText: string;
  urlPillBg: string;
  hasBpsRibbonBar?: boolean;
}

const POSTER_THEMES: Record<PosterThemeId, PosterTheme> = {
  emerald: {
    id: "emerald",
    label: "Runway Emerald",
    swatch: "#1B3224",
    paperTop: "#F8F5EC",
    paperBottom: "#ECEFE2",
    glowColor: "rgba(197, 155, 73, 0.14)",
    outerFrame: "#B6924C",
    innerFrame: "rgba(182, 146, 76, 0.28)",
    headerStart: "#1B3224",
    headerEnd: "#2B4B37",
    headerBorder: "rgba(214, 180, 112, 0.45)",
    accent: "#C59B49",
    headlineColor: "#F6E2B3",
    bodyInk: "#1E2A20",
    mutedInk: "#526054",
    qrModule: "#16261B",
    qrEyeOuter: "#1B3224",
    qrEyeInner: "#2E593F",
    stepCardBg: "#FFFFFF",
    stepBorder: "#D9DDD0",
    stepBadgeBg: "#E6ECDF",
    stepBadgeText: "#23422E",
    urlPillBg: "#FFFFFF",
  },
  bps_navy: {
    id: "bps_navy",
    label: "Official BPS",
    swatch: "#0A2342",
    paperTop: "#F4F7FB",
    paperBottom: "#E8EFF7",
    glowColor: "rgba(0, 147, 221, 0.10)",
    outerFrame: "#9BB3CE",
    innerFrame: "rgba(10, 35, 66, 0.14)",
    headerStart: "#0A2342",
    headerEnd: "#143E73",
    headerBorder: "rgba(255, 255, 255, 0.24)",
    accent: "#0093DD",
    headlineColor: "#FFFFFF",
    bodyInk: "#0F233C",
    mutedInk: "#4B5E78",
    qrModule: "#0A2342",
    qrEyeOuter: "#0A2342",
    qrEyeInner: "#0077B6",
    stepCardBg: "#FFFFFF",
    stepBorder: "#D5E0EC",
    stepBadgeBg: "#E5F2FB",
    stepBadgeText: "#0A3966",
    urlPillBg: "#FFFFFF",
    hasBpsRibbonBar: true,
  },
  noir: {
    id: "noir",
    label: "Gala Noir",
    swatch: "#141615",
    paperTop: "#141615",
    paperBottom: "#1C201E",
    glowColor: "rgba(212, 175, 99, 0.12)",
    outerFrame: "rgba(212, 175, 99, 0.55)",
    innerFrame: "rgba(212, 175, 99, 0.22)",
    headerStart: "#1E2220",
    headerEnd: "#272C29",
    headerBorder: "rgba(212, 175, 99, 0.45)",
    accent: "#D4AF63",
    headlineColor: "#F3D999",
    bodyInk: "#F5F0E4",
    mutedInk: "#B5AFA0",
    qrModule: "#151816",
    qrEyeOuter: "#151816",
    qrEyeInner: "#8A6928",
    stepCardBg: "#1E2220",
    stepBorder: "rgba(212, 175, 99, 0.28)",
    stepBadgeBg: "rgba(212, 175, 99, 0.16)",
    stepBadgeText: "#E7C77F",
    urlPillBg: "#1E2220",
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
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

function resolveCanvasFonts(): { sans: string; serif: string } {
  const bodyFont =
    typeof window !== "undefined" ? getComputedStyle(document.body).fontFamily : "";
  const headingFont =
    typeof document !== "undefined"
      ? getComputedStyle(document.documentElement).getPropertyValue("--font-source-serif")
      : "";

  const sans = bodyFont || "Inter, system-ui, -apple-system, sans-serif";
  const serif = headingFont
    ? `${headingFont}, Georgia, "Times New Roman", serif`
    : 'Georgia, "Times New Roman", serif';
  return { sans, serif };
}

/**
 * Draws the official 3-ribbon BPS logo directly using vector Path2D paths
 * scaled from the 120x100 viewBox in public/images/logo-bps.svg.
 */
function drawBpsMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 120, height / 100);

  const ribbons: Array<{ path: string; fill: string }> = [
    {
      path: "M14 26 C40 10, 74 10, 104 28 L96 42 C72 28, 42 28, 20 42 Z",
      fill: "#0093DD",
    },
    {
      path: "M12 49 C38 33, 76 33, 108 51 L100 65 C74 50, 40 50, 18 65 Z",
      fill: "#8CC63F",
    },
    {
      path: "M16 72 C40 57, 74 57, 102 74 L94 87 C70 74, 42 74, 22 87 Z",
      fill: "#F7941D",
    },
  ];

  for (const ribbon of ribbons) {
    ctx.fillStyle = ribbon.fill;
    ctx.fill(new Path2D(ribbon.path));
  }

  ctx.restore();
}

function isFinderZone(row: number, col: number, size: number): boolean {
  const topLeft = row < 7 && col < 7;
  const topRight = row < 7 && col >= size - 7;
  const bottomLeft = row >= size - 7 && col < 7;
  return topLeft || topRight || bottomLeft;
}

function drawFinderPattern(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  cell: number,
  outerColor: string,
  innerColor: string
) {
  const outerSize = cell * 7;
  ctx.fillStyle = outerColor;
  drawRoundedRect(ctx, startX, startY, outerSize, outerSize, cell * 1.8);
  ctx.fill();

  const cutoutOffset = cell;
  const cutoutSize = cell * 5;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(
    ctx,
    startX + cutoutOffset,
    startY + cutoutOffset,
    cutoutSize,
    cutoutSize,
    cell * 1.25
  );
  ctx.fill();

  const innerOffset = cell * 2;
  const innerSize = cell * 3;
  ctx.fillStyle = innerColor;
  drawRoundedRect(
    ctx,
    startX + innerOffset,
    startY + innerOffset,
    innerSize,
    innerSize,
    cell * 0.85
  );
  ctx.fill();
}

/**
 * Renders an Error-Correction-H styled QR code with rounded cells, smooth
 * finder eyes, and a crisp white-cushioned BPS medallion at the center.
 */
function drawStyledQrCode(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  moduleColor: string,
  eyeOuterColor: string,
  eyeInnerColor: string
) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const cell = size / n;
  const center = n / 2;
  const clearHalf = Math.ceil(n * 0.105);

  ctx.save();
  ctx.fillStyle = moduleColor;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (isFinderZone(r, c, n)) continue;
      if (
        Math.abs(r + 0.5 - center) < clearHalf &&
        Math.abs(c + 0.5 - center) < clearHalf
      ) {
        continue;
      }
      if (!qr.modules.get(r, c)) continue;

      const inset = cell * 0.06;
      const cellSize = cell - inset * 2;
      drawRoundedRect(
        ctx,
        x + c * cell + inset,
        y + r * cell + inset,
        cellSize,
        cellSize,
        cell * 0.32
      );
      ctx.fill();
    }
  }

  // Three finder eyes
  drawFinderPattern(ctx, x, y, cell, eyeOuterColor, eyeInnerColor);
  drawFinderPattern(ctx, x + (n - 7) * cell, y, cell, eyeOuterColor, eyeInnerColor);
  drawFinderPattern(ctx, x, y + (n - 7) * cell, cell, eyeOuterColor, eyeInnerColor);

  // Center BPS medallion
  const medallionSize = size * 0.185;
  const medallionX = x + (size - medallionSize) / 2;
  const medallionY = y + (size - medallionSize) / 2;

  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(
    ctx,
    medallionX,
    medallionY,
    medallionSize,
    medallionSize,
    medallionSize * 0.28
  );
  ctx.fill();

  ctx.strokeStyle = "#E2E5DA";
  ctx.lineWidth = Math.max(2, size * 0.003);
  ctx.stroke();

  const logoW = medallionSize * 0.68;
  const logoH = logoW * (100 / 120);
  drawBpsMark(
    ctx,
    medallionX + (medallionSize - logoW) / 2,
    medallionY + (medallionSize - logoH) / 2,
    logoW,
    logoH
  );

  ctx.restore();
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  arm: number,
  lineWidth: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Top-left
  ctx.beginPath();
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y);
  ctx.lineTo(x + arm, y);
  ctx.stroke();

  // Top-right
  ctx.beginPath();
  ctx.moveTo(x + width - arm, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + arm);
  ctx.stroke();

  // Bottom-left
  ctx.beginPath();
  ctx.moveTo(x, y + height - arm);
  ctx.lineTo(x, y + height);
  ctx.lineTo(x + arm, y + height);
  ctx.stroke();

  // Bottom-right
  ctx.beginPath();
  ctx.moveTo(x + width - arm, y + height);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x + width, y + height - arm);
  ctx.stroke();

  ctx.restore();
}

function renderStandaloneQrDataUrl(targetUrl: string, theme: PosterTheme): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 1080, 1080);

  ctx.strokeStyle = "#E4E6DC";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 28, 28, 1024, 1024, 52);
  ctx.stroke();

  drawStyledQrCode(
    ctx,
    targetUrl,
    120,
    120,
    840,
    theme.qrModule,
    theme.qrEyeOuter,
    theme.qrEyeInner
  );

  return canvas.toDataURL("image/png");
}

async function generateA4PosterDataUrl(options: {
  targetUrl: string;
  eventName: string;
  badge: string;
  headline: string;
  instruction: string;
  theme: PosterTheme;
}): Promise<string> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 2262;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung");

  const { theme } = options;
  const fonts = resolveCanvasFonts();

  // 1. Paper gradient & ambient glow
  const paperGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  paperGrad.addColorStop(0, theme.paperTop);
  paperGrad.addColorStop(1, theme.paperBottom);
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const glow = ctx.createRadialGradient(800, 620, 80, 800, 620, 920);
  glow.addColorStop(0, theme.glowColor);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer editorial border & corner ornaments
  ctx.strokeStyle = theme.outerFrame;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 50, 50, 1500, 2162, 48);
  ctx.stroke();

  ctx.strokeStyle = theme.innerFrame;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 64, 64, 1472, 2134, 38);
  ctx.stroke();

  drawCornerBrackets(ctx, 36, 36, 1528, 2190, 44, 3.5, theme.accent);

  // 2. Hero Header Crest Panel
  const headerX = 92;
  const headerY = 92;
  const headerW = 1416;
  const headerH = 492;

  ctx.save();
  drawRoundedRect(ctx, headerX, headerY, headerW, headerH, 42);
  ctx.clip();

  const headerGrad = ctx.createLinearGradient(
    headerX,
    headerY,
    headerX + headerW,
    headerY + headerH
  );
  headerGrad.addColorStop(0, theme.headerStart);
  headerGrad.addColorStop(1, theme.headerEnd);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(headerX, headerY, headerW, headerH);

  // Subtle architectural curves inside header
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(headerX + headerW * 0.9, headerY + headerH * 0.15, 340, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(headerX + headerW * 0.1, headerY + headerH * 0.95, 280, 0, Math.PI * 2);
  ctx.stroke();

  if (theme.hasBpsRibbonBar) {
    const barY = headerY + headerH - 12;
    const segW = headerW / 3;
    ctx.fillStyle = "#0093DD";
    ctx.fillRect(headerX, barY, segW, 12);
    ctx.fillStyle = "#8CC63F";
    ctx.fillRect(headerX + segW, barY, segW, 12);
    ctx.fillStyle = "#F7941D";
    ctx.fillRect(headerX + segW * 2, barY, segW, 12);
  }
  ctx.restore();

  ctx.strokeStyle = theme.headerBorder;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, headerX, headerY, headerW, headerH, 42);
  ctx.stroke();

  // BPS Lockup Pill
  ctx.font = `700 22px ${fonts.sans}`;
  const badgeUpper = options.badge.toUpperCase();
  const badgeTextW = ctx.measureText(badgeUpper).width;
  const pillW = Math.min(1180, badgeTextW + 132);
  const pillH = 68;
  const pillX = (canvas.width - pillW) / 2;
  const pillY = 142;

  ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 34);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const logoTileSize = 48;
  const logoTileX = pillX + 12;
  const logoTileY = pillY + (pillH - logoTileSize) / 2;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, logoTileX, logoTileY, logoTileSize, logoTileSize, 14);
  ctx.fill();
  drawBpsMark(ctx, logoTileX + 7, logoTileY + 9, 34, 29);

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeUpper, logoTileX + logoTileSize + 20, pillY + pillH / 2 + 1);

  // Event Title
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFDF8";
  ctx.font = `600 62px ${fonts.serif}`;
  const eventLines = wrapTextLines(ctx, options.eventName, 1200).slice(0, 2);
  let titleY = eventLines.length > 1 ? 278 : 312;
  for (const line of eventLines) {
    ctx.fillText(line, canvas.width / 2, titleY);
    titleY += 72;
  }

  // Gold Diamond Divider
  const dividerY = 432;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 190, dividerY);
  ctx.lineTo(canvas.width / 2 - 26, dividerY);
  ctx.moveTo(canvas.width / 2 + 26, dividerY);
  ctx.lineTo(canvas.width / 2 + 190, dividerY);
  ctx.stroke();

  ctx.save();
  ctx.translate(canvas.width / 2, dividerY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();

  // Headline
  ctx.fillStyle = theme.headlineColor;
  ctx.font = `700 44px ${fonts.sans}`;
  ctx.fillText(options.headline, canvas.width / 2, 502);

  // 3. Elevated White QR Stage Card
  const stageX = 330;
  const stageY = 638;
  const stageW = 940;
  const stageH = 970;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.16)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 48);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#DCDFD2";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 48);
  ctx.stroke();

  ctx.strokeStyle = "#EEF0E6";
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, stageX + 22, stageY + 22, stageW - 44, stageH - 44, 32);
  ctx.stroke();

  // Viewfinder brackets around QR
  drawCornerBrackets(ctx, 392, 696, 816, 816, 46, 6, theme.accent);

  // Styled QR Code (720x720 centered inside stage card)
  drawStyledQrCode(
    ctx,
    options.targetUrl,
    440,
    744,
    720,
    theme.qrModule,
    theme.qrEyeOuter,
    theme.qrEyeInner
  );

  // Scan caption inside stage card
  ctx.fillStyle = "#627064";
  ctx.font = `700 20px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("ARAHKAN KAMERA HP ATAU PEMINDAI QR", canvas.width / 2, 1554);

  // 4. 3-Step Horizontal Scan Guide
  const isRegisterFlow = options.targetUrl.includes("/register");
  const steps = [
    {
      num: "01",
      title: "Buka Kamera HP",
      desc: "Gunakan kamera bawaan / Lens",
    },
    {
      num: "02",
      title: "Scan Kode QR",
      desc: "Arahkan ke bingkai kode di atas",
    },
    isRegisterFlow
      ? {
          num: "03",
          title: "Buat Akun Baru",
          desc: "Isi nama & pilih Satker BPS",
        }
      : {
          num: "03",
          title: "Beri Penilaian",
          desc: "Alokasikan poin ke peserta",
        },
  ];

  const stepY = 1666;
  const stepW = 444;
  const stepH = 196;
  const stepXs = [92, 578, 1064];

  steps.forEach((step, idx) => {
    const sx = stepXs[idx];
    ctx.fillStyle = theme.stepCardBg;
    drawRoundedRect(ctx, sx, stepY, stepW, stepH, 28);
    ctx.fill();

    ctx.strokeStyle = theme.stepBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Number pill
    ctx.fillStyle = theme.stepBadgeBg;
    drawRoundedRect(ctx, sx + 28, stepY + 28, 64, 42, 14);
    ctx.fill();

    ctx.fillStyle = theme.stepBadgeText;
    ctx.font = `700 22px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(step.num, sx + 60, stepY + 50);

    // Step Title & Subtitle
    ctx.textAlign = "left";
    ctx.fillStyle = theme.bodyInk;
    ctx.font = `700 28px ${fonts.sans}`;
    ctx.fillText(step.title, sx + 28, stepY + 110);

    ctx.fillStyle = theme.mutedInk;
    ctx.font = `500 22px ${fonts.sans}`;
    ctx.fillText(step.desc, sx + 28, stepY + 150);
  });

  // 5. Instruction & URL Capsule Footer
  ctx.textAlign = "center";
  ctx.fillStyle = theme.mutedInk;
  ctx.font = `500 27px ${fonts.sans}`;
  const instructionLines = wrapTextLines(ctx, options.instruction, 1260).slice(0, 2);
  let instrY = 1940;
  for (const line of instructionLines) {
    ctx.fillText(line, canvas.width / 2, instrY);
    instrY += 40;
  }

  const cleanHostPath = options.targetUrl.replace(/^https?:\/\//i, "");
  const fullUrlLabel = `Link langsung: ${cleanHostPath}`;
  const displayUrlLabel =
    fullUrlLabel.length > 68 ? `${fullUrlLabel.slice(0, 65)}...` : fullUrlLabel;

  ctx.font = `600 24px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const urlPillW = Math.min(1320, Math.max(580, ctx.measureText(displayUrlLabel).width + 88));
  const urlPillX = (canvas.width - urlPillW) / 2;
  const urlPillY = 2058;

  ctx.fillStyle = theme.urlPillBg;
  drawRoundedRect(ctx, urlPillX, urlPillY, urlPillW, 72, 36);
  ctx.fill();

  ctx.strokeStyle = theme.stepBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = theme.bodyInk;
  ctx.fillText(displayUrlLabel, canvas.width / 2, urlPillY + 37);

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
  const [themeId, setThemeId] = useState<PosterThemeId>("emerald");
  const [posterDataUrl, setPosterDataUrl] = useState<string>("");
  const [rendering, setRendering] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setTargetUrl(publicUrl);
    }
  }, [open, publicUrl]);

  const effectiveUrl = targetUrl.trim() || publicUrl;
  const activeTheme = POSTER_THEMES[themeId];

  useEffect(() => {
    if (!open || !effectiveUrl) {
      setPosterDataUrl("");
      return;
    }

    let cancelled = false;
    setRendering(true);

    const timer = window.setTimeout(() => {
      generateA4PosterDataUrl({
        targetUrl: effectiveUrl,
        eventName,
        badge: posterBadge,
        headline: posterHeadline,
        instruction: posterInstruction,
        theme: activeTheme,
      })
        .then((url) => {
          if (!cancelled) setPosterDataUrl(url);
        })
        .catch(() => {
          if (!cancelled) setPosterDataUrl("");
        })
        .finally(() => {
          if (!cancelled) setRendering(false);
        });
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    open,
    effectiveUrl,
    eventName,
    posterBadge,
    posterHeadline,
    posterInstruction,
    activeTheme,
  ]);

  async function copyLink() {
    if (!effectiveUrl) return;
    await navigator.clipboard.writeText(effectiveUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadPosterPng() {
    if (!posterDataUrl) return;
    const a = document.createElement("a");
    a.href = posterDataUrl;
    a.download = `${downloadFileName}-poster-${themeId}.png`;
    a.click();
  }

  function downloadPlainQr() {
    if (!effectiveUrl) return;
    try {
      const qrPng = renderStandaloneQrDataUrl(effectiveUrl, activeTheme);
      if (!qrPng) return;
      const a = document.createElement("a");
      a.href = qrPng;
      a.download = `${downloadFileName}-qr.png`;
      a.click();
    } catch {
      // Ignore invalid/incomplete URL while typing
    }
  }

  function handlePrintPoster() {
    if (!posterDataUrl) return;
    const printWin = window.open("", "_blank", "width=840,height=1060");
    if (!printWin) return;
    const safeTitle = title.replace(/[<>&"]/g, "");
    printWin.document.open();
    printWin.document.write(
      `<!doctype html><html><head><title>${safeTitle}</title><style>@page{size:A4 portrait;margin:0;}body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:${activeTheme.paperTop};}img{width:100%;max-height:100vh;object-fit:contain;}</style></head><body><img src="${posterDataUrl}" alt="${safeTitle}" /></body></html>`
    );
    printWin.document.close();
    printWin.addEventListener("load", () => {
      printWin.focus();
      printWin.print();
    });
  }

  const resolvedSubtitle =
    subtitle ??
    `Poster A4 siap cetak beresolusi tinggi dengan logo BPS untuk ${eventName}.`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={resolvedSubtitle}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Theme Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            Tema Poster
          </span>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Pilih tema poster">
            {Object.values(POSTER_THEMES).map((theme) => {
              const selected = theme.id === themeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setThemeId(theme.id)}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    selected
                      ? "border-action bg-sage text-ink"
                      : "border-hairline bg-surface text-muted hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <span
                    className="size-2.5 rounded-full ring-1 ring-black/15"
                    style={{ backgroundColor: theme.swatch }}
                    aria-hidden="true"
                  />
                  {theme.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live WYSIWYG A4 Poster Preview */}
        <div className="relative flex min-h-[22rem] items-center justify-center rounded-2xl border border-hairline bg-subtle/65 p-4">
          {posterDataUrl ? (
            <img
              src={posterDataUrl}
              alt={title}
              className="mx-auto max-h-[50vh] w-auto rounded-lg shadow-xl ring-1 ring-black/10"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-xs text-muted">
              <Loader2 className="h-5 w-5 animate-spin text-action" />
              <span>Menyiapkan poster A4 resolusi tinggi...</span>
            </div>
          )}

          {rendering && posterDataUrl && (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface/90 px-2.5 py-1 text-[11px] font-medium text-muted shadow-xs">
              <Loader2 className="h-3 w-3 animate-spin" />
              Memperbarui...
            </span>
          )}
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
            <Button
              variant="secondary"
              size="sm"
              onClick={copyLink}
              disabled={!effectiveUrl}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Tersalin" : "Salin URL"}
            </Button>
          </div>
        </div>

        {/* Download & Print Actions */}
        <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
          <Button
            onClick={downloadPosterPng}
            disabled={!posterDataUrl}
            className="sm:col-span-2"
          >
            <Download className="h-4 w-4" />
            Unduh Poster HD Siap Cetak (PNG)
          </Button>
          <Button
            variant="secondary"
            onClick={handlePrintPoster}
            disabled={!posterDataUrl}
          >
            <Printer className="h-4 w-4" />
            Cetak Poster (A4)
          </Button>
          <Button
            variant="secondary"
            onClick={downloadPlainQr}
            disabled={!posterDataUrl}
          >
            <Download className="h-4 w-4" />
            Unduh QR Saja (PNG)
          </Button>
        </div>
      </div>
    </Modal>
  );
}
