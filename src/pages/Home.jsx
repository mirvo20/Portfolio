import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import DustPortrait from '../components/DustPortrait.jsx';
import TypewriterName from '../components/TypewriterName.jsx';

const DESKTOP_LINE_PATH = 'M 0 0 C 44 10, 4 68, 39 55 C 65 43, 74 52, 100 100';
const MOBILE_LINE_PATH = 'M 0 0 C 88 10, 5 38, 60 52 C 95 61, 24 83, 100 100';

export default function Home() {
  const drawLineRef = useRef(null);
  const [portraitComplete, setPortraitComplete] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);
  const handlePortraitComplete = useCallback(() => setPortraitComplete(true), []);
  const handleIntroComplete = useCallback(() => setIntroComplete(true), []);

  useLayoutEffect(() => {
    if (!introComplete) return undefined;
    const path = drawLineRef.current;
    if (!path) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animation;

    const drawLine = (isResize = false) => {
      path.setAttribute(
        'd',
        window.innerWidth <= 760 ? MOBILE_LINE_PATH : DESKTOP_LINE_PATH,
      );
      const alreadyDrawn = animation?.playState === 'finished';
      animation?.cancel();

      if (reducedMotion.matches || (isResize && alreadyDrawn)) {
        path.style.strokeDasharray = 'none';
        path.style.strokeDashoffset = '0';
        return;
      }

      const pathLength = path.getTotalLength();
      const matrix = path.getScreenCTM();
      let screenLength = 0;
      let previousPoint = path.getPointAtLength(0);
      let previousX = matrix.a * previousPoint.x + matrix.c * previousPoint.y + matrix.e;
      let previousY = matrix.b * previousPoint.x + matrix.d * previousPoint.y + matrix.f;

      for (let step = 1; step <= pathLength; step += 1) {
        const point = path.getPointAtLength(Math.min(step, pathLength));
        const x = matrix.a * point.x + matrix.c * point.y + matrix.e;
        const y = matrix.b * point.x + matrix.d * point.y + matrix.f;
        screenLength += Math.hypot(x - previousX, y - previousY);
        previousX = x;
        previousY = y;
      }

      const dashLength = screenLength + 1;
      path.style.strokeDasharray = `${dashLength}px ${dashLength}px`;
      path.style.strokeDashoffset = `${dashLength}px`;
      animation = path.animate(
        [{ strokeDashoffset: `${dashLength}px` }, { strokeDashoffset: '0px' }],
        {
          duration: 4200,
          delay: 200,
          easing: 'cubic-bezier(.42, 0, .58, 1)',
          fill: 'forwards',
        },
      );
    };

    const handleResize = () => drawLine(true);
    drawLine();
    window.addEventListener('resize', handleResize);
    reducedMotion.addEventListener('change', drawLine);

    return () => {
      animation?.cancel();
      window.removeEventListener('resize', handleResize);
      reducedMotion.removeEventListener('change', drawLine);
    };
  }, [introComplete]);

  return (
    <div className="home-container">
      <svg
        className={`home-draw-line${introComplete ? ' is-active' : ''}`}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          ref={drawLineRef}
          d={DESKTOP_LINE_PATH}
        />
      </svg>
      <DustPortrait onComplete={handlePortraitComplete} />
      <TypewriterName active={portraitComplete} onIntroComplete={handleIntroComplete} />
    </div>
  );
}
