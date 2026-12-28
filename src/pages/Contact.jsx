import { useEffect, useRef, useState } from 'react';

function getTruckCargoPosition(truckObject, wrap) {
  const svg = truckObject.contentDocument?.documentElement;
  const opening = svg?.getElementById('door-opening');
  const truckBody = svg?.getElementById('truck-body');
  const bodyAnimation = truckBody?.querySelector('animateTransform');
  // Read the parked offset directly because SMIL transforms may not be initialized on load.
  const parkedOffset = bodyAnimation?.getAttribute('values')
    ?.split(';')[0]
    .trim()
    .split(/[,\s]+/)
    .map(Number);
  const viewBox = svg?.viewBox.baseVal;
  if (
    !svg
    || !opening
    || !parkedOffset
    || !Number.isFinite(parkedOffset[0])
    || !Number.isFinite(parkedOffset[1])
    || !viewBox?.width
    || !viewBox.height
  ) return null;

  const box = opening.getBBox();
  const objectRect = truckObject.getBoundingClientRect();
  const wrapRect = wrap.getBoundingClientRect();
  const scaleX = objectRect.width / viewBox.width;
  const scaleY = objectRect.height / viewBox.height;
  const openingX = (box.x + box.width / 2 + parkedOffset[0] - viewBox.x) * scaleX;
  const openingY = (box.y + box.height / 2 + parkedOffset[1] - viewBox.y) * scaleY;

  return {
    left: `${((objectRect.left + openingX - wrapRect.left) / wrapRect.width) * 100}%`,
    top: `${((objectRect.top + openingY - wrapRect.top) / wrapRect.height) * 100}%`,
  };
}

