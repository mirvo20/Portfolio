// Pixel-flight transitions move a record from its wall slot to the platter and
// return the spinning disc to that slot when a different project is selected.

import { drawRecordDoodle, RECORD_GROOVE_RADII } from './recordDoodles.js';

const PAPER = '#f3eddf';
const INK = '#15161a';
const TAU = Math.PI * 2;

const TARGET_S = 128;
const TARGET_R = 58;
const TARGET_C = TARGET_S / 2;
const TARGET_SAMPLE = 5;

const DISINTEGRATE_MS = 260;
const FLIGHT_GAP_MS = 70;
const FADE_MS = 210;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

const rgb = (color) => `rgb(${Math.round(color[0])},${Math.round(color[1])},${Math.round(color[2])})`;

function createOverlayCanvas() {
  const canvas = document.createElement('canvas');
  canvas.className = 'pixel-flight-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
  const viewportHeight = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(viewportWidth * dpr);
  canvas.height = Math.round(viewportHeight * dpr);
  canvas.style.width = `${viewportWidth}px`;
  canvas.style.height = `${viewportHeight}px`;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return null;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  return { canvas, ctx, viewportWidth, viewportHeight };
}

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function setTitleFont(ctx, size) {
  ctx.font = `700 ${size}px "Anonymous Pro", "Courier New", monospace`;
}

