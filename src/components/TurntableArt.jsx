import { useMemo } from 'react';
import turntableSvg from '../assets/turntable.svg?raw';
import { getPlayerDoodleMarkup, getPlayerGrooveMarkup } from '../lib/recordDoodles.js';

/**
 * Minimal inline turntable. The SVG's SMIL animations are parked on
 * `begin="indefinite"`, so the record stays still until `playing` becomes true
 * and the page starts the spin + tonearm drop with `beginElement()`.
 */
export default function TurntableArt({
  accent,
  doodleIndex = 0,
  playing = false,
  returning = false,
  rootRef,
}) {
  const svg = useMemo(() => {
    const parsedSvg = new DOMParser().parseFromString(turntableSvg, 'image/svg+xml');
    const record = parsedSvg.querySelector('#tt-record');
    const platterRim = parsedSvg.querySelector('#tt-platter-rim');
    const label = parsedSvg.querySelector('#tt-label');
    if (!record || !platterRim || !platterRim.parentNode || !label) {
      throw new Error('Turntable SVG is missing its record, platter rim, or label.');
    }

    const recordLayer = parsedSvg.createElementNS(parsedSvg.documentElement.namespaceURI, 'g');
    const disc = parsedSvg.createElementNS(parsedSvg.documentElement.namespaceURI, 'ellipse');
    disc.setAttribute('cx', '62.8');
    disc.setAttribute('cy', '54');
    disc.setAttribute('rx', '35');
    disc.setAttribute('ry', '19');
    disc.setAttribute('fill', '#15161a');
    record.appendChild(disc);
    recordLayer.appendChild(record);
    platterRim.parentNode.insertBefore(recordLayer, platterRim.nextSibling);
    label.setAttribute('transform', 'translate(62.8 54) scale(.43) translate(-62.8 -54)');
    return new XMLSerializer().serializeToString(parsedSvg.documentElement).replace(
      '<animateTransform id="tt-anim-marks"',
      `${getPlayerGrooveMarkup()}${getPlayerDoodleMarkup(doodleIndex)}<animateTransform id="tt-anim-marks"`,
    );
  }, [doodleIndex]);

  return (
    <div
      ref={rootRef}
      className={`turntable-art${playing ? ' is-playing' : ' is-empty'}${returning ? ' is-returning' : ''}`}
      style={accent ? { '--tt-accent': accent } : undefined}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
