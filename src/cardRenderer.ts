import type { CardTheme, LayoutId } from './themes';

export const CARD_W = 1080;
export const CARD_H = 1350;

const KOREAN = '"Gowun Batang", "Apple SD Gothic Neo", "Noto Serif KR", serif';
const LATIN = '"Cormorant Garamond", "Times New Roman", serif';

const MESSAGE_MAX_W = 780;
const NAME_MAX_W = 860;

export interface RenderInput {
  theme: CardTheme;
  background: HTMLImageElement | null;
  photo: HTMLImageElement | null;
  name: string;
  from: string;
  message: string;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

/* ------------------------------------------------------------------ */
/* 색 유틸                                                             */
/* ------------------------------------------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/* ------------------------------------------------------------------ */
/* 도형 유틸                                                           */
/* ------------------------------------------------------------------ */

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/* ------------------------------------------------------------------ */
/* 사진 프레임 (원본 비율에 맞춰 크기가 변하는 바운딩 박스)             */
/* ------------------------------------------------------------------ */

export interface FrameBox {
  maxW: number;
  maxH: number;
}

/**
 * 클래식 레이아웃 액자가 들어갈 수 있는 최대 크기.
 * 위: 상단 캡션(MERRY CHRISTMAS · 2026, y≈196) 아래 / 아래: 이름(기준선 866) 위.
 */
export const CLASSIC_FRAME_BOX: FrameBox = { maxW: 660, maxH: 490 };
/** 클래식 액자 중심 y (카드 상단 캡션과 이름 사이의 중앙) */
export const CLASSIC_FRAME_CY = 515;

/** 폴라로이드 사진 창 최대 크기 (가로형은 종이가 조금 더 넓어진다) */
export const POLAROID_FRAME_BOX: FrameBox = { maxW: 600, maxH: 500 };
/** 폴라로이드 종이 여백 */
export const POLAROID_PAD = 34;
/** 폴라로이드 아래쪽 캡션 영역 높이 */
export const POLAROID_CAP_H = 92;
/** 폴라로이드 종이 카드가 놓이는 세로 구간 (위: 상단 캡션 아래, 아래: 이름 위) */
export const POLAROID_TOP = 196;
export const POLAROID_BOTTOM = 848;

export interface PhotoFrame {
  w: number;
  h: number;
}

/**
 * 사진 원본 비율을 그대로 유지한 채 바운딩 박스 안에 꼭 맞는 사진 창 크기를 구한다.
 * 한쪽 변이 박스에 닿으면 나머지 변은 비율에 따라 줄어들므로, 아주 긴 파노라마나
 * 세로 스크린샷도 잘리거나 카드 레이아웃을 밀어내지 않는다.
 */
export function fitPhotoFrame(imgW: number, imgH: number, box: FrameBox): PhotoFrame {
  const safeW = imgW > 0 ? imgW : 1;
  const safeH = imgH > 0 ? imgH : 1;
  const ratio = safeW / safeH;
  let w = Math.min(box.maxW, box.maxH * ratio);
  let h = w / ratio;
  // 부동소수 오차로 박스를 넘지 않도록 한 번 더 맞춘다
  if (h > box.maxH) {
    h = box.maxH;
    w = h * ratio;
  }
  return { w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100 };
}

/** 레이아웃별 사진 창 크기 (사진이 없으면 정방형) */
export function photoFrameSize(
  layout: LayoutId,
  img: { width: number; height: number },
): PhotoFrame {
  return fitPhotoFrame(
    img.width,
    img.height,
    layout === 'polaroid' ? POLAROID_FRAME_BOX : CLASSIC_FRAME_BOX,
  );
}

export interface PhotoGeometry {
  dw: number;
  dh: number;
  maxX: number;
  maxY: number;
}

/**
 * 사진 확대/이동 시 실제로 움직일 수 있는 범위 (px).
 * 사진 창은 원본 비율과 같게 만들어지므로 zoom = 1 이면 사진이 창에 꼭 맞아
 * maxX·maxY 가 0 이 되고, 확대했을 때만 끌어서 위치를 옮길 수 있다.
 */
export function photoGeometry(
  img: { width: number; height: number },
  zoom: number,
  frameW: number,
  frameH: number,
): PhotoGeometry {
  const scale = Math.max(frameW / img.width, frameH / img.height) * zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;
  return {
    dw,
    dh,
    maxX: Math.max(0, (dw - frameW) / 2),
    maxY: Math.max(0, (dh - frameH) / 2),
  };
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource & { width: number; height: number },
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/* ------------------------------------------------------------------ */
/* 텍스트 유틸                                                         */
/* ------------------------------------------------------------------ */

function measureTracked(ctx: CanvasRenderingContext2D, text: string, tracking: number): number {
  const chars = Array.from(text);
  const widths = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0);
  return widths + tracking * Math.max(0, chars.length - 1);
}

function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  tracking: number,
): void {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  let x = cx - total / 2;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + tracking;
  });
  ctx.textAlign = prevAlign;
}

