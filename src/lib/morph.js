const REVEAL_AT = 1680;
const FADE_START = 1720;
const FADE_END = 2180;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (start, end, amount) => start + (end - start) * amount;
const smoothstep = (edge0, edge1, value) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function mulberry32(seed) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeSvg(svgText, width, height, extraStyle) {
  return svgText.replace(/<svg\b([^>]*)>/i, (match, attributes) => {
    const cleaned = attributes
      .replace(/\swidth\s*=\s*"[^"]*"/i, '')
      .replace(/\sheight\s*=\s*"[^"]*"/i, '');
    return `<svg${cleaned} width="${width}" height="${height}">${extraStyle}`;
  });
}

async function rasterizeSvg(svgText, width, height, extraStyle = '') {
  const pixelWidth = Math.max(2, Math.round(width));
  const pixelHeight = Math.max(2, Math.round(height));
  const markup = normalizeSvg(svgText, pixelWidth, pixelHeight, extraStyle);
  const url = URL.createObjectURL(
    new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }),
  );

  try {
    const image = new Image();
    image.decoding = 'async';

    await new Promise((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error('SVG rasterization timed out')),
        4000,
      );

      image.onload = () => {
        clearTimeout(timer);
        resolve();
      };
      image.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Could not rasterize SVG for morph'));
      };
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, pixelWidth, pixelHeight);

    return { canvas, width: pixelWidth, height: pixelHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function sampleRaster(raster, cellSize, minimumCoverage) {
  const { canvas, width, height } = raster;
  const data = canvas
    .getContext('2d', { willReadFrequently: true })
    .getImageData(0, 0, width, height).data;
  const samples = [];
  const cell = Math.max(1, cellSize);

  for (let cellY = 0; cellY < height; cellY += cell) {
    const yStart = Math.floor(cellY);
    const yEnd = Math.min(height, Math.max(yStart + 1, Math.floor(cellY + cell)));

    for (let cellX = 0; cellX < width; cellX += cell) {
      const xStart = Math.floor(cellX);
      const xEnd = Math.min(width, Math.max(xStart + 1, Math.floor(cellX + cell)));

      let red = 0;
      let green = 0;
      let blue = 0;
      let weight = 0;
      let maxAlpha = 0;

      for (let y = yStart; y < yEnd; y += 1) {
        for (let x = xStart; x < xEnd; x += 1) {
          const index = (y * width + x) * 4;
          const alpha = data[index + 3];
          if (alpha > maxAlpha) maxAlpha = alpha;

          if (alpha > 24) {
            red += data[index] * alpha;
            green += data[index + 1] * alpha;
            blue += data[index + 2] * alpha;
            weight += alpha;
          }
        }
      }

      const coverage = maxAlpha / 255;
      if (coverage < minimumCoverage || weight === 0) continue;

      samples.push({
        x: cellX + (xEnd - xStart) / 2,
        y: cellY + (yEnd - yStart) / 2,
        r: red / weight,
        g: green / weight,
        b: blue / weight,
        coverage,
      });
    }
  }

  return samples;
}

function toViewportSamples(samples, raster, rect) {
  const scaleX = rect.width / raster.width;
  const scaleY = rect.height / raster.height;

  return samples.map((sample) => ({
    ...sample,
    x: rect.left + sample.x * scaleX,
    y: rect.top + sample.y * scaleY,
  }));
}

function resample(samples, count, random) {
  if (samples.length === count) return samples.slice();

  if (samples.length > count) {
    const pool = samples.slice();
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const swapIndex = Math.floor(random() * (i + 1));
      [pool[i], pool[swapIndex]] = [pool[swapIndex], pool[i]];
    }
    return pool.slice(0, count);
  }

  const result = [];
  for (let i = 0; i < count; i += 1) {
    result.push(samples[i % samples.length]);
  }
  return result;
}

