import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../lib/assets.js';

// Replace public/assets/images/profile.jpg with your own photo.
const PROFILE_IMAGE = 'assets/images/profile.jpg';
const MOSAIC_HOLD_MS = 140;
const REVEAL_COMMIT_MS = 80;
const POP_DURATION = 0.3;
const FLIGHT_TRAIL_STEPS = 4;

const SVG_SOURCE_SELECTORS = [
  '#player svg #outline',
  '#player svg #horn',
  '#player svg #horn-bell',
  '#player svg #cabinet',
  '#player svg #record-label',
  '#player svg #tonearm',
  '#player svg #platter-overlay',
];

const FALLBACK_PORTRAIT = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="600" viewBox="0 0 480 600">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f4eabb"/>
      <stop offset="1" stop-color="#b48cff"/>
    </linearGradient>
  </defs>
  <rect width="480" height="600" fill="#3d3d43"/>
  <circle cx="240" cy="290" r="205" fill="none" stroke="#f4eabb" stroke-opacity=".28"
          stroke-width="3" stroke-dasharray="2 12"/>
  <text x="240" y="315" text-anchor="middle" dominant-baseline="middle"
        font-family="monospace" font-size="180" font-weight="700" fill="url(#g)">SG</text>
</svg>
`)}`;

function loadPortraitImage() {
  return new Promise((resolve) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => {
      const fallback = new Image();
      fallback.onload = () => resolve(fallback);
      fallback.src = FALLBACK_PORTRAIT;
    };

    image.src = assetUrl(PROFILE_IMAGE);
  });
}

function parseRgb(rawColor) {
  const match = rawColor.match(/(\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return [244, 234, 187];
  return match.slice(1, 4).map(Number);
}

function readableColor(rawColor) {
  const match = rawColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return 'rgb(244, 234, 187)';

  let [r, g, b] = match.slice(1, 4).map(Number);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

  if (luminance < 70) {
    const blend = 0.5;
    r = Math.round(r * (1 - blend) + 244 * blend);
    g = Math.round(g * (1 - blend) + 234 * blend);
    b = Math.round(b * (1 - blend) + 187 * blend);
  }

  return `rgb(${r}, ${g}, ${b})`;
}

function makeRoundedRectPath(rect, radius) {
  const path = new Path2D();
  const { left, top, right, bottom } = rect;
  const corner = Math.min(radius, rect.width / 2, rect.height / 2);

  path.moveTo(left + corner, top);
  path.lineTo(right - corner, top);
  path.arcTo(right, top, right, top + corner, corner);
  path.lineTo(right, bottom - corner);
  path.arcTo(right, bottom, right - corner, bottom, corner);
  path.lineTo(left + corner, bottom);
  path.arcTo(left, bottom, left, bottom - corner, corner);
  path.lineTo(left, top + corner);
  path.arcTo(left, top, left + corner, top, corner);
  path.closePath();

  return path;
}

function getElementColor(element) {
  if (element instanceof SVGElement) {
    const fills = [];

    element.querySelectorAll('path, circle, ellipse, rect, polygon').forEach((node) => {
      const fill = getComputedStyle(node).fill;
      if (fill && fill !== 'none' && fill !== 'rgba(0, 0, 0, 0)') fills.push(fill);
    });

    if (fills.length) {
      return readableColor(fills[Math.floor(Math.random() * fills.length)]);
    }
  } else {
    const style = getComputedStyle(element);
    if (element.tagName.toLowerCase() === 'button' && style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      return readableColor(style.backgroundColor);
    }
    if (style.color) return readableColor(style.color);
  }

  return 'rgb(244, 234, 187)';
}

function collectSources() {
  const sources = [];

  const addSource = (element) => {
    if (!element) return;

    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return;

    const rect = element.getBoundingClientRect();
    const { left, top, width, height } = rect;

    if (width < 4 || height < 4) return;
    if (left + width < 0 || top + height < 0 || left > window.innerWidth || top > window.innerHeight) {
      return;
    }

    const color = getElementColor(element);
    sources.push({
      left,
      top,
      width,
      height,
      color,
      rgb: parseRgb(color),
    });
  };

  document.querySelectorAll('.header-btn .nav-key').forEach(addSource);
  addSource(document.querySelector('.line-1'));
  SVG_SOURCE_SELECTORS.forEach((selector) => addSource(document.querySelector(selector)));

  if (!sources.length) {
    sources.push({
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
      color: 'rgb(244, 234, 187)',
      rgb: [244, 234, 187],
    });
  }

  return sources;
}

function sampleImage(image, width, height) {
  const naturalWidth = image.naturalWidth || image.width || 1;
  const naturalHeight = image.naturalHeight || image.height || 1;
  const scale = Math.max(width / naturalWidth, height / naturalHeight);
  const drawWidth = naturalWidth * scale;
  const drawHeight = naturalHeight * scale;
  const offsetX = (width - drawWidth) / 2;
  const offsetY = (height - drawHeight) / 2;

  const columns = Math.max(34, Math.min(54, Math.round(width / 6.2)));
  const rows = Math.max(1, Math.round(columns * (drawHeight / drawWidth)));

  const sampler = document.createElement('canvas');
  sampler.width = columns;
  sampler.height = rows;
  const samplerContext = sampler.getContext('2d', { willReadFrequently: true });

  samplerContext.clearRect(0, 0, columns, rows);
  samplerContext.imageSmoothingEnabled = true;
  samplerContext.imageSmoothingQuality = 'high';
  samplerContext.drawImage(image, 0, 0, columns, rows);

  const pixels = samplerContext.getImageData(0, 0, columns, rows).data;
  const cellWidth = drawWidth / columns;
  const cellHeight = drawHeight / rows;
  const samples = [];

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const index = (y * columns + x) * 4;
      const alpha = pixels[index + 3] / 255;

      if (alpha < 0.08) continue;

      samples.push({
        x: offsetX + (x + 0.5) * cellWidth,
        y: offsetY + (y + 0.5) * cellHeight,
        r: pixels[index],
        g: pixels[index + 1],
        b: pixels[index + 2],
        alpha,
        cellWidth,
        cellHeight,
        row: y,
        column: x,
      });
    }
  }

  return samples;
}