function tokenize(text: string): string[] {
  const tokens: string[] = [];
  const re = /[A-Za-z0-9À-ÖØ-öø-ÿ'’.,!?%&@#$+\-–—/:;()~]+| +|[\s\S]/gu;
  const matches = text.match(re);
  if (!matches) return tokens;
  for (const m of matches) tokens.push(m);
  return tokens;
}

/** 한 문단을 폭에 맞춰 줄바꿈 (한글은 글자 단위, 영문은 단어 단위) */
function wrapParagraph(ctx: CanvasRenderingContext2D, paragraph: string, maxWidth: number): string[] {
  const tokens = tokenize(paragraph);
  const lines: string[] = [];
  let line = '';

  for (const token of tokens) {
    if (line === '' && token === ' ') continue;
    const candidate = line + token;
    if (ctx.measureText(candidate).width <= maxWidth || line === '') {
      if (line === '' && ctx.measureText(token).width > maxWidth) {
        // 한 글자도 폭보다 긴 경우 글자 단위로 강제 분할
        let buf = '';
        for (const ch of Array.from(token)) {
          if (buf !== '' && ctx.measureText(buf + ch).width > maxWidth) {
            lines.push(buf);
            buf = ch;
          } else {
            buf += ch;
          }
        }
        line = buf;
      } else {
        line = candidate;
      }
    } else {
      lines.push(line.replace(/\s+$/, ''));
      line = token === ' ' ? '' : token;
    }
  }
  if (line.trim() !== '') lines.push(line.replace(/\s+$/, ''));
  return lines;
}

interface MessageLayout {
  lines: string[];
  fontSize: number;
  lineHeight: number;
}

function layoutMessage(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxLines: number,
  sizes: number[],
): MessageLayout {
  const paragraphs = text
    .split('\n')
    .map((p) => p.trim())
    .filter((p, i, arr) => p !== '' || (i > 0 && i < arr.length - 1));

  for (const size of sizes) {
    const lineHeight = Math.round(size * 1.85);
    ctx.font = `400 ${size}px ${KOREAN}`;
    const lines: string[] = [];
    for (const paragraph of paragraphs) {
      if (paragraph === '') {
        lines.push('');
        continue;
      }
      lines.push(...wrapParagraph(ctx, paragraph, MESSAGE_MAX_W));
    }
    // 앞뒤 빈 줄 정리
    while (lines.length && lines[0] === '') lines.shift();
    while (lines.length && lines[lines.length - 1] === '') lines.pop();

    if (lines.length <= maxLines) {
      return { lines, fontSize: size, lineHeight };
    }
    if (size === sizes[sizes.length - 1]) {
      const cut = lines.slice(0, maxLines);
      let last = cut[cut.length - 1] ?? '';
      while (last.length > 0 && ctx.measureText(last + '…').width > MESSAGE_MAX_W) {
        last = last.slice(0, -1);
      }
      cut[cut.length - 1] = last.trimEnd() + '…';
      return { lines: cut, fontSize: size, lineHeight };
    }
  }
  return { lines: [], fontSize: sizes[0], lineHeight: Math.round(sizes[0] * 1.85) };
}

function measureFitSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  opts: { size: number; minSize: number; weight: number; family: string; maxWidth?: number; tracking?: number },
): number {
  let size = opts.size;
  const maxWidth = opts.maxWidth ?? NAME_MAX_W;
  const tracking = opts.tracking ?? 0;
  const measure = () => {
    ctx.font = `${opts.weight} ${size}px ${opts.family}`;
    return tracking ? measureTracked(ctx, text, tracking) : ctx.measureText(text).width;
  };
  while (size > opts.minSize && measure() > maxWidth) size -= 2;
  ctx.font = `${opts.weight} ${size}px ${opts.family}`;
  return size;
}

function fitCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  opts: {
    size: number;
    minSize: number;
    weight: number;
    family: string;
    color: string;
    maxWidth?: number;
    tracking?: number;
  },
): number {
  const size = measureFitSize(ctx, text, opts);
  const tracking = opts.tracking ?? 0;
  ctx.font = `${opts.weight} ${size}px ${opts.family}`;
  ctx.fillStyle = opts.color;
  if (tracking) {
    drawTracked(ctx, text, CARD_W / 2, y, tracking);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(text, CARD_W / 2, y);
  }
  return size;
}

/* ------------------------------------------------------------------ */
/* 장식                                                                */
/* ------------------------------------------------------------------ */

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRule(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  halfWidth: number,
  color: string,
  alpha = 1,
): void {
  const gradient = ctx.createLinearGradient(cx - halfWidth, y, cx + halfWidth, y);
  gradient.addColorStop(0, rgba(color, 0));
  gradient.addColorStop(0.35, rgba(color, 0.55 * alpha));
  gradient.addColorStop(0.5, rgba(color, 0.9 * alpha));
  gradient.addColorStop(0.65, rgba(color, 0.55 * alpha));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth, y);
  ctx.lineTo(cx + halfWidth, y);
  ctx.stroke();
  ctx.restore();
  drawDiamond(ctx, cx, y, 5.5, rgba(color, 0.95 * alpha));
  drawDiamond(ctx, cx - 26, y, 2.4, rgba(color, 0.7 * alpha));
  drawDiamond(ctx, cx + 26, y, 2.4, rgba(color, 0.7 * alpha));
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  alpha = 1,
): void {
  const k = 0.14;
  ctx.save();
  ctx.fillStyle = rgba(color, alpha);
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * k, cy - r * k, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * k, cy + r * k, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * k, cy + r * k, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * k, cy - r * k, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  theme: CardTheme,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.save();
  // 은은한 빛무리
  const glow = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.7);
  glow.addColorStop(0, rgba(theme.accent, 0.16));
  glow.addColorStop(1, rgba(theme.accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 1.8, cy - r * 1.8, r * 3.6, r * 3.6);

  // 가는 원 테두리
  ctx.strokeStyle = rgba(theme.accent, 0.42);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba(theme.accent, 0.2);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  drawSparkle(ctx, cx, cy, r * 0.56, theme.accent, 0.95);
  drawSparkle(ctx, cx + r * 0.62, cy - r * 0.42, r * 0.14, theme.accent, 0.7);
  drawSparkle(ctx, cx - r * 0.58, cy + r * 0.5, r * 0.1, theme.accent, 0.6);
  drawDiamond(ctx, cx, cy - r, 4, rgba(theme.accent, 0.85));
  drawDiamond(ctx, cx, cy + r, 4, rgba(theme.accent, 0.85));
  drawDiamond(ctx, cx - r, cy, 4, rgba(theme.accent, 0.85));
  drawDiamond(ctx, cx + r, cy, 4, rgba(theme.accent, 0.85));
  ctx.restore();
}

function drawPhotoFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  theme: CardTheme,
  frame: PhotoFrame,
  cx: number,
  cy: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
): void {
  const geo = photoGeometry(img, zoom, frame.w, frame.h);
  const dx = clamp(offsetX, -geo.maxX, geo.maxX);
  const dy = clamp(offsetY, -geo.maxY, geo.maxY);
  const x = cx - frame.w / 2;
  const y = cy - frame.h / 2;
  const radius = clamp(Math.min(frame.w, frame.h) * 0.11, 24, 64);

  ctx.save();
  // 그림자
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  roundRectPath(ctx, x, y, frame.w, frame.h, radius);
  ctx.fill();
  ctx.restore();

  // 사진 (zoom = 1 이면 잘리지 않고 전체가 들어간다)
  ctx.save();
  roundRectPath(ctx, x, y, frame.w, frame.h, radius);
  ctx.clip();
  ctx.drawImage(
    img,
    x + frame.w / 2 - geo.dw / 2 + dx,
    y + frame.h / 2 - geo.dh / 2 + dy,
    geo.dw,
    geo.dh,
  );
  // 사진 위 은은한 광
  const sheen = ctx.createLinearGradient(x, y, x, y + frame.h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, frame.w, frame.h);
  ctx.restore();

  // 금장 이중 링
  ctx.strokeStyle = rgba(theme.ring, 0.95);
  ctx.lineWidth = 8;
  roundRectPath(ctx, x, y, frame.w, frame.h, radius);
  ctx.stroke();

  ctx.strokeStyle = rgba(theme.ring, 0.42);
  ctx.lineWidth = 1.6;
  const gap = 14;
  roundRectPath(ctx, x - gap, y - gap, frame.w + gap * 2, frame.h + gap * 2, radius + gap);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 배경 · 테두리                                                       */
/* ------------------------------------------------------------------ */

function paintBackdrop(ctx: CanvasRenderingContext2D, theme: CardTheme, bg: HTMLImageElement | null): void {
  if (bg) {
    drawCover(ctx, bg, 0, 0, CARD_W, CARD_H);
  } else {
    const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    grad.addColorStop(0, theme.fallback);
    grad.addColorStop(1, theme.scrim);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
  }
}

function paintScrim(ctx: CanvasRenderingContext2D, theme: CardTheme): void {
  const vertical = ctx.createLinearGradient(0, 0, 0, CARD_H);
  vertical.addColorStop(0, rgba(theme.scrim, 0.55));
  vertical.addColorStop(0.3, rgba(theme.scrim, 0.16));
  vertical.addColorStop(0.55, rgba(theme.scrim, 0.1));
  vertical.addColorStop(1, rgba(theme.scrim, 0.6));
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const glow = ctx.createRadialGradient(CARD_W / 2, 640, 40, CARD_W / 2, 640, 660);
  glow.addColorStop(0, rgba(theme.scrim, 0.22));
  glow.addColorStop(1, rgba(theme.scrim, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
}

function paintFrame(ctx: CanvasRenderingContext2D, theme: CardTheme): void {
  const strong = theme.layout === 'polaroid' ? 0.35 : 0.42;
  const inset = 46;
  ctx.save();
  ctx.strokeStyle = rgba(theme.accent, strong);
  ctx.lineWidth = 1.8;
  ctx.strokeRect(inset, inset, CARD_W - inset * 2, CARD_H - inset * 2);
  ctx.strokeStyle = rgba(theme.accent, 0.18);
  ctx.lineWidth = 1;
  ctx.strokeRect(inset + 12, inset + 12, CARD_W - (inset + 12) * 2, CARD_H - (inset + 12) * 2);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 카드 본문                                                           */
/* ------------------------------------------------------------------ */

function drawCaptionBlock(ctx: CanvasRenderingContext2D, theme: CardTheme): void {
  ctx.fillStyle = rgba(theme.caption, 0.95);
  ctx.font = `600 30px ${LATIN}`;
  drawTracked(ctx, 'MERRY CHRISTMAS', CARD_W / 2, 154, 11);

  ctx.fillStyle = rgba(theme.caption, 0.7);
  ctx.font = `500 19px ${LATIN}`;
  drawTracked(ctx, '2026', CARD_W / 2, 196, 6);
}

function drawFromLine(ctx: CanvasRenderingContext2D, theme: CardTheme, from: string, y: number): void {
  if (!from.trim()) return;
  const text = `${from.trim()} 드림`;
  let size = 26;
  ctx.font = `400 ${size}px ${KOREAN}`;
  while (size > 18 && measureTracked(ctx, text, 1.5) > 720) size -= 1;
  ctx.font = `400 ${size}px ${KOREAN}`;
  ctx.fillStyle = rgba(theme.accent, 0.9);

  const emDash = '—';
  const spacing = 16;
  const textWidth = measureTracked(ctx, text, 1.5);
  const dashWidth = ctx.measureText(emDash).width;
  const total = textWidth + (dashWidth + spacing) * 2;
  ctx.fillStyle = rgba(theme.accent, 0.6);
  ctx.font = `400 22px ${LATIN}`;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  ctx.fillText(emDash, CARD_W / 2 - total / 2, y);
  ctx.fillText(emDash, CARD_W / 2 + total / 2 - dashWidth, y);
  ctx.textAlign = prevAlign;

  ctx.font = `400 ${size}px ${KOREAN}`;
  ctx.fillStyle = rgba(theme.body, 0.92);
  drawTracked(ctx, text, CARD_W / 2, y, 1.5);
}

function drawMessage(
  ctx: CanvasRenderingContext2D,
  theme: CardTheme,
  message: string,
  topY: number,
  maxLines: number,
  sizes: number[],
): number {
  if (!message.trim()) return topY;
  const layout = layoutMessage(ctx, message.trim(), maxLines, sizes);
  ctx.font = `400 ${layout.fontSize}px ${KOREAN}`;
  ctx.fillStyle = theme.body;
  ctx.textAlign = 'center';
  layout.lines.forEach((line, i) => {
    if (line !== '') ctx.fillText(line, CARD_W / 2, topY + i * layout.lineHeight);
  });
  return topY + (layout.lines.length - 1) * layout.lineHeight;
}

function renderNoPhoto(ctx: CanvasRenderingContext2D, input: RenderInput): void {
  const { theme } = input;
  const name = input.name.trim();
  const hasName = name.length > 0;
  const message = input.message.trim();
  const sizes = [31, 29, 27, 25];
  const layout = message ? layoutMessage(ctx, message, 5, sizes) : null;
  const msgH =
    layout && layout.lines.length
      ? (layout.lines.length - 1) * layout.lineHeight + layout.fontSize * 0.9
      : 0;

  const motifR = hasName ? 116 : 84;
  const nameSize = hasName
    ? measureFitSize(ctx, name, { size: 104, minSize: 44, weight: 700, family: KOREAN })
    : 0;
  const titleSize = hasName
    ? 0
    : measureFitSize(ctx, 'Merry Christmas', {
        size: 96,
        minSize: 56,
        weight: 500,
        family: LATIN,
        tracking: 1,
      });

  interface Block {
    h: number;
    gap: number;
    draw: (top: number) => void;
  }
  const blocks: Block[] = [];

  blocks.push({
    h: motifR * 2 + 12,
    gap: 0,
    draw: (top) => drawMotif(ctx, theme, CARD_W / 2, top + motifR + 6, motifR),
  });

  if (hasName) {
    blocks.push({
      h: nameSize * 1.12,
      gap: 40,
      draw: (top) => {
        ctx.font = `700 ${nameSize}px ${KOREAN}`;
        ctx.fillStyle = theme.ink;
        ctx.textAlign = 'center';
        ctx.fillText(name, CARD_W / 2, top + nameSize * 0.92);
      },
    });
    blocks.push({
      h: 34,
      gap: 16,
      draw: (top) => drawRule(ctx, CARD_W / 2, top + 17, 215, theme.accent, 0.9),
    });
  } else {
    blocks.push({
      h: titleSize,
      gap: 36,
      draw: (top) => {
        ctx.font = `500 ${titleSize}px ${LATIN}`;
        ctx.fillStyle = theme.ink;
        drawTracked(ctx, 'Merry Christmas', CARD_W / 2, top + titleSize * 0.78, 1);
      },
    });
    blocks.push({
      h: 64,
      gap: 6,
      draw: (top) => {
        ctx.fillStyle = rgba(theme.caption, 0.7);
        ctx.font = `500 21px ${LATIN}`;
        drawTracked(ctx, '2026', CARD_W / 2, top + 20, 6);
        drawRule(ctx, CARD_W / 2, top + 58, 200, theme.accent, 0.9);
      },
    });
  }

  if (layout && msgH > 0) {
    blocks.push({
      h: msgH,
      gap: 44,
      draw: (top) => {
        ctx.font = `400 ${layout.fontSize}px ${KOREAN}`;
        ctx.fillStyle = theme.body;
        ctx.textAlign = 'center';
        layout.lines.forEach((line, i) => {
          if (line) ctx.fillText(line, CARD_W / 2, top + layout.fontSize * 0.8 + i * layout.lineHeight);
        });
      },
    });
  }

  const total = blocks.reduce((sum, block, i) => sum + block.h + (i === 0 ? 0 : block.gap), 0);
  const regionTop = hasName ? 240 : 120;
  const regionBottom = 1145;
  let y = regionTop + Math.max(0, (regionBottom - regionTop - total) / 2);

  blocks.forEach((block, i) => {
    if (i > 0) y += block.gap;
    block.draw(y);
    y += block.h;
  });

  drawFromLine(ctx, theme, input.from, 1224);
}

function renderClassic(ctx: CanvasRenderingContext2D, input: RenderInput): void {
  const { theme, photo } = input;
  const name = input.name.trim();
  const hasName = name.length > 0;
  const hasPhoto = !!photo;

  if (hasName) drawCaptionBlock(ctx, theme);

  if (hasPhoto && photo) {
    const frame = photoFrameSize('classic', photo);
    drawPhotoFrame(
      ctx,
      photo,
      theme,
      frame,
      CARD_W / 2,
      CLASSIC_FRAME_CY,
      input.zoom,
      input.offsetX,
      input.offsetY,
    );
    const messageSizes = [31, 29, 27, 25];

    if (hasName) {
      fitCentered(ctx, name, 866, {
        size: 80,
        minSize: 40,
        weight: 700,
        family: KOREAN,
        color: theme.ink,
      });
      drawRule(ctx, CARD_W / 2, 918, 215, theme.accent, 0.9);
      drawMessage(ctx, theme, input.message, 972, 4, messageSizes);
    } else {
      fitCentered(ctx, 'Merry Christmas', 866, {
        size: 92,
        minSize: 52,
        weight: 500,
        family: LATIN,
        color: theme.ink,
        tracking: 1,
      });
      ctx.fillStyle = rgba(theme.caption, 0.75);
      ctx.font = `500 21px ${LATIN}`;
      drawTracked(ctx, '2026', CARD_W / 2, 916, 6);
      drawRule(ctx, CARD_W / 2, 956, 200, theme.accent, 0.9);
      drawMessage(ctx, theme, input.message, 1010, 4, messageSizes);
    }
    drawFromLine(ctx, theme, input.from, 1224);
    return;
  }

  // 사진이 없을 때: 장식 · 이름(또는 제목) · 구분선 · 인사말을 한 덩어리로 세로 중앙 정렬
  renderNoPhoto(ctx, input);
}

function drawPolaroidCard(
  ctx: CanvasRenderingContext2D,
  theme: CardTheme,
  photo: HTMLImageElement,
  caption: string,
  frame: PhotoFrame,
  zoom: number,
  offsetX: number,
  offsetY: number,
): void {
  const pad = POLAROID_PAD;
  const cardW = frame.w + pad * 2;
  const cardH = pad + frame.h + POLAROID_CAP_H;
  const cx = CARD_W / 2;
  // 카드가 기울어져도 이름 영역을 침범하지 않도록 회전으로 늘어나는 높이를 더해
  // 남은 구간의 세로 중앙에 놓는다.
  const rotExt = cardW * Math.abs(Math.sin((-2 * Math.PI) / 180));
  const top = POLAROID_TOP + Math.max(0, (POLAROID_BOTTOM - POLAROID_TOP - (cardH + rotExt)) / 2);
  const cy = top + cardH / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-2 * Math.PI) / 180);

  // 종이
  ctx.save();
  ctx.shadowColor = 'rgba(70, 45, 20, 0.3)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = theme.paper;
  roundRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 4);
  ctx.fill();
  ctx.restore();

  // 사진
  const geo = photoGeometry(photo, zoom, frame.w, frame.h);
  const px = -frame.w / 2;
  const py = -cardH / 2 + pad;
  ctx.save();
  roundRectPath(ctx, px, py, frame.w, frame.h, 2);
  ctx.clip();
  ctx.drawImage(
    photo,
    px + frame.w / 2 - geo.dw / 2 + clamp(offsetX, -geo.maxX, geo.maxX),
    py + frame.h / 2 - geo.dh / 2 + clamp(offsetY, -geo.maxY, geo.maxY),
    geo.dw,
    geo.dh,
  );
  const sheen = ctx.createLinearGradient(px, py, px + frame.w, py + frame.h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(px, py, frame.w, frame.h);
  ctx.restore();

  // 사진 안쪽 얇은 테두리
  ctx.strokeStyle = 'rgba(120, 95, 65, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px, py, frame.w, frame.h);

  // 캡션 (필름 감성)
  const capY = py + frame.h + 58;
  ctx.fillStyle = rgba(theme.paperInk, 0.9);
  ctx.font = `italic 500 32px ${LATIN}`;
  drawTracked(ctx, caption, 0, capY, 1);

  // 마스킹 테이프 (종이 위쪽 모서리) — 좁은 세로형 카드에서도 서로 겹치지 않도록 위치를 보정
  const tapeX = clamp(cardW / 2 - 92, 58, cardW / 2 - 20);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = theme.tape;
  ctx.translate(-tapeX, -cardH / 2 + 2);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.fillRect(-56, -20, 112, 40);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = theme.tape;
  ctx.translate(tapeX, -cardH / 2 + 2);
  ctx.rotate((30 * Math.PI) / 180);
  ctx.fillRect(-56, -20, 112, 40);
  ctx.restore();

  ctx.restore();
}

function renderPolaroid(ctx: CanvasRenderingContext2D, input: RenderInput): void {
  const { theme, photo } = input;
  const name = input.name.trim();
  const hasName = name.length > 0;

  ctx.fillStyle = rgba(theme.caption, 0.95);
  ctx.font = `600 28px ${LATIN}`;
  drawTracked(ctx, 'MERRY CHRISTMAS', CARD_W / 2, 150, 10);

  const messageSizes = [30, 28, 26, 24];

  if (photo) {
    const frame = photoFrameSize('polaroid', photo);
    drawPolaroidCard(
      ctx,
      theme,
      photo,
      'Christmas 2026',
      frame,
      input.zoom,
      input.offsetX,
      input.offsetY,
    );

    if (hasName) {
      fitCentered(ctx, name, 906, {
        size: 62,
        minSize: 36,
        weight: 700,
        family: KOREAN,
        color: theme.ink,
      });
      drawRule(ctx, CARD_W / 2, 950, 190, theme.accent, 0.85);
      drawMessage(ctx, theme, input.message, 1002, 3, messageSizes);
      drawFromLine(ctx, theme, input.from, 1194);
    } else {
      drawRule(ctx, CARD_W / 2, 906, 190, theme.accent, 0.85);
      drawMessage(ctx, theme, input.message, 958, 3, messageSizes);
      drawFromLine(ctx, theme, input.from, 1194);
    }
  } else {
    if (hasName) {
      fitCentered(ctx, name, 396, {
        size: 88,
        minSize: 44,
        weight: 700,
        family: KOREAN,
        color: theme.ink,
      });
      ctx.fillStyle = rgba(theme.caption, 0.8);
      ctx.font = `500 20px ${LATIN}`;
      drawTracked(ctx, '2026', CARD_W / 2, 442, 6);
      drawRule(ctx, CARD_W / 2, 502, 200, theme.accent, 0.85);
      drawMessage(ctx, theme, input.message, 562, 5, messageSizes);
      drawMotif(ctx, theme, CARD_W / 2, 1000, 92);
      drawFromLine(ctx, theme, input.from, 1206);
    } else {
      fitCentered(ctx, 'Merry Christmas', 430, {
        size: 96,
        minSize: 54,
        weight: 500,
        family: LATIN,
        color: theme.ink,
        tracking: 1,
      });
      ctx.fillStyle = rgba(theme.caption, 0.8);
      ctx.font = `500 20px ${LATIN}`;
      drawTracked(ctx, '2026', CARD_W / 2, 484, 6);
      drawRule(ctx, CARD_W / 2, 544, 200, theme.accent, 0.85);
      drawMessage(ctx, theme, input.message, 604, 5, messageSizes);
      drawMotif(ctx, theme, CARD_W / 2, 1030, 92);
      drawFromLine(ctx, theme, input.from, 1210);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 진입점                                                             */
/* ------------------------------------------------------------------ */

export function renderCard(ctx: CanvasRenderingContext2D, input: RenderInput): void {
  ctx.save();
  ctx.clearRect(0, 0, CARD_W, CARD_H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';

  paintBackdrop(ctx, input.theme, input.background);
  paintScrim(ctx, input.theme);
  paintFrame(ctx, input.theme);

  if (input.theme.layout === 'polaroid') {
    renderPolaroid(ctx, input);
  } else {
    renderClassic(ctx, input);
  }

  ctx.restore();
}