function average(values) {
  if (!values.length) return 0;
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

function sortByAngle(samples, centerX, centerY) {
  return samples.sort(
    (a, b) =>
      Math.atan2(a.y - centerY, a.x - centerX) -
      Math.atan2(b.y - centerY, b.x - centerX),
  );
}

function buildParticles(starts, targets, random) {
  sortByAngle(starts, average(starts.map((p) => p.x)), average(starts.map((p) => p.y)));
  sortByAngle(targets, average(targets.map((p) => p.x)), average(targets.map((p) => p.y)));

  const count = Math.min(starts.length, targets.length);
  const particles = [];

  for (let i = 0; i < count; i += 1) {
    const start = starts[i];
    const target = targets[i];
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const distance = Math.hypot(dx, dy) || 1;
    const normalX = -dy / distance;
    const normalY = dx / distance;
    const swirl = (random() - 0.32) * Math.min(210, 50 + distance * 0.95);

    particles.push({
      sx: start.x,
      sy: start.y,
      cx: (start.x + target.x) / 2 + normalX * swirl,
      cy: (start.y + target.y) / 2 + normalY * swirl - (10 + random() * 26),
      tx: target.x,
      ty: target.y,
      sr: start.r,
      sg: start.g,
      sb: start.b,
      tr: target.r,
      tg: target.g,
      tb: target.b,
      delay: random() * 240,
      duration: 1050 + random() * 420,
      startSize: Math.max(1.7, 1.3 + start.coverage * 1.3) + random() * 0.6,
      endSize: Math.max(2.1, 2.0 + target.coverage * 1.7) + random() * 0.8,
      seed: random() * Math.PI * 2,
      wobble: 3 + random() * 7,
    });
  }

  return particles;
}

function quadraticPoint(sx, sy, cx, cy, tx, ty, t) {
  const inverse = 1 - t;
  return [
    inverse * inverse * sx + 2 * inverse * t * cx + t * t * tx,
    inverse * inverse * sy + 2 * inverse * t * cy + t * t * ty,
  ];
}

/**
 * Dissolves the typewriter into dust and reassembles the same pixels as the
 * gramophone. Resolves true once the hand-off to the live SVG is done, or false
 * when the run was aborted.
 */
export async function runGramophoneMorph({
  typewriterSvg,
  typewriterRect,
  playerSvg,
  playerRect,
  canvas,
  run,
  onTypewriterHidden,
  onRevealPlayer,
}) {
  const [typewriterRaster, playerRaster] = await Promise.all([
    rasterizeSvg(
      typewriterSvg,
      typewriterRect.width,
      typewriterRect.height,
      '<style>#artwork{stroke-width:9}</style>',
    ),
    rasterizeSvg(playerSvg, playerRect.width, playerRect.height),
  ]);

  if (run.aborted) return false;

  const random = mulberry32((Date.now() ^ 0x9e3779b9) >>> 0);
  const typewriterCell = clamp(
    Math.max(typewriterRect.width, typewriterRect.height) / 140,
    1.2,
    2.0,
  );
  const playerCell = clamp(
    Math.max(playerRect.width, playerRect.height) / 96,
    2.6,
    4.2,
  );

  const rawStarts = toViewportSamples(
    sampleRaster(typewriterRaster, typewriterCell, 0.18),
    typewriterRaster,
    typewriterRect,
  );
  const rawTargets = toViewportSamples(
    sampleRaster(playerRaster, playerCell, 0.3),
    playerRaster,
    playerRect,
  );

  if (rawStarts.length < 40 || rawTargets.length < 40) {
    throw new Error('Not enough pixels sampled for the morph');
  }

  const maxParticles = Math.round(clamp(typewriterRect.width * 13.5, 1500, 3200));
  const count = Math.max(
    600,
    Math.min(maxParticles, rawStarts.length, rawTargets.length),
  );
  const starts = resample(rawStarts, count, random);
  const targets = resample(rawTargets, count, random);
  const particles = buildParticles(starts, targets, random);

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(viewportWidth * pixelRatio);
  canvas.height = Math.round(viewportHeight * pixelRatio);
  canvas.style.width = `${viewportWidth}px`;
  canvas.style.height = `${viewportHeight}px`;

  const context = canvas.getContext('2d');
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, viewportWidth, viewportHeight);

  let animationFrame = 0;
  let startTime = null;
  let revealed = false;

  return new Promise((resolve) => {
    const stop = (completed) => {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.globalAlpha = 1;
      canvas.style.opacity = '0';
      resolve(completed);
    };

    const draw = (now) => {
      if (run.aborted) {
        stop(false);
        return;
      }

      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const globalFade = 1 - smoothstep(FADE_START, FADE_END, elapsed);

      context.clearRect(0, 0, viewportWidth, viewportHeight);

      if (elapsed >= REVEAL_AT && !revealed) {
        revealed = true;
        onRevealPlayer?.();
      }

      for (const particle of particles) {
        const local = elapsed - particle.delay;
        let x = particle.sx;
        let y = particle.sy;
        let size = particle.startSize;
        let red = particle.sr;
        let green = particle.sg;
        let blue = particle.sb;

        if (local <= 0) {
          // Brief shimmer while the typewriter "charges" into dust.
          const charge = clamp(1 + local / 260, 0, 1);
          const pulse = Math.sin((elapsed + particle.seed * 90) * 0.018 + particle.seed);
          x += Math.cos(particle.seed) * charge * 1.3;
          y += Math.sin(particle.seed) * charge * 1.3;
          size = particle.startSize * (0.86 + (pulse * 0.5 + 0.5) * 0.32);
        } else {
          const raw = clamp(local / particle.duration, 0, 1);
          const eased = easeInOutCubic(raw);
          const [curveX, curveY] = quadraticPoint(
            particle.sx,
            particle.sy,
            particle.cx,
            particle.cy,
            particle.tx,
            particle.ty,
            eased,
          );
          const wobble = Math.sin(raw * Math.PI) * particle.wobble;
          x = curveX + Math.cos(particle.seed) * wobble;
          y = curveY + Math.sin(particle.seed) * wobble;

          const colorMix = smoothstep(0.12, 0.86, raw);
          red = lerp(particle.sr, particle.tr, colorMix);
          green = lerp(particle.sg, particle.tg, colorMix);
          blue = lerp(particle.sb, particle.tb, colorMix);
          size = lerp(
            particle.startSize,
            particle.endSize,
            smoothstep(0.45, 1, raw),
          );

          if (raw > 0.93) {
            const pop = (raw - 0.93) / 0.07;
            size *= 1 + Math.sin(pop * Math.PI) * 0.14;
          }

          if (raw > 0.04 && raw < 0.97) {
            const trailRaw = clamp(raw - 0.035, 0, 1);
            const trailEased = easeInOutCubic(trailRaw);
            const [trailX, trailY] = quadraticPoint(
              particle.sx,
              particle.sy,
              particle.cx,
              particle.cy,
              particle.tx,
              particle.ty,
              trailEased,
            );
            const trailSize = Math.max(1, Math.round(size * 0.8));
            context.globalAlpha = 0.2 * globalFade;
            context.fillStyle = `rgb(${red | 0}, ${green | 0}, ${blue | 0})`;
            context.fillRect(
              Math.round(trailX - trailSize / 2),
              Math.round(trailY - trailSize / 2),
              trailSize,
              trailSize,
            );
          }
        }

        const pixelSize = Math.max(1, Math.round(size));
        context.globalAlpha = globalFade;
        context.fillStyle = `rgb(${red | 0}, ${green | 0}, ${blue | 0})`;
        context.fillRect(
          Math.round(x - pixelSize / 2),
          Math.round(y - pixelSize / 2),
          pixelSize,
          pixelSize,
        );
      }

      if (elapsed >= FADE_END) {
        stop(true);
        return;
      }

      animationFrame = requestAnimationFrame(draw);
    };

    // First frame lands on screen before the live typewriter is hidden, so the
    // hand-off from SVG to dust has no visible gap.
    canvas.style.opacity = '1';
    draw(performance.now());
    if (!run.aborted) onTypewriterHidden?.();
  });
}
