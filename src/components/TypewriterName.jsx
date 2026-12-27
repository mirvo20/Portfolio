import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../lib/assets.js';
import { runGramophoneMorph } from '../lib/morph.js';
import VinylPlayer from './VinylPlayer.jsx';

const SVG_NS = 'http://www.w3.org/2000/svg';
const NAME = 'I am Samir Ghimire';
const TAGLINE = 'CTO and software engineer.';
const REVEAL_DELAY = 100;
const DRAW_BUDGET = 1800;
const DRAW_WEIGHT = 0.5;
const MIN_STROKE_DURATION = 8;
const MAX_STROKE_DURATION = 400;
const TYPE_DELAY = 200;
const CHAR_INTERVAL = 80;
const TAGLINE_DELAY = 420;
const TAGLINE_INTERVAL = 26;
const SENTENCE_PAUSE = 180;
const PRESS_DURATION = 80;
const MORPH_DELAY = 650;
const REDUCED_MOTION_HOLD = 350;

function DotCursor() {
  return (
    <span className="dot-cursor" aria-hidden="true">
      <span className="dot">.</span>
      <span className="dot">.</span>
      <span className="dot">.</span>
    </span>
  );
}

function TypedTagline({ value }) {
  if (!value) return null;

  return (
    <>
      {value}
      <DotCursor />
    </>
  );
}

const DRAW_GROUP_ORDER = [
  'body-shell',
  'left-window',
  'right-window',
  'keyboard-frame',
  'left-carriage',
  'right-carriage',
  'left-knob',
  'right-knob',
  'paper-bail',
  'left-platen',
  'right-platen',
  'type-basket',
  'keys',
  'spacebar',
];

// Key-cap positions in the typewriter SVG's 600x600 viewBox coordinates.
const KEY_WIDTH = 23.5;
const KEY_HEIGHT = 19;
const KEY_PRESS_DEPTH = 45; // 4.5 viewBox units in the artwork's local coordinates

const KEY_ROWS = [
  {
    y: 368,
    xs: [184.5, 210, 235.5, 261, 286.5, 312, 337.5, 363.5, 389, 414.5],
    labels: ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  },
  {
    y: 386.5,
    xs: [167.5, 193.2, 218.8, 244.5, 270.2, 295.8, 321.5, 347.2, 372.8, 398.5, 424.2],
    labels: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"],
  },
  {
    y: 407,
    xs: [169.2, 195.4, 221.6, 247.8, 274, 300.2, 326.4, 352.6, 378.8, 405, 431.2],
    labels: ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', '?'],
  },
  {
    y: 427,
    xs: [181, 211, 240, 270, 300, 329, 358, 388, 417, 446],
    labels: ['shift', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  },
];

const KEY_MAP = new Map();
KEY_ROWS.forEach((row, rowIndex) => {
  row.labels.forEach((label, columnIndex) => {
    if (!KEY_MAP.has(label)) KEY_MAP.set(label, `${rowIndex}-${columnIndex}`);
  });
});
const SHIFT_KEY = '3-0';

function createSvgElement(tag, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([name, value]) => {
    element.setAttribute(name, value);
  });
  return element;
}

