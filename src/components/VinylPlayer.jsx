import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../lib/assets.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function rotatePart(part, centerX, centerY, tilt, className) {
  if (!part || part.getAttribute('data-rotated') === 'true') return;

  part.setAttribute('data-rotated', 'true');
  part.setAttribute('transform', `translate(${centerX} ${centerY}) scale(1 ${tilt})`);

  const mover = document.createElementNS(SVG_NS, 'g');
  mover.setAttribute('class', className);

  const holder = document.createElementNS(SVG_NS, 'g');
  holder.setAttribute(
    'transform',
    `scale(1 ${1 / tilt}) translate(${-centerX} ${-centerY})`,
  );

  while (part.firstChild) {
    holder.appendChild(part.firstChild);
  }

  mover.appendChild(holder);
  part.appendChild(mover);
}

function setupPlayer(box) {
  rotatePart(box.querySelector('#record'), 289.3, 313, 0.36, 'spin');
  rotatePart(box.querySelector('#tonearm'), 347, 296, 0.8, 'swing');
}

export default function VinylPlayer() {
  const boxRef = useRef(null);
  const [svg, setSvg] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    fetch(assetUrl('assets/vynl/player-grouped.svg'), { signal: controller.signal })
      .then((response) => response.text())
      .then((text) => setSvg(text))
      .catch((error) => {
        if (error.name !== 'AbortError') console.error(error);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!svg || !boxRef.current) return undefined;

    setupPlayer(boxRef.current);

    const timer = setTimeout(() => {
      boxRef.current?.classList.add('playing');
    }, 200);

    return () => clearTimeout(timer);
  }, [svg]);

  return <div id="player" ref={boxRef} dangerouslySetInnerHTML={{ __html: svg }} />;
}
