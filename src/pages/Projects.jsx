import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import vinylArt from '../assets/vinyl-record.svg';
import records from '../data/records.json';
import TurntableArt from '../components/TurntableArt.jsx';
import { runPixelFlight, runPixelReturn } from '../lib/pixelFlight.js';
import {
  MIXTAPES,
  getRecordNumber,
  getSkill,
  getTape,
} from '../lib/records.js';
import { getDoodleIndex, getWallDoodleMarkup } from '../lib/recordDoodles.js';

const DEFAULT_ACCENT = '#f3eddf';
const SPIN_ANIMS = ['tt-anim-marks', 'tt-anim-label', 'tt-anim-arm-skew', 'tt-anim-arm-rot'];
const githubStatsCache = new Map();

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function getGithubRepo(record) {
  if (record.repo) return { owner: 'Mirvo19', name: record.repo };
  if (record.id === 'portfolio') return { owner: 'mirvo20', name: 'Portfolio' };
  return null;
}

function getGithubUrl(record) {
  const repo = getGithubRepo(record);
  return repo ? `https://github.com/${repo.owner}/${repo.name}` : null;
}

function getGithubStats(record) {
  const repo = getGithubRepo(record);
  if (!repo) return Promise.reject(new Error('This project has no GitHub repository.'));

  const key = `${repo.owner}/${repo.name}`;
  if (githubStatsCache.has(key)) return githubStatsCache.get(key);

  const baseUrl = `https://api.github.com/repos/${key}`;
  const request = Promise.all([
    fetch(`${baseUrl}/commits?per_page=1`, {
      headers: { Accept: 'application/vnd.github+json' },
    }).then((response) => {
      if (!response.ok) throw new Error(`GitHub commits request failed: ${response.status}`);
      return response.json();
    }),
    fetch(`${baseUrl}/languages`, {
      headers: { Accept: 'application/vnd.github+json' },
    }).then((response) => {
      if (!response.ok) throw new Error(`GitHub languages request failed: ${response.status}`);
      return response.json();
    }),
  ]).then(([commits, languages]) => {
    const commit = commits[0];
    if (!commit?.sha) throw new Error('GitHub returned no latest commit.');

    const mainLanguage = Object.entries(languages).reduce(
      (largest, language) => (language[1] > largest[1] ? language : largest),
      ['', 0],
    )[0];

    return {
      hash: commit.sha,
      date: commit.commit?.committer?.date ?? commit.commit?.author?.date ?? null,
      language: mainLanguage || null,
    };
  });

  githubStatsCache.set(key, request);
  request.catch(() => {
    if (githubStatsCache.get(key) === request) githubStatsCache.delete(key);
  });
  return request;
}