function prepareLineDraw(svg) {
  const artwork = svg.querySelector('#artwork');
  if (!artwork) return null;

  const groupRank = new Map(DRAW_GROUP_ORDER.map((id, index) => [id, index]));
  const items = [...artwork.querySelectorAll('path')].map((path, index) => {
    const bbox = path.getBBox();
    const length = Math.max(1, path.getTotalLength());
    const group = path.closest('g[id]')?.id ?? '';

    return {
      path,
      index,
      length,
      group,
      cx: bbox.x + bbox.width / 2,
      cy: bbox.y + bbox.height / 2,
    };
  });

  if (!items.length) return null;

  items.sort((a, b) => {
    const rankA = groupRank.get(a.group) ?? DRAW_GROUP_ORDER.length;
    const rankB = groupRank.get(b.group) ?? DRAW_GROUP_ORDER.length;
    if (rankA !== rankB) return rankA - rankB;

    // The keyboard's shared detail path spans the whole keyboard; draw it
    // after the individual keycaps so the keys appear one row at a time.
    if (a.group === 'keys' && b.group === 'keys') {
      const detailA = a.length > 30000 ? 1 : 0;
      const detailB = b.length > 30000 ? 1 : 0;
      if (detailA !== detailB) return detailA - detailB;
    }

    // Artwork-local Y is flipped: larger local Y is higher on screen.
    const rowA = Math.round(a.cy / 140);
    const rowB = Math.round(b.cy / 140);
    if (rowA !== rowB) return rowB - rowA;
    if (Math.abs(a.cx - b.cx) > 1) return a.cx - b.cx;
    return a.index - b.index;
  });

  const weights = items.map((item) => Math.pow(item.length, DRAW_WEIGHT));
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const durations = weights.map((weight) =>
    Math.min(
      MAX_STROKE_DURATION,
      Math.max(MIN_STROKE_DURATION, (DRAW_BUDGET * weight) / weightSum),
    ),
  );
  const totalDuration = durations.reduce((sum, duration) => sum + duration, 0);

  items.forEach(({ path, length }) => {
    path.style.transition = 'none';
    path.style.strokeDasharray = `${length} ${length + 1}`;
    path.style.strokeDashoffset = String(length + 1);
  });

  let rafId = 0;
  let started = false;
  let disposed = false;

  const start = () => {
    if (started || disposed) return;
    started = true;

    // Commit the hidden dash state before scheduling the line draw.
    svg.getBoundingClientRect();

    let delay = 0;
    items.forEach(({ path }, index) => {
      const duration = durations[index];
      path.style.transition = `stroke-dashoffset ${duration}ms cubic-bezier(0.4, 0, 0.2, 1) ${delay}ms`;
      delay += duration * 0.7;
    });

    rafId = requestAnimationFrame(() => {
      if (disposed) return;
      items.forEach(({ path }) => {
        path.style.strokeDashoffset = '0';
      });
    });
  };

  return {
    start,
    totalDuration,
    cleanup() {
      disposed = true;
      cancelAnimationFrame(rafId);
      items.forEach(({ path }) => {
        path.style.removeProperty('transition');
        path.style.removeProperty('stroke-dasharray');
        path.style.removeProperty('stroke-dashoffset');
      });
    },
  };
}