function createParticles(samples, anchorRect, sources, width, height) {
  return samples.map((sample) => {
    const source = sources[Math.floor(Math.random() * sources.length)];
    const normalizedX = sample.x / width;
    const normalizedY = sample.y / height;
    const waveOrder = normalizedX * 0.56 + normalizedY * 0.44;
    const tileSize = Math.max(2.4, Math.min(sample.cellWidth, sample.cellHeight) * 0.96);
    const targetRgb = [sample.r, sample.g, sample.b];
    const targetX = anchorRect.left + sample.x;
    const targetY = anchorRect.top + sample.y;
    const tileLeft = Math.round(targetX - sample.cellWidth / 2);
    const tileRight = Math.round(targetX + sample.cellWidth / 2);
    const tileTop = Math.round(targetY - sample.cellHeight / 2);
    const tileBottom = Math.round(targetY + sample.cellHeight / 2);

    const startX = source.left + Math.random() * source.width;
    const startY = source.top + Math.random() * source.height;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const distance = Math.hypot(dx, dy) || 1;
    const normalX = -dy / distance;
    const normalY = dx / distance;
    const curve = (Math.random() - 0.5) * Math.min(260, distance * 0.46);
    const naturalDuration = Math.min(1.9, Math.max(0.68, distance / (420 + Math.random() * 220)));
    const arrivalTime = 1.05 + waveOrder * 2.15 + Math.random() * 0.18;
    const duration = Math.min(naturalDuration, arrivalTime);

    return {
      targetX,
      targetY,
      targetRgb,
      tileSize,
      tileLeft,
      tileRight,
      tileTop,
      tileBottom,
      row: sample.row,
      column: sample.column,
      source,
      size: Math.max(1.8, tileSize * (0.45 + Math.random() * 0.42)),
      seed: Math.random() * Math.PI * 2,
      sparkle: Math.random(),
      state: 'waiting',
      waitUntil: Math.max(0, arrivalTime - duration),
      startX,
      startY,
      controlX: (startX + targetX) / 2 + normalX * curve,
      controlY: (startY + targetY) / 2 + normalY * curve,
      flightStart: 0,
      duration,
      arrivedAt: 0,
      progress: 0,
    };
  });
}