function formatCommitDate(date) {
  if (!date) return 'Unavailable';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function getRecordNumberLabel(record) {
  return String(getRecordNumber(record.id) ?? records.indexOf(record) + 1).padStart(2, '0');
}

function getTitleScale(title) {
  const length = title.length;
  if (length <= 15) return 1;
  if (length <= 24) return 0.8;
  if (length <= 34) return 0.72;
  return 0.66;
}

function WallRecord({ record, number, total, state, target, onPlay }) {
  const accent = DEFAULT_ACCENT;
  const doodleIndex = getDoodleIndex(record.id, getRecordNumber);
  const isFlying = state === 'flying';
  const isLifted = state === 'lifted' || state === 'returning';
  const isReturning = state === 'returning';

  let label = `Play record ${number} of ${total}: ${record.title}.`;
  if (isFlying) label = `Sending ${record.title} to the turntable.`;
  else if (isReturning) label = `Returning ${record.title} to its place.`;
  else if (isLifted) label = `${record.title}, on the turntable.`;

  const classes = [
    'wall-record',
    isFlying ? 'is-flying' : '',
    isLifted ? 'is-lifted' : '',
    isReturning ? 'is-returning' : '',
    target ? 'is-target' : '',
  ].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={classes}
      style={{
        '--record-accent': accent,
        '--wall-title-scale': getTitleScale(record.title),
      }}
      data-record-id={record.id}
      aria-label={label}
      onClick={(event) => onPlay(record, event.currentTarget)}
    >
      <span className="wall-hang" aria-hidden="true">
        <svg className="wall-wire" viewBox="0 0 100 24" preserveAspectRatio="none" focusable="false">
          <path d="M50 3 L50 24" fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="wall-nail" />
      </span>

      <span className="wall-piece" aria-hidden="true">
        <span className="wall-sleeve">
          <span className="wall-art-wrap">
            <img className="wall-art" src={vinylArt} alt="" width="1000" height="700" draggable="false" />
            <span className="wall-vinyl">
              <svg
                className="wall-vinyl-doodles"
                viewBox="40.5 22.5 55 55"
                preserveAspectRatio="none"
                focusable="false"
                dangerouslySetInnerHTML={{ __html: getWallDoodleMarkup(doodleIndex) }}
              />
            </span>
          </span>
          <span className="wall-plate">
            <span className="wall-plate-title">{record.title}</span>
          </span>
        </span>
      </span>

      <span className="wall-ghost" aria-hidden="true">
        <span className="wall-ghost-cover" />
        <span className="wall-ghost-disc" />
        <span className="wall-ghost-plate" />
      </span>
    </button>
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
  const [returningId, setReturningId] = useState(null);
  const [statsState, setStatsState] = useState({ recordId: null, status: 'idle' });

  const stationRef = useRef(null);
  const turntableRef = useRef(null);
  const wallRef = useRef(null);
  const flightRef = useRef(null);
  const seqRef = useRef(0);
  const spinStartedRef = useRef(null);

  const playingRecord = useMemo(
    () => records.find((record) => record.id === playingId) ?? null,
    [playingId],
  );
  const flyingRecord = useMemo(
    () => records.find((record) => record.id === flyingId) ?? null,
    [flyingId],
  );
  const returningRecord = useMemo(
    () => records.find((record) => record.id === returningId) ?? null,
    [returningId],
  );

  const playingAccent = playingRecord ? DEFAULT_ACCENT : undefined;
  const displayRecord = returningRecord ?? flyingRecord ?? playingRecord;
  const githubUrl = displayRecord ? getGithubUrl(displayRecord) : null;

  useEffect(() => {
    let active = true;
    if (!displayRecord) {
      setStatsState({ recordId: null, status: 'idle' });
      return () => {
        active = false;
      };
    }

    setStatsState({ recordId: displayRecord.id, status: 'loading' });
    getGithubStats(displayRecord)
      .then((stats) => {
        if (active) setStatsState({ recordId: displayRecord.id, status: 'ready', stats });
      })
      .catch(() => {
        if (active) setStatsState({ recordId: displayRecord.id, status: 'error' });
      });

    return () => {
      active = false;
    };
  }, [displayRecord?.id]);

  const cancelFlight = () => {
    seqRef.current += 1;
    const flight = flightRef.current;
    flightRef.current = null;
    flight?.controller.abort();
  };

  // Abort any in-flight pixels when the page unmounts.
  useEffect(() => () => {
    seqRef.current += 1;
    flightRef.current?.controller.abort();
    flightRef.current = null;
    document.querySelectorAll('.pixel-flight-canvas').forEach((canvas) => canvas.remove());
  }, []);

  // Start the turntable animations for each record that lands.
  useEffect(() => {
    if (!playingId || spinStartedRef.current === playingId) return;
    if (prefersReducedMotion()) return;
    const root = turntableRef.current;
    if (!root) return;
    spinStartedRef.current = playingId;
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
    setReturningId(null);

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

  const measureReturnTarget = (recordId) => {
    const disc = wallRef.current?.querySelector(
      `[data-record-id="${recordId}"] .wall-ghost-disc`,
    );
    if (!disc) return null;
    const rect = disc.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return null;
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      rx: (rect.width / 2) * 0.93,
      ry: (rect.height / 2) * 0.93,
    };
  };

  const handleWallClick = async (record, sourceEl) => {
    if (!sourceEl) return;

    const activeFlight = flightRef.current;
    // A second click on the record already in flight is ignored.
    if (activeFlight?.recordId === record.id) return;

    // Any other click while pixels are in the air cancels that flight.
    cancelFlight();
    setFlyingId(null);
    setReturningId(null);

    if (playingId === record.id) return;

    if (prefersReducedMotion()) {
      setPlayingId(record.id);
      requestAnimationFrame(() => {
        stationRef.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
      });
      return;
    }

    const seq = ++seqRef.current;
    const controller = new AbortController();
    flightRef.current = { controller, recordId: record.id };

    if (playingRecord) {
      setReturningId(playingRecord.id);
      await runPixelReturn({
        doodleIndex: getDoodleIndex(playingRecord.id, getRecordNumber),
        signal: controller.signal,
        getSource: measureRecordTarget,
        getTarget: () => measureReturnTarget(playingRecord.id),
      });
      if (seqRef.current !== seq) return;
      setReturningId(null);
      setPlayingId(null);
    }

    if (seqRef.current !== seq) return;
    setFlyingId(record.id);

    const assembled = await runPixelFlight({
      sourceEl,
      title: record.title,
      doodleIndex: getDoodleIndex(record.id, getRecordNumber),
      signal: controller.signal,
      ensureVisible: ensureStationVisible,
      getTarget: measureRecordTarget,
      onAssemble: () => {
        if (controller.signal.aborted || seqRef.current !== seq) return;
        setFlyingId((current) => (current === record.id ? null : current));
        setPlayingId(record.id);
      },
    });

    if (seqRef.current !== seq) return;
    if (flightRef.current?.controller === controller) flightRef.current = null;

    if (!assembled && !controller.signal.aborted) {
      // No canvas available (very old browser, missing snapshot) — still play directly.
      setFlyingId((current) => (current === record.id ? null : current));
      setPlayingId(record.id);
    }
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
              style={{ '--station-accent': DEFAULT_ACCENT }}
            >
              <div className="station-inner">
                <div className="station-deck">
                  <TurntableArt
                    accent={displayRecord ? DEFAULT_ACCENT : undefined}
                    doodleIndex={displayRecord ? getDoodleIndex(displayRecord.id, getRecordNumber) : 0}
                    playing={Boolean(playingRecord)}
                    returning={Boolean(returningRecord)}
                    rootRef={turntableRef}
                  />
                </div>

                <div className="station-caption">
                  <div className={`player-display${displayRecord ? ' is-active' : ''}`}>
                    <div className="player-display-head">
                      <div className="player-display-copy">
                        <span className="player-display-status">
                          <span className={`player-display-led${displayRecord ? ' is-active' : ''}`} aria-hidden="true" />
                          <span className="player-display-label">
                            {returningRecord
                              ? 'RETURNING'
                              : flyingRecord
                                ? 'LOADING'
                                : playingRecord
                                  ? 'NOW PLAYING'
                                  : 'READY'}
                          </span>
                        </span>
                        {displayRecord && (
                          <span className="player-display-title">{displayRecord.title}</span>
                        )}
                      </div>
                      {displayRecord && githubUrl && (
                        <a
                          className="player-display-link"
                          href={githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${displayRecord.title} on GitHub (opens in a new tab)`}
                        >
                          GitHub <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </div>
                    {displayRecord && (
                      <div className="player-display-data" aria-live="polite">
                        {statsState.recordId !== displayRecord.id || statsState.status === 'loading' ? (
                          <p className="player-display-message">Loading project stats…</p>
                        ) : statsState.status === 'error' ? (
                          <p className="player-display-message is-error">GitHub stats unavailable.</p>
                        ) : statsState.status === 'ready' ? (
                          <dl className="player-display-stats">
                            <div>
                              <dt>Last commit</dt>
                              <dd>
                                <time dateTime={statsState.stats.date ?? undefined}>
                                  {formatCommitDate(statsState.stats.date)}
                                </time>
                              </dd>
                            </div>
                            <div>
                              <dt>Hash</dt>
                              <dd>
                                <code title={statsState.stats.hash}>
                                  {statsState.stats.hash.slice(0, 7)}
                                </code>
                              </dd>
                            </div>
                            <div>
                              <dt>Language</dt>
                              <dd>{statsState.stats.language ?? '—'}</dd>
                            </div>
                          </dl>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </aside>

            <section className="wall" aria-labelledby="wall-heading">
              <div className="wall-bar">
                <div className="wall-bar-text">
                  <h2 className="wall-heading" id="wall-heading">On the wall</h2>
                  <p className="wall-bar-count">{wallCount}</p>
                </div>
              </div>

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
                  const returning = returningId === record.id;
                  return (
                    <WallRecord
                      key={record.id}
                      record={record}
                      number={getRecordNumberLabel(record)}
                      total={records.length}
                      state={returning ? 'returning' : flying ? 'flying' : lifted ? 'lifted' : 'idle'}
                      target={Boolean(targetId) && targetId === record.id}
                      onPlay={handleWallClick}
                    />
                  );
                })}
              </div>
            </section>
          </div>
        )}

        <p className="sr-only" aria-live="polite">{liveMessage}</p>
      </div>
    </div>
  );
}