function breakLongWord(ctx, word, maxWidth) {
  if (ctx.measureText(word).width <= maxWidth) return [word];
  const parts = [];
  let current = '';
  for (const char of word) {
    if (current && ctx.measureText(current + char).width > maxWidth) {
      parts.push(current);
      current = char;
    } else {
      current += char;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function wrapTitle(ctx, title, maxWidth) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
      continue;
    }
    if (current) {
      lines.push(current);
      current = '';
    }
    if (ctx.measureText(word).width > maxWidth) {
      const parts = breakLongWord(ctx, word, maxWidth);
      lines.push(...parts.slice(0, -1));
      current = parts[parts.length - 1] ?? '';
    } else {
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function fitTitle(ctx, title, maxWidth, maxHeight, startSize) {
  let size = startSize;
  let lines = [];
  for (let i = 0; i < 16; i += 1) {
    setTitleFont(ctx, size);
    lines = wrapTitle(ctx, title, maxWidth);
    const lineHeight = size * 1.12;
    const fits = lines.length <= 2
      && lines.length * lineHeight <= maxHeight + 1
      && lines.every((line) => ctx.measureText(line).width <= maxWidth + 0.5);
    if (fits || size <= 8) break;
    size -= 0.5;
  }
  return { lines: lines.slice(0, 2), size };
}

function drawPlate(ctx, x, y, w, h, title) {
  const radius = clamp(w * 0.032, 4, 8);
  roundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = Math.max(1.7, w * 0.0105);
  ctx.strokeStyle = INK;
  ctx.stroke();

  const inset = Math.max(2.6, w * 0.018);
  roundedRect(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(2, radius - 2));
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(21, 22, 26, .5)';
  ctx.stroke();

  const dotInset = w * 0.056;
  const dotRadius = Math.max(1.3, w * 0.0095);
  ctx.fillStyle = INK;
  for (const cx of [x + dotInset, x + w - dotInset]) {
    ctx.beginPath();
    ctx.arc(cx, y + h / 2, dotRadius, 0, TAU);
    ctx.fill();
  }

  const sideClear = dotInset + dotRadius + w * 0.035;
  const maxWidth = w - sideClear * 2;
  const maxHeight = h - inset * 2 - 4;
  const startSize = clamp(w * 0.064, 9.5, 15);
  const { lines, size } = fitTitle(ctx, title, maxWidth, maxHeight, startSize);
  const lineHeight = size * 1.12;

  ctx.fillStyle = INK;
  setTitleFont(ctx, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = y + h / 2 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, x + w / 2, startY + index * lineHeight + 0.5, maxWidth + 1);
  });
}

function drawWallDoodle(ctx, x, y, w, h, doodleIndex) {
  ctx.save();
  ctx.translate(x + w * 0.68, y + h * 0.5);
  ctx.scale(w / 100, h / 70);
  drawRecordDoodle(ctx, doodleIndex);
  ctx.restore();
}

function buildSnapshot(sourceEl, title, doodleIndex) {
  const img = sourceEl.querySelector('.wall-art');
  const plate = sourceEl.querySelector('.wall-plate');
  if (!img || !plate || !img.complete || !img.naturalWidth) return null;

  const imgRect = img.getBoundingClientRect();
  const plateRect = plate.getBoundingClientRect();
  if (imgRect.width < 8 || plateRect.width < 8) return null;

  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const left = Math.floor(Math.min(imgRect.left, plateRect.left)) + scrollX;
  const top = Math.floor(Math.min(imgRect.top, plateRect.top)) + scrollY;
  const right = Math.ceil(Math.max(imgRect.right, plateRect.right)) + scrollX;
  const bottom = Math.ceil(Math.max(imgRect.bottom, plateRect.bottom)) + scrollY;
  const width = right - left;
  const height = bottom - top;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(
    img,
    imgRect.left + scrollX - left,
    imgRect.top + scrollY - top,
    imgRect.width,
    imgRect.height,
  );
  drawWallDoodle(
    ctx,
    imgRect.left + scrollX - left,
    imgRect.top + scrollY - top,
    imgRect.width,
    imgRect.height,
    doodleIndex,
  );
  drawPlate(
    ctx,
    plateRect.left + scrollX - left,
    plateRect.top + scrollY - top,
    plateRect.width,
    plateRect.height,
    title,
  );
  return { canvas, left, top, width, height };
}

function sampleParticles(snapshot) {
  const { canvas, left, top, width, height } = snapshot;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const cell = Math.max(4, Math.sqrt((width * height) / 1500));
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const particles = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x0 = col * cell;
      const y0 = row * cell;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      for (const ox of [0.28, 0.72]) {
        for (const oy of [0.28, 0.72]) {
          const px = Math.min(width - 1, Math.floor(x0 + ox * cell));
          const py = Math.min(height - 1, Math.floor(y0 + oy * cell));
          const index = (py * width + px) * 4;
          const alpha = pixels[index + 3] / 255;
          rSum += pixels[index] * alpha;
          gSum += pixels[index + 1] * alpha;
          bSum += pixels[index + 2] * alpha;
          aSum += alpha;
        }
      }
      const coverage = aSum / 4;
      if (coverage < 0.32 || aSum <= 0) continue;
      particles.push({
        px: left + x0 + cell / 2,
        py: top + y0 + cell / 2,
        color: [rSum / aSum, gSum / aSum, bSum / aSum],
        cell: cell * 0.96,
      });
    }
  }

  if (particles.length > 1100) {
    const step = particles.length / 1100;
    const capped = [];
    for (let i = 0; i < 1100; i += 1) capped.push(particles[Math.floor(i * step)]);
    return { particles: capped, cell };
  }
  return { particles, cell };
}

const targetCache = new Map();

