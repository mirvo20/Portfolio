import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../lib/assets.js';

function CassetteArt({ src }) {
  const url = assetUrl(src);
  const extension = src.split('.').pop().toLowerCase();

  if (extension === 'html') {
    return <iframe src={url} sandbox="" loading="lazy" title="" tabIndex={-1} aria-hidden="true" />;
  }

  return <img src={url} alt="" />;
}

export default function Cassette({ skill }) {
  const boxRef = useRef(null);
  const [svg, setSvg] = useState('');
  const cassetteNumber = skill.cassette.match(/cassette(\d+)\.svg$/)?.[1];
  const artClass = ['HTML', 'CSS3'].includes(skill.name)
    ? ` cassette-art--${skill.name.toLowerCase()}`
    : '';

  useEffect(() => {
    const controller = new AbortController();

    fetch(assetUrl(skill.cassette), { signal: controller.signal })
      .then((response) => response.text())
      .then((text) => setSvg(text))
      .catch((error) => {
        if (error.name !== 'AbortError') console.error(error);
      });

    return () => controller.abort();
  }, [skill.cassette]);

  useEffect(() => {
    if (!svg || !boxRef.current) return undefined;

    const box = boxRef.current;
    const leftReel = box.querySelector('.reel-left');
    const rightReel = box.querySelector('.reel-right');
    const leftTape = box.querySelector('.tape-left');
    const rightTape = box.querySelector('.tape-right');

    if (!leftReel || !rightReel || !leftTape || !rightTape) return undefined;

    let leftAngle = 0;
    let rightAngle = 0;
    let tapeMoved = 0;
    let lastTime = null;
    let frame;

    function animate(now) {
      if (lastTime === null) {
        lastTime = now;
      }

      let seconds = (now - lastTime) / 1000;
      lastTime = now;

      if (seconds > 0.05) {
        seconds = 0.05;
      }

      leftAngle -= 100 * seconds;
      rightAngle -= 140 * seconds;

      leftReel.style.transform = `rotate(${leftAngle}deg)`;
      rightReel.style.transform = `rotate(${rightAngle}deg)`;
      leftTape.style.transform = `scale(${1 - tapeMoved * 0.214})`;
      rightTape.style.transform = `scale(${1 + tapeMoved * 0.272})`;

      frame = requestAnimationFrame(animate);
    }

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);
  }, [svg]);

  return (
    <div className={`cassette-box${cassetteNumber ? ` cassette-${cassetteNumber}` : ''}`} ref={boxRef}>
      {svg && <div dangerouslySetInnerHTML={{ __html: svg }} />}
      <div className={`cassette-art${artClass}`}>
        <CassetteArt src={skill.art} />
      </div>
      <div className="cassette-name">{skill.name}</div>
      <div className="cassette-blurb">{skill.blurb}</div>
    </div>
  );
}