export default function Contact() {
  const [deliveryState, setDeliveryState] = useState('idle');
  const [foldAnimationReady, setFoldAnimationReady] = useState(false);
  const [truckAnimationReady, setTruckAnimationReady] = useState(false);
  const [animationRun, setAnimationRun] = useState(0);
  const [cargoPosition, setCargoPosition] = useState({ left: '50%', top: '50%' });
  const timers = useRef([]);
  const formRef = useRef(null);
  const foldAnimationRef = useRef(null);
  const truckAnimationRef = useRef(null);
  const reducedMotion = useRef(false);
  const mailtoRef = useRef('');

  useEffect(() => () => {
    timers.current.forEach(window.clearTimeout);
    foldAnimationRef.current?.contentDocument?.documentElement.pauseAnimations();
    truckAnimationRef.current?.contentDocument?.documentElement.pauseAnimations();
  }, []);

  useEffect(() => {
    if (deliveryState === 'preparing' && foldAnimationReady && truckAnimationReady) {
      const foldSvg = foldAnimationRef.current?.contentDocument?.documentElement;
      const truckSvg = truckAnimationRef.current?.contentDocument?.documentElement;
      const truckObject = truckAnimationRef.current;
      const wrap = formRef.current?.closest('.letter-wrap');
      if (!foldSvg || !truckSvg || !truckObject || !wrap) {
        setDeliveryState('error');
        return;
      }

      foldSvg.pauseAnimations();
      foldSvg.setCurrentTime(reducedMotion.current ? 2.4 : 0);
      if (!reducedMotion.current) foldSvg.unpauseAnimations();

      truckSvg.pauseAnimations();
      truckSvg.setCurrentTime(reducedMotion.current ? 3.75 : 2.1);
      setDeliveryState('folding');

      timers.current = [
        window.setTimeout(() => {
          foldSvg.pauseAnimations();
          foldSvg.setCurrentTime(2.4);
          setDeliveryState('truck-arriving');
        }, reducedMotion.current ? 10 : 2400),
        window.setTimeout(() => setDeliveryState('loading'), reducedMotion.current ? 20 : 3100),
        window.setTimeout(() => setDeliveryState('closing'), reducedMotion.current ? 30 : 3600),
        window.setTimeout(() => setDeliveryState('departing'), reducedMotion.current ? 40 : 4400),
        window.setTimeout(() => {
          truckSvg.pauseAnimations();
          formRef.current?.reset();
          setDeliveryState('resetting');
        }, reducedMotion.current ? 120 : 5850),
        window.setTimeout(() => {
          setDeliveryState('idle');
          window.location.href = mailtoRef.current;
        }, reducedMotion.current ? 600 : 6800),
      ];
    }

    if (deliveryState === 'truck-arriving' && !reducedMotion.current) {
      truckAnimationRef.current?.contentDocument?.documentElement.unpauseAnimations();
    }
  }, [deliveryState, foldAnimationReady, truckAnimationReady]);

  function prepareLetter(event) {
    event.preventDefault();

    if (deliveryState !== 'idle' && deliveryState !== 'error') return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const message = String(data.get('message') || '').trim();
    const subject = encodeURIComponent(`Portfolio message from ${name || 'a visitor'}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
    mailtoRef.current = `mailto:?subject=${subject}&body=${body}`;
    reducedMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    timers.current.forEach(window.clearTimeout);
    setFoldAnimationReady(false);
    setTruckAnimationReady(false);
    setCargoPosition({ left: '50%', top: '50%' });
    setAnimationRun((run) => run + 1);
    setDeliveryState('preparing');
  }

  function handleFoldAnimationLoad() {
    const svg = foldAnimationRef.current?.contentDocument?.documentElement;
    if (!svg || typeof svg.pauseAnimations !== 'function') {
      setDeliveryState('error');
      return;
    }
    svg.pauseAnimations();
    svg.setCurrentTime(0);
    setFoldAnimationReady(true);
  }

  function handleTruckAnimationLoad() {
    const truckObject = truckAnimationRef.current;
    const svg = truckObject?.contentDocument?.documentElement;
    if (!truckObject || !svg || typeof svg.pauseAnimations !== 'function') {
      setDeliveryState('error');
      return;
    }

    svg.pauseAnimations();
    svg.setCurrentTime(2.1);
    const wrap = formRef.current?.closest('.letter-wrap');
    const position = wrap ? getTruckCargoPosition(truckObject, wrap) : null;
    if (!position) {
      setDeliveryState('error');
      return;
    }
    setCargoPosition(position);
    setTruckAnimationReady(true);
  }

  const isSending = deliveryState !== 'idle' && deliveryState !== 'error';
  const stateClass = isSending ? ` is-${deliveryState}` : '';
  const hasAnimationAssets = isSending;
  const sendLabel = deliveryState === 'preparing'
    ? 'Preparing delivery...'
    : isSending ? 'On its way...' : 'Send Letter';

  return (
    <main className="hero-text contact-page">
      <h1>Contact Me:</h1>

      <div
        className={`letter-wrap${stateClass}`}
        style={{
          '--cargo-left': cargoPosition.left,
          '--cargo-top': cargoPosition.top,
        }}
      >
        <div className="letter-sun" aria-hidden="true" />

        {hasAnimationAssets && (
          <>
            <object
              key={`${animationRun}-truck`}
              ref={truckAnimationRef}
              className="truck-animation"
              data="/assets/truck-animation.svg"
              type="image/svg+xml"
              aria-hidden="true"
              tabIndex="-1"
              onLoad={handleTruckAnimationLoad}
              onError={() => setDeliveryState('error')}
            />
            <div className="letter-envelope" aria-hidden="true">
              <img src="/assets/letter-envelope.svg" alt="" />
            </div>
          </>
        )}

        <form
          className="letter"
          onSubmit={prepareLetter}
          ref={formRef}
        >
          <img className="letter-paper" src="/assets/paper-texture.svg" alt="" aria-hidden="true" />

          {hasAnimationAssets && (
            <object
              key={`${animationRun}-fold`}
              ref={foldAnimationRef}
              className="folding-animation"
              data="/assets/folding-animation.svg"
              type="image/svg+xml"
              aria-hidden="true"
              tabIndex="-1"
              onLoad={handleFoldAnimationLoad}
              onError={() => setDeliveryState('error')}
            />
          )}

          <div className="letter-stamp" aria-hidden="true">
            <img src="/assets/images/nepal-postal-stamp.png" alt="" />
          </div>

          <div className="letter-content">
            <p className="letter-greeting">Dear Samir,</p>

            <div className="letter-row">
              <label className="letter-field" htmlFor="contact-name">
                <span>I am</span>
                <input id="contact-name" name="name" type="text" autoComplete="name" required disabled={isSending} />
              </label>

              <label className="letter-field" htmlFor="contact-email">
                <span>Email</span>
                <input id="contact-email" name="email" type="email" autoComplete="email" required disabled={isSending} />
              </label>
            </div>

            <label className="letter-field letter-message" htmlFor="contact-message">
              <span>Message</span>
              <textarea id="contact-message" name="message" rows="8" required disabled={isSending} />
            </label>

            <div className="letter-signoff">
              <button className="letter-send" type="submit" disabled={isSending}>
                {sendLabel}
              </button>
            </div>
          </div>

          <p className="letter-status" role="status" aria-live="polite">
            {deliveryState === 'preparing' && 'Preparing your delivery.'}
            {deliveryState === 'folding' && 'Folding your letter.'}
            {deliveryState === 'truck-arriving' && 'Courier arriving and opening the side door.'}
            {deliveryState === 'loading' && 'Loading your letter into the courier.'}
            {deliveryState === 'closing' && 'Closing the courier side door.'}
            {deliveryState === 'departing' && 'Your letter is on its way.'}
            {deliveryState === 'resetting' && 'A fresh sheet of paper is ready.'}
            {deliveryState === 'error' && 'The delivery animation could not load. Please try again.'}
          </p>
        </form>
      </div>
    </main>
  );
}
