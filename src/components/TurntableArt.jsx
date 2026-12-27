import turntableSvg from '../assets/turntable.svg?raw';

/**
 * Minimal inline turntable. The SVG's SMIL animations are parked on
 * `begin="indefinite"`, so the record stays still until `playing` becomes true
 * and the page starts the spin + tonearm drop with `beginElement()`.
 */
export default function TurntableArt({ accent, playing = false, rootRef }) {
  return (
    <div
      ref={rootRef}
      className={`turntable-art${playing ? ' is-playing' : ' is-empty'}`}
      style={accent ? { '--tt-accent': accent } : undefined}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: turntableSvg }}
    />
  );
}
