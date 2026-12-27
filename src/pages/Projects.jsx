import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import vinylArt from '../assets/vinyl-record.svg';
import records from '../data/records.json';
import Hologram from '../components/Hologram.jsx';
import TurntableArt from '../components/TurntableArt.jsx';
import { runPixelFlight } from '../lib/pixelFlight.js';
import {
  MIXTAPES,
  getRecordNumber,
  getSkill,
  getTape,
  getTapeForRecord,
} from '../lib/records.js';

const DEFAULT_ACCENT = '#d8cfae';
const HOLO_DELAY_MS = 260;
const SPIN_ANIMS = ['tt-anim-marks', 'tt-anim-label', 'tt-anim-arm-skew', 'tt-anim-arm-rot'];

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function getAccent(record) {
  return getTapeForRecord(record)?.accent ?? DEFAULT_ACCENT;
}

function getRecordNumberLabel(record) {
  return String(getRecordNumber(record.id) ?? records.indexOf(record) + 1).padStart(2, '0');
}

function getWallTilt(id) {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) % 997;
  }
  return ((hash % 41) - 20) / 19;
}

function getTitleScale(title) {
  const length = title.length;
  if (length <= 15) return 1;
  if (length <= 24) return 0.8;
  if (length <= 34) return 0.72;
  return 0.66;
}

function WallRecord({ record, number, total, state, target, onPlay }) {
  const accent = getAccent(record);
  const isFlying = state === 'flying';
  const isLifted = state === 'lifted';

  let label = `Play record ${number} of ${total}: ${record.title}.`;
  if (isFlying) label = `Sending ${record.title} to the turntable.`;
  else if (isLifted) label = `${record.title}, now playing. Open its liner notes.`;

  const classes = [
    'wall-record',
    isFlying ? 'is-flying' : '',
    isLifted ? 'is-lifted' : '',
    target ? 'is-target' : '',
  ].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={classes}
      style={{
        '--record-accent': accent,
        '--wall-tilt': `${getWallTilt(record.id).toFixed(2)}deg`,
        '--wall-title-scale': getTitleScale(record.title),
      }}
      data-record-id={record.id}
      aria-label={label}
      onClick={(event) => onPlay(record, event.currentTarget)}
    >
      <span className="wall-hang" aria-hidden="true">
        <svg className="wall-wire" viewBox="0 0 100 24" preserveAspectRatio="none" focusable="false">
          <path d="M50 3 L6 24 M50 3 L94 24" fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="wall-nail" />
      </span>

      <span className="wall-piece" aria-hidden="true">
        <span className="wall-sleeve">
          <img className="wall-art" src={vinylArt} alt="" width="1000" height="700" draggable="false" />
          <span className="wall-plate">
            <span className="wall-plate-title">{record.title}</span>
          </span>
        </span>
      </span>

      <span className="wall-ghost" aria-hidden="true">
        <span className="wall-ghost-disc" />
        <span className="wall-ghost-title">{isFlying ? 'In flight' : 'On the turntable'}</span>
        <span className="wall-ghost-hint">
          {isFlying ? 'Sending to the platter…' : 'Open liner notes'}
        </span>
      </span>
    </button>
  );
}