function setupTypewriter(box) {
  const svg = box.querySelector('svg');
  if (!svg) return null;

  const keyboard = svg.querySelector('#keyboard');
  const keys = svg.querySelector('#keys');
  if (!keyboard || !keys) return null;

  const spacebar = svg.querySelector('#spacebar');
  const defs = createSvgElement('defs', { class: 'tw-key-defs' });
  keyboard.appendChild(defs);

  const overlays = new Map();

  KEY_ROWS.forEach((row, rowIndex) => {
    row.labels.forEach((label, columnIndex) => {
      const id = `${rowIndex}-${columnIndex}`;
      const cx = row.xs[columnIndex];
      const cy = row.y;

      // Artwork-local coordinates are 10x viewBox units and vertically flipped.
      const x = (cx - KEY_WIDTH / 2) * 10;
      const y = (600 - (cy + KEY_HEIGHT / 2)) * 10;
      const width = KEY_WIDTH * 10;
      const height = KEY_HEIGHT * 10;

      const clip = createSvgElement('clipPath', {
        id: `tw-key-clip-${id}`,
        clipPathUnits: 'userSpaceOnUse',
      });
      clip.appendChild(createSvgElement('rect', { x, y, width, height }));
      defs.appendChild(clip);

      const overlay = createSvgElement('g', {
        class: 'tw-key-overlay',
        'data-key': id,
        'clip-path': `url(#tw-key-clip-${id})`,
      });
      overlay.style.display = 'none';

      // Cover the resting key cell and redraw the real keys a little lower.
      const cover = createSvgElement('rect', { class: 'tw-key-cover', x, y, width, height });
      const movedKeys = createSvgElement('use', {
        class: 'tw-key-move',
        href: '#keys',
        transform: `translate(0 ${-KEY_PRESS_DEPTH})`,
      });

      overlay.appendChild(cover);
      overlay.appendChild(movedKeys);
      keyboard.appendChild(overlay);

      overlays.set(id, overlay);
    });
  });

  const timers = new Map();
  let spaceTimer = 0;

  const holdKey = (id) => {
    const overlay = overlays.get(id);
    if (!overlay) return;

    clearTimeout(timers.get(id));
    overlay.style.display = 'inline';
    timers.set(
      id,
      setTimeout(() => {
        overlay.style.display = 'none';
        timers.delete(id);
      }, PRESS_DURATION),
    );
  };

  const holdSpacebar = () => {
    if (!spacebar) return;

    clearTimeout(spaceTimer);
    spacebar.setAttribute('transform', `translate(0 ${-KEY_PRESS_DEPTH})`);
    spaceTimer = setTimeout(() => {
      spacebar.removeAttribute('transform');
    }, PRESS_DURATION);
  };

  const pressCharacter = (char) => {
    if (char === ' ') {
      holdSpacebar();
      return;
    }

    const lower = char.toLowerCase();
    const keyId = KEY_MAP.get(lower);
    if (!keyId) return;

    if (char !== lower) holdKey(SHIFT_KEY);
    holdKey(keyId);
  };

  return {
    pressCharacter,
    cleanup() {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      clearTimeout(spaceTimer);
      if (spacebar) spacebar.removeAttribute('transform');
      overlays.forEach((overlay) => overlay.remove());
      defs.remove();
    },
  };
}