function getTargetSlots(doodleIndex) {
  if (targetCache.has(doodleIndex)) return targetCache.get(doodleIndex);

  const canvas = document.createElement('canvas');
  canvas.width = TARGET_S;
  canvas.height = TARGET_S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  const c = TARGET_C;
  const r = TARGET_R;

  // record body
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // grooves
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PAPER;
  for (const radius of RECORD_GROOVE_RADII) {
    ctx.beginPath();
    ctx.arc(c, c, (radius * r) / 27.5, 0, TAU);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(c, c);
  ctx.scale(r / 27.5, r / 27.5);
  drawRecordDoodle(ctx, doodleIndex, PAPER);
  ctx.restore();

  // centre label
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(c, c, 15, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(c, c, 8.5, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(c, c, 2.3, 0, TAU);
  ctx.fill();

  const data = ctx.getImageData(0, 0, TARGET_S, TARGET_S).data;
  const slots = [];
  for (let y = 0; y < TARGET_S; y += TARGET_SAMPLE) {
    for (let x = 0; x < TARGET_S; x += TARGET_SAMPLE) {
      const sx = x + TARGET_SAMPLE / 2;
      const sy = y + TARGET_SAMPLE / 2;
      if (Math.hypot(sx - c, sy - c) > r - 1) continue;
      const index = (Math.floor(sy) * TARGET_S + Math.floor(sx)) * 4;
      if (data[index + 3] < 128) continue;
      slots.push({
        nx: (sx - c) / r,
        ny: (sy - c) / r,
        color: [data[index], data[index + 1], data[index + 2]],
      });
    }
  }

  targetCache.set(doodleIndex, slots);
  return slots;
}

/**
 * Run the pixel transition. Resolves `true` once the disc is assembled and the
 * pixel canvas has faded out, or `false` if the flight was cancelled/failed.
 *
 * @param {object} options
 * @param {HTMLElement} options.sourceEl  wall record button that was pressed
 * @param {string} options.title          project title (drawn on the plate snapshot)
 * @param {number} options.doodleIndex    record's monochrome vinyl doodle
 * @param {AbortSignal} [options.signal]
 * @param {() => (void | Promise<void>)} [options.ensureVisible] scroll the platter into view
 * @param {() => ({cx:number, cy:number, rx:number, ry:number})} options.getTarget
 * @param {() => void} [options.onAssemble] fired when the pixels have formed the disc
 */
export function runPixelFlight({
  sourceEl,
  title,
  doodleIndex = 0,
  signal,
  ensureVisible,
  getTarget,
  onAssemble,
}) {
  return new Promise((resolve) => {
    let finished = false;
    let rafId = 0;
    let assembled = false;
    let fadeStart = null;
    let flyStart = null;
    let arriveMax = 0;
    let canvas = null;
    const handleAbort = () => finish(false);
    const finish = (result) => {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(rafId);
      signal?.removeEventListener('abort', handleAbort);
      canvas?.remove();
      resolve(result);
    };

    const snapshot = buildSnapshot(sourceEl, title, doodleIndex);
    if (!snapshot) {
      resolve(false);
      return;
    }
    const slots = getTargetSlots(doodleIndex);
    if (!slots.length) {
      resolve(false);
      return;
    }
    const { particles: sampled, cell } = sampleParticles(snapshot);
    if (!sampled.length) {
      resolve(false);
      return;
    }

    const centerX = snapshot.left + snapshot.width / 2;
    const centerY = snapshot.top + snapshot.height / 2;
    const slotCount = slots.length;

    // scatter + route data
    const particles = sampled.map((particle, index) => {
      const slotIndex = index < slotCount ? index : (index * 53 + 17) % slotCount;
      const angle = Math.atan2(particle.py - centerY, particle.px - centerX)
        + (Math.random() - 0.5) * 1.9;
      const distance = 7 + Math.random() * 20;
      return {
        ...particle,
        slotIndex,
        extra: index >= slotCount,
        dx: particle.px + Math.cos(angle) * distance + (Math.random() - 0.5) * 8,
        dy: particle.py + Math.sin(angle) * distance - 5 - Math.random() * 9,
        rel: Math.random() * 0.5,
        ph: Math.random() * TAU,
        randSide: Math.random() * 2 - 1,
        randBend: 0.12 + Math.random() * 0.2,
        randLift: 26 + Math.random() * 62,
        randDelay: Math.random() * 70,
        randDur: Math.random() * 120,
        tx: 0,
        ty: 0,
        cx: 0,
        cy: 0,
        tcolor: slots[slotIndex].color,
        tSize: 5,
        delay: 0,
        dur: 600,
      };
    });

    const overlay = createOverlayCanvas();
    if (!overlay) {
      resolve(false);
      return;
    }
    ({ canvas } = overlay);
    const { ctx, viewportWidth, viewportHeight } = overlay;

    if (signal?.aborted) {
      canvas.remove();
      resolve(false);
      return;
    }
    signal?.addEventListener('abort', handleAbort, { once: true });

    const setupTarget = (target) => {
      const targetX = target.cx + window.scrollX;
      const targetY = target.cy + window.scrollY;
      const targetSize = (TARGET_SAMPLE / TARGET_R) * target.rx * 0.98;
      arriveMax = 0;
      for (const particle of particles) {
        const slot = slots[particle.slotIndex];
        particle.tx = targetX + slot.nx * target.rx;
        particle.ty = targetY + slot.ny * target.ry;
        particle.tSize = targetSize;

        const dx = particle.tx - particle.dx;
        const dy = particle.ty - particle.dy;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;
        const bend = dist * particle.randBend * particle.randSide;
        particle.cx = (particle.dx + particle.tx) / 2 + nx * bend;
        particle.cy = (particle.dy + particle.ty) / 2 + ny * bend - particle.randLift;

        particle.delay = (particle.slotIndex / slotCount) * 120 + particle.randDelay;
        particle.dur = 520 + clamp(dist / 18, 0, 180) + particle.randDur;
        particle.arrive = particle.delay + particle.dur;
        if (particle.arrive > arriveMax) arriveMax = particle.arrive;
      }
    };

    const start = performance.now();

    // Begin disintegrating immediately, while the player scrolls into view if needed.
    Promise.resolve()
      .then(() => ensureVisible?.())
      .then(() => {
        if (finished || signal?.aborted) return;
        const target = getTarget();
        if (!target || !(target.rx > 4) || !(target.ry > 3)) {
          finish(false);
          return;
        }
        setupTarget(target);
        flyStart = Math.max(performance.now() + 24, start + DISINTEGRATE_MS + FLIGHT_GAP_MS);
      })
      .catch(() => finish(false));

    const frame = (now) => {
      if (finished) return;
      const elapsed = now - start;
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      const disProgress = clamp(elapsed / DISINTEGRATE_MS, 0, 1);
      const hovering = disProgress >= 1;
      const hoverTime = (elapsed - DISINTEGRATE_MS) / 1000;

      let globalAlpha = 1;
      if (flyStart !== null) {
        const assembleAt = flyStart + arriveMax;
        if (!assembled && now >= assembleAt) {
          assembled = true;
          fadeStart = now;
          onAssemble?.();
        }
        if (fadeStart !== null) {
          globalAlpha = 1 - clamp((now - fadeStart) / FADE_MS, 0, 1);
        }
      }

      ctx.clearRect(0, 0, viewportWidth, viewportHeight);

      for (const particle of particles) {
        let x;
        let y;
        let size;
        let color = particle.color;
        let alpha = 1;

        if (flyStart === null || now < flyStart + particle.delay) {
          const local = smooth(clamp((disProgress - particle.rel) / (1 - particle.rel), 0, 1));
          x = lerp(particle.px, particle.dx, local);
          y = lerp(particle.py, particle.dy, local);
          if (hovering) {
            x += Math.sin(hoverTime * 2.1 + particle.ph) * 2.4;
            y += Math.cos(hoverTime * 1.7 + particle.ph * 1.3) * 2.4;
          }
          size = particle.cell * (1 - 0.24 * local);
        } else {
          const raw = clamp((now - (flyStart + particle.delay)) / particle.dur, 0, 1);
          const eased = easeInOutCubic(raw);
          const inv = 1 - eased;
          x = inv * inv * particle.dx + 2 * inv * eased * particle.cx + eased * eased * particle.tx;
          y = inv * inv * particle.dy + 2 * inv * eased * particle.cy + eased * eased * particle.ty;
          size = lerp(particle.cell * 0.78, particle.tSize * 0.98, smooth(clamp((raw - 0.08) / 0.82, 0, 1)));
          const colorT = smooth(clamp((raw - 0.52) / 0.42, 0, 1));
          color = [
            lerp(particle.color[0], particle.tcolor[0], colorT),
            lerp(particle.color[1], particle.tcolor[1], colorT),
            lerp(particle.color[2], particle.tcolor[2], colorT),
          ];
          if (particle.extra) alpha = 1 - smooth(clamp((raw - 0.72) / 0.28, 0, 1));
          if (raw >= 1) {
            x = particle.tx;
            y = particle.ty;
            size = particle.tSize * 0.98;
            color = particle.tcolor;
          }
        }

        if (alpha <= 0.01) continue;
        const pxSize = Math.max(1, Math.round(size));
        const px = Math.round(x - scrollX - pxSize / 2);
        const py = Math.round(y - scrollY - pxSize / 2);
        // during the final fade, draw with globalAlpha without touching per-particle alpha
        ctx.globalAlpha = alpha * globalAlpha;
        ctx.fillStyle = rgb(color);
        ctx.fillRect(px, py, pxSize, pxSize);
      }
      ctx.globalAlpha = 1;

      if (fadeStart !== null && now >= fadeStart + FADE_MS) {
        finish(true);
        return;
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
  });
}

export function runPixelReturn({ doodleIndex = 0, signal, getSource, getTarget }) {
  return new Promise((resolve) => {
    let finished = false;
    let rafId = 0;
    let canvas = null;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(rafId);
      signal?.removeEventListener('abort', handleAbort);
      canvas?.remove();
      resolve(result);
    };
    const handleAbort = () => finish(false);

    const sourceRect = getSource();
    const targetRect = getTarget();
    const slots = getTargetSlots(doodleIndex);
    if (!sourceRect || !targetRect || !slots.length || signal?.aborted) {
      resolve(false);
      return;
    }
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const source = {
      ...sourceRect,
      cx: sourceRect.cx + scrollX,
      cy: sourceRect.cy + scrollY,
    };
    const target = {
      ...targetRect,
      cx: targetRect.cx + scrollX,
      cy: targetRect.cy + scrollY,
    };

    const particles = slots.map((slot, index) => {
      const px = source.cx + slot.nx * source.rx;
      const py = source.cy + slot.ny * source.ry;
      const spread = 5 + Math.random() * 10;
      const angle = Math.atan2(slot.ny, slot.nx) + (Math.random() - 0.5) * 0.8;
      const dx = px + Math.cos(angle) * spread;
      const dy = py + Math.sin(angle) * spread;
      const tx = target.cx + slot.nx * target.rx;
      const ty = target.cy + slot.ny * target.ry;
      const bend = (Math.random() - 0.5) * 24;
      return {
        px,
        py,
        dx,
        dy,
        tx,
        ty,
        cx: (dx + tx) / 2 + bend,
        cy: (dy + ty) / 2 - Math.abs(bend),
        color: slot.color,
        delay: (index / slots.length) * 60,
        duration: 480 + Math.random() * 160,
        size: (TARGET_SAMPLE / TARGET_R) * Math.min(source.rx, target.rx) * 0.98,
      };
    });

    const overlay = createOverlayCanvas();
    if (!overlay) {
      resolve(false);
      return;
    }
    ({ canvas } = overlay);
    const { ctx, viewportWidth, viewportHeight } = overlay;
    signal?.addEventListener('abort', handleAbort, { once: true });

    const start = performance.now();
    const disintegrateEnd = start + 140;
    const flightStart = disintegrateEnd + 60;
    const arrivalEnd = flightStart + Math.max(...particles.map((particle) => (
      particle.delay + particle.duration
    )));

    const frame = (now) => {
      if (finished) return;
      const currentScrollX = window.scrollX;
      const currentScrollY = window.scrollY;
      ctx.clearRect(0, 0, viewportWidth, viewportHeight);

      for (const particle of particles) {
        let x;
        let y;
        let progress;
        if (now < disintegrateEnd) {
          progress = smooth((now - start) / (disintegrateEnd - start));
          x = lerp(particle.px, particle.dx, progress);
          y = lerp(particle.py, particle.dy, progress);
        } else if (now < flightStart + particle.delay) {
          progress = 0;
          x = particle.dx;
          y = particle.dy;
        } else {
          progress = smooth((now - flightStart - particle.delay) / particle.duration);
          const inverse = 1 - progress;
          x = inverse * inverse * particle.dx
            + 2 * inverse * progress * particle.cx
            + progress * progress * particle.tx;
          y = inverse * inverse * particle.dy
            + 2 * inverse * progress * particle.cy
            + progress * progress * particle.ty;
        }

        const size = Math.max(1, Math.round(particle.size * (1 - 0.18 * progress)));
        ctx.fillStyle = rgb(particle.color);
        ctx.fillRect(
          Math.round(x - currentScrollX - size / 2),
          Math.round(y - currentScrollY - size / 2),
          size,
          size,
        );
      }

      if (now >= arrivalEnd) {
        finish(true);
        return;
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
  });
}
