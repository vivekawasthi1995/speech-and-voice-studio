/**
 * Generates high-resolution 1080×1350 social-ready PNG Voice Cards using HTML5 Canvas.
 * 100% client-side, zero backend cost, optimized for Instagram Stories/Posts, WhatsApp Status & X.
 */

export interface VoiceCardMetric {
  label: string;
  value: string;
}

export interface VoiceCardOptions {
  badge: string;
  headline: string;
  subheadline: string;
  accent: "saffron" | "teal" | "lotus";
  metrics: VoiceCardMetric[];
  /** Normalized 0..1 bar heights for visual waveform / contour strip */
  bars?: number[];
  footerNote?: string;
}

const ACCENTS = {
  saffron: { primary: "#ffb547", secondary: "#f97316", glow: "rgba(255, 181, 71, 0.28)" },
  teal: { primary: "#2dd4bf", secondary: "#0ea5e9", glow: "rgba(45, 212, 191, 0.28)" },
  lotus: { primary: "#f472b6", secondary: "#a855f7", glow: "rgba(244, 114, 182, 0.28)" },
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderVoiceCardDataUrl(opts: VoiceCardOptions): string {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const theme = ACCENTS[opts.accent];

  // Background deep obsidian gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0b0a12");
  bg.addColorStop(0.55, "#141122");
  bg.addColorStop(1, "#0d0b17");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top-right radial glow
  const glow1 = ctx.createRadialGradient(W * 0.82, H * 0.16, 20, W * 0.82, H * 0.16, 480);
  glow1.addColorStop(0, theme.glow);
  glow1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  // Bottom-left subtle teal/saffron glow
  const glow2 = ctx.createRadialGradient(W * 0.18, H * 0.84, 20, W * 0.18, H * 0.84, 420);
  glow2.addColorStop(0, "rgba(45, 212, 191, 0.14)");
  glow2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  roundRect(ctx, 56, 56, W - 112, H - 112, 48);
  ctx.fillStyle = "rgba(26, 23, 39, 0.72)";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.stroke();

  // Brand header
  ctx.fillStyle = "#b4afc8";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SPEECH & VOICE STUDIO", 112, 140);

  // Tool pill badge
  const pillW = Math.min(540, Math.max(260, opts.badge.length * 16 + 56));
  roundRect(ctx, 112, 178, pillW, 56, 28);
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.primary;
  ctx.stroke();

  ctx.fillStyle = theme.primary;
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.badge.toUpperCase(), 142, 214);

  // Hero score / headline
  ctx.fillStyle = "#f7f5fb";
  ctx.font = "800 124px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.headline, 112, 404, W - 224);

  // Subheadline / archetype
  ctx.fillStyle = theme.primary;
  ctx.font = "700 42px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.subheadline, 112, 474, W - 224);

  // Waveform / pitch contour visualizer box
  roundRect(ctx, 112, 536, W - 224, 210, 28);
  ctx.fillStyle = "rgba(11, 10, 18, 0.75)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.stroke();

  const bars = opts.bars?.length
    ? opts.bars.slice(0, 36)
    : Array.from({ length: 32 }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.42 + 0.6)));
  const barAreaW = W - 288;
  const step = barAreaW / bars.length;
  const barW = Math.max(8, step * 0.58);
  const barGrad = ctx.createLinearGradient(144, 560, W - 144, 720);
  barGrad.addColorStop(0, "#2dd4bf");
  barGrad.addColorStop(0.5, theme.primary);
  barGrad.addColorStop(1, theme.secondary);
  ctx.fillStyle = barGrad;

  bars.forEach((v, i) => {
    const norm = Math.max(0.1, Math.min(1, v));
    const h = norm * 140;
    const x = 144 + i * step;
    const y = 641 - h / 2;
    roundRect(ctx, x, y, barW, h, barW / 2);
    ctx.fill();
  });

  // Metrics grid (up to 4 cards in 2x2)
  const metrics = opts.metrics.slice(0, 4);
  const gap = 24;
  const cols = metrics.length <= 2 ? metrics.length : 2;
  const tileW = (W - 224 - gap * (cols - 1)) / cols;
  const tileH = 146;

  metrics.forEach((m, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = 112 + col * (tileW + gap);
    const y = 786 + row * (tileH + gap);
    roundRect(ctx, x, y, tileW, tileH, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.stroke();

    ctx.fillStyle = "#9892b0";
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(m.label.toUpperCase(), x + 28, y + 52, tileW - 56);

    ctx.fillStyle = "#f7f5fb";
    ctx.font = "800 44px system-ui, -apple-system, sans-serif";
    ctx.fillText(m.value, x + 28, y + 112, tileW - 56);
  });

  // Footer CTA bar
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(112, H - 170);
  ctx.lineTo(W - 112, H - 170);
  ctx.stroke();

  ctx.fillStyle = "#b4afc8";
  ctx.font = "500 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(opts.footerNote ?? "Test your voice free · 100% private in browser", 112, H - 122);

  ctx.fillStyle = theme.primary;
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("speechvoicestudio.com/tools", W - 112, H - 122);

  return canvas.toDataURL("image/png");
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function shareOrDownloadPng(dataUrl: string, filename: string, title: string, text: string): Promise<"shared" | "downloaded"> {
  try {
    const blob = await dataUrlToBlob(dataUrl);
    const file = new File([blob], filename, { type: "image/png" });
    if (typeof navigator !== "undefined" && navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ title, text, files: [file] });
      return "shared";
    }
  } catch {
    // Fall back to direct download if share cancelled or unsupported
  }
  downloadDataUrl(dataUrl, filename);
  return "downloaded";
}
