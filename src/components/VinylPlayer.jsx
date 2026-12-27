 import { useEffect, useRef } from 'react';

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

export default function VinylPlayer({ ref, svg = '', visible = false, playing = false }) {
  const boxRef = useRef(null);

  const setBoxRef = (node) => {
    boxRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  useEffect(() => {
    if (!svg || !boxRef.current) return;
    setupPlayer(boxRef.current);
  }, [svg]);

  return (
    <div
      id="player"
      ref={setBoxRef}
      className={`${visible ? 'is-visible' : ''}${playing ? ' playing' : ''}`.trim()}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