function RecordRow({ record, number, total, playing, target, onPlay }) {
  const accent = getAccent(record);
  const isPlaying = playing;

  return (
    <li
      className={`record-row${isPlaying ? ' is-playing' : ''}${target ? ' is-target' : ''}`}
      style={{ '--record-accent': accent }}
    >
      <button
        type="button"
        className="record-row-play"
        onClick={() => onPlay(record)}
        aria-label={isPlaying
          ? `${record.title}, now playing. Open its liner notes.`
          : `Play record ${number} of ${total}: ${record.title}.`}
      >
        <span className="record-row-dot" aria-hidden="true" />
        <span className="record-row-num" aria-hidden="true">{number}</span>
        <span className="record-row-title">{record.title}</span>
        <span className="record-row-state" aria-hidden="true">{isPlaying ? 'Spinning' : record.year}</span>
      </button>

      <span className="record-row-links">
        {record.repo ? (
          <a
            className="record-row-link"
            href={`https://github.com/Mirvo19/${record.repo}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`${record.title} on GitHub (opens in a new tab)`}
          >
            GitHub <span aria-hidden="true">↗</span>
          </a>
        ) : (
          <span className="record-row-current">This site</span>
        )}
        {record.liveUrl && (
          <a
            className="record-row-link record-row-link-live"
            href={record.liveUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`${record.title}: ${record.liveLabel ?? 'live site'} (opens in a new tab)`}
          >
            {record.liveLabel ?? 'Live'} <span aria-hidden="true">↗</span>
          </a>
        )}
      </span>
    </li>
  );
}

export default function Projects() {
  const { search, hash } = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const activeSkill = getSkill(params.get('skill') ?? '');
  const activeTape = getTape(params.get('tape') ?? '');
  const targetId = hash.replace(/^#/, '');
  const filterActive = Boolean(activeSkill || activeTape);

  const filtered = useMemo(
    () => records.filter((record) => {
      if (activeSkill && !record.skills.includes(activeSkill.name)) return false;
      if (activeTape && !record.skills.some((skill) => activeTape.skills.includes(skill))) return false;
      return true;
    }),
    [activeSkill, activeTape],
  );

  const [playingId, setPlayingId] = useState(null);
  const [flyingId, setFlyingId] = useState(null);
  const [holoOpen, setHoloOpen] = useState(false);
  const [listView, setListView] = useState(false);

  const stationRef = useRef(null);
  const stationButtonRef = useRef(null);
  const turntableRef = useRef(null);
  const wallRef = useRef(null);
  const flightRef = useRef(null);
  const holoTimerRef = useRef(0);
  const seqRef = useRef(0);
  const pendingListPlayRef = useRef(null);
  const spinStartedRef = useRef(false);

  const playingRecord = useMemo(
    () => records.find((record) => record.id === playingId) ?? null,
    [playingId],
  );
  const flyingRecord = useMemo(
    () => records.find((record) => record.id === flyingId) ?? null,
    [flyingId],
  );

  const playingAccent = playingRecord ? getAccent(playingRecord) : undefined;

  const closeHologram = useCallback(() => setHoloOpen(false), []);

  const clearHoloTimer = () => {
    if (holoTimerRef.current) {
      window.clearTimeout(holoTimerRef.current);
      holoTimerRef.current = 0;
    }
  };

  const cancelFlight = () => {
    seqRef.current += 1;
    clearHoloTimer();
    const flight = flightRef.current;
    flightRef.current = null;
    flight?.controller.abort();
  };

  // Abort any in-flight pixels when the page unmounts.
  useEffect(() => () => {
    seqRef.current += 1;
    if (holoTimerRef.current) window.clearTimeout(holoTimerRef.current);
    flightRef.current?.controller.abort();
    flightRef.current = null;
    document.querySelectorAll('.pixel-flight-canvas').forEach((canvas) => canvas.remove());
  }, []);

  // Start the turntable's SMIL spin + tonearm drop once, when the first record lands.
  useEffect(() => {
    if (!playingId || spinStartedRef.current) return;
    if (prefersReducedMotion()) return;
    const root = turntableRef.current;
    if (!root) return;
    spinStartedRef.current = true;
    SPIN_ANIMS.forEach((id) => {
      const node = root.querySelector(`#${id}`);
      try {
        node?.beginElement?.();
      } catch {
        // SMIL not available — the record simply stays still.
      }
    });
  }, [playingId]);

  // Follow cassette links (?skill= / ?tape=) and record anchors (#record-id).
  useEffect(() => {
    cancelFlight();
    setFlyingId(null);
    setHoloOpen(false);
    setListView(false);

    const reduceMotion = prefersReducedMotion();
    const frame = requestAnimationFrame(() => {
      if (targetId && filtered.some((record) => record.id === targetId)) {
        const card = wallRef.current?.querySelector(`[data-record-id="${targetId}"]`);
        card?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [filtered, targetId, search, hash]);

  // A record picked from the list view hops back to the wall and lifts off from its card.
  useEffect(() => {
    if (listView) return undefined;
    const pendingId = pendingListPlayRef.current;
    if (!pendingId) return undefined;

    const frame = requestAnimationFrame(() => {
      if (pendingListPlayRef.current !== pendingId) return;
      pendingListPlayRef.current = null;
      const record = records.find((item) => item.id === pendingId);
      const card = wallRef.current?.querySelector(`[data-record-id="${pendingId}"]`);
      if (record && card) handleWallClick(record, card);
    });

    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listView, filtered]);

  const ensureStationVisible = () => {
    const recordEl = turntableRef.current?.querySelector('#tt-record');
    if (!recordEl) return undefined;
    const rect = recordEl.getBoundingClientRect();
    if (rect.width < 4) return undefined;
    if (rect.top >= 12 && rect.bottom <= window.innerHeight - 12) return undefined;

    const reduce = prefersReducedMotion();
    const targetTop = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
    window.scrollTo({ top: Math.max(0, targetTop), behavior: reduce ? 'auto' : 'smooth' });
    if (reduce) return undefined;

    return new Promise((resolve) => {
      let lastY = window.scrollY;
      let stable = 0;
      const startedAt = performance.now();
      const tick = () => {
        const y = window.scrollY;
        stable = Math.abs(y - lastY) < 0.5 ? stable + 1 : 0;
        lastY = y;
        if (stable >= 2 || performance.now() - startedAt > 950) {
          resolve();
          return;
        }
        window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
    });
  };

  const measureRecordTarget = () => {
    const recordEl = turntableRef.current?.querySelector('#tt-record');
    if (!recordEl) return null;
    const rect = recordEl.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return null;
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      rx: (rect.width / 2) * 0.93,
      ry: (rect.height / 2) * 0.93,
    };
  };

  const startPlaying = (record) => {
    setPlayingId(record.id);
    setHoloOpen(true);
  };

  const handleWallClick = async (record, sourceEl) => {
    if (!sourceEl) return;

    const activeFlight = flightRef.current;
    // A second click on the record already in flight is ignored.
    if (activeFlight?.recordId === record.id) return;

    // Any other click while pixels are in the air cancels that flight.
    cancelFlight();
    setFlyingId(null);

    if (playingId === record.id) {
      setHoloOpen(true);
      return;
    }

    if (prefersReducedMotion()) {
      startPlaying(record);
      requestAnimationFrame(() => {
        stationRef.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
      });
      return;
    }

    const seq = ++seqRef.current;
    const controller = new AbortController();
    flightRef.current = { controller, recordId: record.id };
    setFlyingId(record.id);

    const assembled = await runPixelFlight({
      sourceEl,
      title: record.title,
      accent: getAccent(record),
      signal: controller.signal,
      ensureVisible: ensureStationVisible,
      getTarget: measureRecordTarget,
      onAssemble: () => {
        if (controller.signal.aborted || seqRef.current !== seq) return;
        setFlyingId((current) => (current === record.id ? null : current));
        setPlayingId(record.id);
        clearHoloTimer();
        holoTimerRef.current = window.setTimeout(() => {
          holoTimerRef.current = 0;
          if (seqRef.current === seq && !controller.signal.aborted) setHoloOpen(true);
        }, HOLO_DELAY_MS);
      },
    });

    if (seqRef.current !== seq) return;
    if (flightRef.current?.controller === controller) flightRef.current = null;

    if (!assembled && !controller.signal.aborted) {
      // No canvas available (very old browser, missing snapshot) — still play directly.
      setFlyingId((current) => (current === record.id ? null : current));
      setPlayingId(record.id);
      setHoloOpen(true);
    }
  };

  const toggleListView = () => {
    if (flightRef.current) {
      cancelFlight();
      setFlyingId(null);
    }
    setListView((current) => !current);
  };

  const handleListPlay = (record) => {
    cancelFlight();
    setFlyingId(null);

    if (playingId === record.id) {
      setHoloOpen(true);
      return;
    }

    if (prefersReducedMotion()) {
      startPlaying(record);
      requestAnimationFrame(() => {
        stationRef.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
      });
      return;
    }

    pendingListPlayRef.current = record.id;
    setListView(false);
  };

  let filterLabel = null;
  if (activeSkill && activeTape) {
    filterLabel = (
      <>
        <strong>{activeSkill.name}</strong> in <strong>{activeTape.title}</strong>
      </>
    );
  } else if (activeSkill) {
    filterLabel = <strong>{activeSkill.name}</strong>;
  } else if (activeTape) {
    filterLabel = <strong>{activeTape.title}</strong>;
  }

  const filterAccent = activeTape?.accent
    ?? (activeSkill
      ? MIXTAPES.find((tape) => tape.skills.includes(activeSkill.name))?.accent
      : null)
    ?? DEFAULT_ACCENT;

  const wallCount = filterActive
    ? `${filtered.length} of ${records.length} records`
    : `${filtered.length} ${filtered.length === 1 ? 'record' : 'records'}`;

  const liveMessage = playingRecord ? `Now playing: ${playingRecord.title}` : '';

  return (
    <div className="records-page">
      <div className="hero-text page-head records-head">
        <h1>Projects</h1>
        <p className="page-lede records-lede">
          Every project pressed as its own record. Take one off the wall, drop it on the platter and read the liner notes.
        </p>
      </div>

      <div className="records-body">
        {filterActive && (
          <div className="records-filter">
            <p className="records-filter-label">
              <span
                className="records-filter-dot"
                style={{ '--filter-accent': filterAccent }}
                aria-hidden="true"
              />
              <span>{filterLabel}</span>
              <span className="records-filter-count">
                · {filtered.length} of {records.length} records
              </span>
            </p>
            <Link className="records-clear" to="/projects">
              Clear <span aria-hidden="true">×</span>
            </Link>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="records-empty">
            <p>Nothing hanging on the wall matches that filter yet.</p>
            <Link className="records-clear" to="/projects">
              Show all {records.length} records
            </Link>
          </div>
        ) : (
          <div className="records-shell">
            <aside
              className={`station${playingRecord ? ' has-record' : ''}${flyingRecord && !playingRecord ? ' is-lifting' : ''}`}
              aria-label="Turntable"
              ref={stationRef}
              style={{ '--station-accent': playingAccent ?? DEFAULT_ACCENT }}
            >
              <div className="station-inner">
                <div className="station-deck">
                  <span className="station-glow" aria-hidden="true" />
                  <TurntableArt
                    accent={playingAccent}
                    playing={Boolean(playingRecord)}
                    rootRef={turntableRef}
                  />
                </div>

                <div className="station-caption">
                  {playingRecord ? (
                    <>
                      <p className="station-kicker">
                        <span className="station-led" aria-hidden="true" />
                        <span>Now spinning</span>
                        <span className="station-kicker-sep" aria-hidden="true">/</span>
                        <span>Rec {getRecordNumberLabel(playingRecord)} / {records.length}</span>
                      </p>
                      <button
                        type="button"
                        className="station-now"
                        ref={stationButtonRef}
                        onClick={() => setHoloOpen(true)}
                        aria-label={`Open liner notes for ${playingRecord.title}`}
                      >
                        <span className="station-now-title">{playingRecord.title}</span>
                        <span className="station-now-hint" aria-hidden="true">
                          Liner notes <span className="station-now-arrow">↗</span>
                        </span>
                      </button>
                      {flyingRecord && flyingRecord.id !== playingRecord.id && (
                        <p className="station-next">
                          Up next <span aria-hidden="true">·</span> {flyingRecord.title}
                        </p>
                      )}
                    </>
                  ) : flyingRecord ? (
                    <>
                      <p className="station-kicker">
                        <span className="station-led is-flying" aria-hidden="true" />
                        <span>Lifting record</span>
                      </p>
                      <p className="station-title">{flyingRecord.title}</p>
                      <p className="station-hint">Reassembling on the platter…</p>
                    </>
                  ) : (
                    <>
                      <p className="station-kicker">
                        <span className="station-led" aria-hidden="true" />
                        <span>Nothing on the platter</span>
                      </p>
                      <p className="station-title">
                        {listView ? 'Pick a record from the list.' : 'Pick a record off the wall.'}
                      </p>
                      <p className="station-hint">
                        It lifts into pixels, lands on the turntable and opens its liner notes.
                      </p>
                    </>
                  )}
                </div>
              </div>
            </aside>

            <section className="wall" aria-labelledby="wall-heading">
              <div className="wall-bar">
                <div className="wall-bar-text">
                  <h2 className="wall-heading" id="wall-heading">On the wall</h2>
                  <p className="wall-bar-count">{wallCount}</p>
                </div>
                <button
                  type="button"
                  className="records-view-toggle"
                  aria-pressed={listView}
                  aria-controls="records-view"
                  onClick={toggleListView}
                >
                  {listView ? 'Back to wall' : 'List view'}
                </button>
              </div>

              {listView ? (
                <ol className="records-list" id="records-view">
                  {filtered.map((record) => (
                    <RecordRow
                      key={record.id}
                      record={record}
                      number={getRecordNumberLabel(record)}
                      total={records.length}
                      playing={playingId === record.id}
                      target={Boolean(targetId) && targetId === record.id}
                      onPlay={handleListPlay}
                    />
                  ))}
                </ol>
              ) : (
                <div
                  className="wall-grid"
                  id="records-view"
                  ref={wallRef}
                  role="group"
                  aria-label="Project records hanging on the wall"
                >
                  {filtered.map((record) => {
                    const flying = flyingId === record.id;
                    const lifted = playingId === record.id && !flying;
                    return (
                      <WallRecord
                        key={record.id}
                        record={record}
                        number={getRecordNumberLabel(record)}
                        total={records.length}
                        state={flying ? 'flying' : lifted ? 'lifted' : 'idle'}
                        target={Boolean(targetId) && targetId === record.id}
                        onPlay={handleWallClick}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        <p className="sr-only" aria-live="polite">{liveMessage}</p>
      </div>

      {holoOpen && playingRecord && (
        <Hologram
          key={playingRecord.id}
          record={playingRecord}
          number={getRecordNumberLabel(playingRecord)}
          total={records.length}
          accent={getAccent(playingRecord)}
          onClose={closeHologram}
          returnFocusRef={stationButtonRef}
        />
      )}
    </div>
  );
}