export default function TypewriterName({ active = false, onIntroComplete }) {
  const stageRef = useRef(null);
  const playerRef = useRef(null);
  const canvasRef = useRef(null);
  const onIntroCompleteRef = useRef(onIntroComplete);
  const [typewriterSvg, setTypewriterSvg] = useState('');
  const [playerSvg, setPlayerSvg] = useState('');
  const [typed, setTyped] = useState('');
  const [tagline, setTagline] = useState('');
  const [stageVisible, setStageVisible] = useState(false);
  const [typewriterGone, setTypewriterGone] = useState(false);
  const [playerVisible, setPlayerVisible] = useState(false);
  const [playerPlaying, setPlayerPlaying] = useState(false);

  useEffect(() => {
    onIntroCompleteRef.current = onIntroComplete;
  }, [onIntroComplete]);

  useEffect(() => {
    const controller = new AbortController();

    const loadSvg = (path) =>
      fetch(assetUrl(path), { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error(`Could not load ${path}`);
          return response.text();
        })
        .catch((error) => {
          if (error.name !== 'AbortError') console.error(error);
          return '';
        });

    loadSvg('assets/typewriter/typewriter.svg').then(setTypewriterSvg);
    loadSvg('assets/vynl/player-grouped.svg').then(setPlayerSvg);

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!active || !typewriterSvg || !playerSvg) return undefined;

    const stage = stageRef.current;
    const player = playerRef.current;
    const canvas = canvasRef.current;
    if (!stage || !player || !canvas) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setStageVisible(true);
      setTyped(NAME);
      setTagline(TAGLINE);
      const timer = window.setTimeout(() => {
        setTypewriterGone(true);
        setPlayerVisible(true);
        setPlayerPlaying(true);
        onIntroCompleteRef.current?.();
      }, REDUCED_MOTION_HOLD);
      return () => clearTimeout(timer);
    }

    const typewriter = setupTypewriter(stage);
    if (!typewriter) return undefined;

    const svgElement = stage.querySelector('svg');
    const draw = svgElement ? prepareLineDraw(svgElement) : null;
    setStageVisible(true);

    let charIndex = 0;
    let taglineIndex = 0;
    let morphRun = null;
    const timers = new Set();

    const later = (callback, delay) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
      return timer;
    };

    const revealPlayerDirectly = () => {
      setTypewriterGone(true);
      setPlayerVisible(true);
      setPlayerPlaying(true);
      later(() => onIntroCompleteRef.current?.(), 420);
    };

    const startMorph = () => {
      const typewriterElement = stage.querySelector('svg');
      const playerElement = playerRef.current;

      if (!typewriterElement || !playerElement) {
        revealPlayerDirectly();
        return;
      }

      const typewriterRect = typewriterElement.getBoundingClientRect();
      const playerRect = playerElement.getBoundingClientRect();
      if (!typewriterRect.width || !typewriterRect.height || !playerRect.width) {
        revealPlayerDirectly();
        return;
      }

      const run = { aborted: false };
      morphRun = run;

      runGramophoneMorph({
        typewriterSvg,
        typewriterRect,
        playerSvg,
        playerRect,
        canvas,
        run,
        onTypewriterHidden: () => setTypewriterGone(true),
        onRevealPlayer: () => {
          setPlayerVisible(true);
          setPlayerPlaying(true);
        },
      })
        .then((completed) => {
          if (morphRun !== run) return;
          morphRun = null;
          if (!completed && !run.aborted) revealPlayerDirectly();
          else if (completed) onIntroCompleteRef.current?.();
        })
        .catch((error) => {
          console.error(error);
          if (morphRun !== run) return;
          morphRun = null;
          if (!run.aborted) revealPlayerDirectly();
        });
    };

    const typeNext = () => {
      const char = NAME[charIndex];
      if (char === undefined) return;

      setTyped(NAME.slice(0, charIndex + 1));
      typewriter.pressCharacter(char);
      charIndex += 1;

      if (charIndex < NAME.length) {
        later(typeNext, CHAR_INTERVAL);
      } else {
        later(typeTaglineNext, TAGLINE_DELAY);
      }
    };

    const typeTaglineNext = () => {
      const char = TAGLINE[taglineIndex];
      if (char === undefined) {
        later(startMorph, MORPH_DELAY);
        return;
      }

      setTagline(TAGLINE.slice(0, taglineIndex + 1));
      typewriter.pressCharacter(char);
      taglineIndex += 1;

      if (taglineIndex < TAGLINE.length) {
        const pause = '.,;'.includes(char) ? SENTENCE_PAUSE : 0;
        later(typeTaglineNext, TAGLINE_INTERVAL + pause);
      } else {
        later(startMorph, MORPH_DELAY);
      }
    };

    const beginTyping = () => {
      typeNext();
    };

    later(() => {
      if (draw) {
        draw.start();
        later(beginTyping, draw.totalDuration + TYPE_DELAY);
      } else {
        beginTyping();
      }
    }, REVEAL_DELAY);

    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      if (morphRun) {
        morphRun.aborted = true;
        morphRun = null;
      }
      typewriter.cleanup();
      draw?.cleanup();
    };
  }, [active, typewriterSvg, playerSvg]);

  if (!active) return null;

  return (
    <div className="hero">
      <div className="hero-copy">
        <p className={`line-1${typed ? ' is-visible' : ''}`} aria-label={NAME}>
          <span className="typewriter-txt" aria-hidden="true">
            {typed}
            {!tagline && <DotCursor />}
          </span>
        </p>
        <p className={`line-2${tagline ? ' is-visible' : ''}`} aria-label={TAGLINE}>
          <span className="line-2-sizer" aria-hidden="true">
            {TAGLINE}
          </span>
          <span className="line-2-typed" aria-hidden="true">
            <TypedTagline value={tagline} />
          </span>
        </p>
      </div>
      <div className="hero-scene">
        <div
          className={`typewriter-stage${stageVisible ? ' is-visible' : ''}${typewriterGone ? ' is-gone' : ''}`}
          ref={stageRef}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: typewriterSvg }}
        />
        <VinylPlayer
          ref={playerRef}
          svg={playerSvg}
          visible={playerVisible}
          playing={playerPlaying}
        />
      </div>
      <canvas ref={canvasRef} className="morph-canvas" aria-hidden="true" />
    </div>
  );
}