export default function DustPortrait({ onComplete }) {
  const anchorRef = useRef(null);
  const canvasRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const anchor = anchorRef.current;
    if (!canvas || !anchor) return undefined;

    const context = canvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let disposed = false;
    let image = null;
    let imageDrawRect = null;
    let portraitRect = null;
    let portraitClip = null;
    let particles = [];
    let animationFrame = 0;
    let resizeFrame = 0;
    let startTime = null;
    let remainingToSettle = 0;
    let finished = false;
    let revealScheduled = false;
    let revealTimer = 0;
    let completeTimer = 0;
    let viewportWidth = 0;
    let viewportHeight = 0;
    let listeningForResize = false;

    const clearTimers = () => {
      clearTimeout(revealTimer);
      clearTimeout(completeTimer);
    };

    const notifyComplete = () => {
      if (disposed) return;
      onCompleteRef.current?.();
    };

    const beginReveal = () => {
      if (disposed || finished) return;
      finished = true;
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      setRevealed(true);
      completeTimer = window.setTimeout(notifyComplete, REVEAL_COMMIT_MS);
    };

    const scheduleReveal = () => {
      if (revealScheduled || finished) return;
      revealScheduled = true;
      revealTimer = window.setTimeout(beginReveal, MOSAIC_HOLD_MS);
    };

    const drawFlyingParticle = (particle, progress, elapsed) => {
      const eased = 1 - (1 - progress) ** 3;
      const turbulence = (1 - progress) * (1 - progress) * 1.1;
      const wobbleX = Math.sin(elapsed * 1.8 + particle.seed) * turbulence;
      const wobbleY = Math.cos(elapsed * 1.4 + particle.seed * 1.7) * turbulence;

      const rawMix = Math.max(0, Math.min(1, (progress - 0.18) / 0.54));
      const colorMix = rawMix * rawMix * (3 - 2 * rawMix);
      const [sourceR, sourceG, sourceB] = particle.source.rgb;
      const [targetR, targetG, targetB] = particle.targetRgb;
      const r = Math.round(sourceR + (targetR - sourceR) * colorMix);
      const g = Math.round(sourceG + (targetG - sourceG) * colorMix);
      const b = Math.round(sourceB + (targetB - sourceB) * colorMix);
      const fill = `rgb(${r}, ${g}, ${b})`;

      const approach = Math.max(0, (progress - 0.78) / 0.22);
      const size = particle.size + (particle.tileSize - particle.size) * approach;

      const inverse = 1 - eased;
      const x =
        inverse * inverse * particle.startX +
        2 * inverse * eased * particle.controlX +
        eased * eased * particle.targetX +
        wobbleX;
      const y =
        inverse * inverse * particle.startY +
        2 * inverse * eased * particle.controlY +
        eased * eased * particle.targetY +
        wobbleY;

      const halfSize = size / 2;
      const touchesPortrait =
        portraitRect &&
        x + halfSize >= portraitRect.left &&
        x - halfSize <= portraitRect.right &&
        y + halfSize >= portraitRect.top &&
        y - halfSize <= portraitRect.bottom;

      if (touchesPortrait) {
        context.save();
        context.clip(portraitClip);
      }

      context.fillStyle = fill;

      // Crisp stepped trail behind the pixel.
      for (let step = FLIGHT_TRAIL_STEPS; step >= 1; step -= 1) {
        const trailProgress = progress - step * 0.034;
        if (trailProgress <= 0) continue;

        const trailEased = 1 - (1 - trailProgress) ** 3;
        const trailInverse = 1 - trailEased;
        const trailX =
          trailInverse * trailInverse * particle.startX +
          2 * trailInverse * trailEased * particle.controlX +
          trailEased * trailEased * particle.targetX;
        const trailY =
          trailInverse * trailInverse * particle.startY +
          2 * trailInverse * trailEased * particle.controlY +
          trailEased * trailEased * particle.targetY;
        const ghostSize = Math.max(1.4, size * (1 - step * 0.12));
        const ghostAlpha = 0.05 + (1 - step / (FLIGHT_TRAIL_STEPS + 1)) * 0.28;

        context.globalAlpha = ghostAlpha;
        context.fillRect(
          Math.round(trailX - ghostSize / 2),
          Math.round(trailY - ghostSize / 2),
          Math.max(1, Math.round(ghostSize)),
          Math.max(1, Math.round(ghostSize)),
        );
      }

      context.globalAlpha = 1;
      const px = Math.round(x - size / 2);
      const py = Math.round(y - size / 2);
      const pixelSize = Math.max(1, Math.round(size));
      context.fillRect(px, py, pixelSize, pixelSize);

      if (particle.sparkle > 0.78) {
        context.fillStyle = 'rgba(255, 248, 220, .82)';
        const glint = Math.max(1, Math.round(size * 0.28));
        context.fillRect(Math.round(x - glint / 2), Math.round(y - glint / 2), glint, glint);
      }

      if (touchesPortrait) context.restore();
    };

    const drawMosaic = (elapsed) => {
      if (!image || !imageDrawRect || !portraitClip) return;

      // Reveal the real, full-resolution photo through the landed tile windows.
      const tileClip = new Path2D();
      let hasTiles = false;
      let hasRun = false;
      let runRow = -1;
      let runLeft = 0;
      let runTop = 0;
      let runRight = 0;
      let runBottom = 0;

      const flushRun = () => {
        if (!hasRun) return;
        tileClip.rect(runLeft, runTop, Math.max(1, runRight - runLeft), Math.max(1, runBottom - runTop));
        hasRun = false;
      };

      for (const particle of particles) {
        if (particle.state !== 'settled') continue;

        if (
          hasRun &&
          particle.row === runRow &&
          particle.tileLeft === runRight &&
          particle.tileTop === runTop &&
          particle.tileBottom === runBottom
        ) {
          runRight = particle.tileRight;
        } else {
          flushRun();
          runRow = particle.row;
          runLeft = particle.tileLeft;
          runTop = particle.tileTop;
          runRight = particle.tileRight;
          runBottom = particle.tileBottom;
          hasRun = true;
        }
        hasTiles = true;
      }
      flushRun();

      if (!hasTiles) return;

      context.save();
      context.clip(portraitClip);
      context.clip(tileClip);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, imageDrawRect.x, imageDrawRect.y, imageDrawRect.width, imageDrawRect.height);

      // Gentle warm flash inside each newly landed tile.
      for (const particle of particles) {
        if (particle.state !== 'settled') continue;
        const age = elapsed - particle.arrivedAt;
        if (age >= POP_DURATION) continue;

        const t = Math.max(0, age) / POP_DURATION;
        const easedPop = 1 - (1 - t) ** 3;
        const width = Math.max(1, particle.tileRight - particle.tileLeft);
        const height = Math.max(1, particle.tileBottom - particle.tileTop);

        context.globalAlpha = (1 - easedPop) * 0.34;
        context.fillStyle = '#FFF4D6';
        context.fillRect(particle.tileLeft, particle.tileTop, width, height);
      }
      context.restore();
      context.globalAlpha = 1;
    };

    const animate = (now) => {
      if (disposed || finished) return;
      if (startTime === null) startTime = now;

      const elapsed = (now - startTime) / 1000;
      context.clearRect(0, 0, viewportWidth, viewportHeight);

      for (const particle of particles) {
        if (particle.state === 'waiting') {
          if (elapsed < particle.waitUntil) continue;
          particle.flightStart = particle.waitUntil;
          particle.state = 'flying';
        }

        if (particle.state === 'flying') {
          const progress = (elapsed - particle.flightStart) / particle.duration;

          if (progress < 1) {
            particle.progress = Math.max(0, progress);
            continue;
          }

          particle.state = 'settled';
          particle.arrivedAt = particle.flightStart + particle.duration;
          remainingToSettle -= 1;
        }
      }

      drawMosaic(elapsed);

      for (const particle of particles) {
        if (particle.state === 'flying') {
          drawFlyingParticle(particle, particle.progress, elapsed);
        }
      }

      if (remainingToSettle <= 0) scheduleReveal();
      if (!finished) animationFrame = requestAnimationFrame(animate);
    };

    const setup = () => {
      if (disposed || !image || finished) return;

      cancelAnimationFrame(animationFrame);
      clearTimers();
      revealScheduled = false;

      viewportWidth = window.innerWidth;
      viewportHeight = window.innerHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(viewportWidth * dpr);
      canvas.height = Math.round(viewportHeight * dpr);
      canvas.style.width = `${viewportWidth}px`;
      canvas.style.height = `${viewportHeight}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, viewportWidth, viewportHeight);

      const rect = anchor.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      portraitRect = rect;
      const cornerRadius = Number.parseFloat(getComputedStyle(anchor).borderTopLeftRadius);
      portraitClip = makeRoundedRectPath(rect, cornerRadius);

      if (reducedMotion) {
        finished = true;
        setRevealed(true);
        notifyComplete();
        return;
      }

      const naturalWidth = image.naturalWidth || image.width || 1;
      const naturalHeight = image.naturalHeight || image.height || 1;
      const imageScale = Math.max(rect.width / naturalWidth, rect.height / naturalHeight);
      const imageWidth = naturalWidth * imageScale;
      const imageHeight = naturalHeight * imageScale;

      imageDrawRect = {
        x: rect.left + (rect.width - imageWidth) / 2,
        y: rect.top + (rect.height - imageHeight) / 2,
        width: imageWidth,
        height: imageHeight,
      };

      const sources = collectSources();
      const samples = sampleImage(image, rect.width, rect.height);
      particles = createParticles(samples, rect, sources, rect.width, rect.height);
      remainingToSettle = particles.length;
      startTime = null;

      if (particles.length === 0) {
        finished = true;
        setRevealed(true);
        notifyComplete();
        return;
      }

      animationFrame = requestAnimationFrame(animate);
    };

    const handleResize = () => {
      if (window.innerWidth === viewportWidth && window.innerHeight === viewportHeight) return;
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        if (!finished) setup();
      });
    };

    loadPortraitImage().then((loadedImage) => {
      if (disposed) return;
      image = loadedImage;
      setup();
      window.addEventListener('resize', handleResize);
      listeningForResize = true;
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      cancelAnimationFrame(resizeFrame);
      clearTimers();
      if (listeningForResize) window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <>
      <div className={`dust-portrait${revealed ? ' is-revealed' : ''}`} ref={anchorRef}>
        <img
          className="dust-photo"
          src={assetUrl(PROFILE_IMAGE)}
          alt="Samir Ghimire"
          draggable="false"
          onError={(event) => {
            const photo = event.currentTarget;
            if (photo.dataset.fallback === 'true') return;
            photo.dataset.fallback = 'true';
            photo.src = FALLBACK_PORTRAIT;
          }}
        />
      </div>
      <canvas
        className={`dust-canvas${revealed ? ' is-faded' : ''}`}
        ref={canvasRef}
        aria-hidden="true"
      />
    </>
  );
}
