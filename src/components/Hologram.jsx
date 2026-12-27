import { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { projectsPath } from '../lib/records.js';

function formatRecordDate(date) {
  if (!date) return '';
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function prettyHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Hologram({ record, number, total, accent, onClose, returnFocusRef }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  const requestClose = useCallback(() => {
    onClose();
    requestAnimationFrame(() => {
      const target = returnFocusRef?.current;
      if (target?.isConnected) target.focus({ preventScroll: true });
    });
  }, [onClose, returnFocusRef]);

  useEffect(() => {
    const root = document.documentElement;
    const previousHtmlOverflow = root.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    // The page scrolls on <html> (it has an explicit overflow-y), so lock both.
    root.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        requestClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)]
        .filter((el) => el.getClientRects().length > 0);
      if (items.length === 0) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      root.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [requestClose]);

  const tags = record.tags ?? [];
  const recordSkills = record.skills ?? [];
  const githubUrl = record.repo ? `https://github.com/Mirvo19/${record.repo}` : null;
  const linkCount = (githubUrl ? 1 : 0) + (record.liveUrl ? 1 : 0);
  const dateLabel = formatRecordDate(record.date);

  return (
    <div className="holo-layer" style={{ '--holo-accent': accent }}>
      <div className="holo-backdrop" onClick={requestClose} aria-hidden="true" />

      <div
        className="holo-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="holo-title"
        ref={panelRef}
        tabIndex={-1}
      >
        <span className="holo-scan" aria-hidden="true" />

        <header className="holo-head">
          <p className="holo-kicker">
            <span className="holo-led" aria-hidden="true" />
            <span>Now spinning</span>
            <span className="holo-sep" aria-hidden="true">/</span>
            <span>Rec {number} / {total}</span>
            {dateLabel && (
              <>
                <span className="holo-sep" aria-hidden="true">/</span>
                <span>{dateLabel}</span>
              </>
            )}
          </p>
          <button
            ref={closeRef}
            type="button"
            className="holo-close"
            onClick={requestClose}
            aria-label="Close liner notes"
          >
            <span className="holo-close-key" aria-hidden="true">Esc</span>
            <span className="holo-close-x" aria-hidden="true">×</span>
          </button>
        </header>

        <div className="holo-body">
          <h2 id="holo-title" className="holo-title">{record.title}</h2>

          <dl className="holo-stats" aria-label="Record stats">
            <div className="holo-stat">
              <dt>Year</dt>
              <dd>{record.year}</dd>
            </div>
            <div className="holo-stat">
              <dt>Stack</dt>
              <dd>{tags.length}<span className="holo-stat-unit">{tags.length === 1 ? 'tag' : 'tags'}</span></dd>
            </div>
            <div className="holo-stat">
              <dt>Skills</dt>
              <dd>{recordSkills.length}<span className="holo-stat-unit">{recordSkills.length === 1 ? 'skill' : 'skills'}</span></dd>
            </div>
            <div className="holo-stat">
              <dt>Links</dt>
              <dd>{linkCount}<span className="holo-stat-unit">{linkCount === 1 ? 'link' : 'links'}</span></dd>
            </div>
          </dl>

          <div className="holo-story">
            <section className="holo-row">
              <h3 className="holo-row-label">Problem</h3>
              <p className="holo-row-text">{record.problem}</p>
            </section>
            <section className="holo-row">
              <h3 className="holo-row-label">What I decided</h3>
              <p className="holo-row-text">{record.decision}</p>
            </section>
            <section className="holo-row">
              <h3 className="holo-row-label">Result</h3>
              <p className="holo-row-text">{record.result}</p>
            </section>
          </div>

          <div className="holo-facts">
            {tags.length > 0 && (
              <section className="holo-fact" aria-label="Stack">
                <h3 className="holo-fact-label">Stack</h3>
                <ul className="holo-chips">
                  {tags.map((tag) => <li className="holo-chip" key={tag}>{tag}</li>)}
                </ul>
              </section>
            )}
            {recordSkills.length > 0 && (
              <section className="holo-fact" aria-label="Skills">
                <h3 className="holo-fact-label">Skills</h3>
                <ul className="holo-chips">
                  {recordSkills.map((skillName) => (
                    <li key={skillName}>
                      <Link
                        className="holo-chip holo-chip-skill"
                        to={projectsPath({ skill: skillName, record: record.id })}
                        aria-label={`${skillName} — filter the wall by this skill`}
                      >
                        {skillName}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <div className="holo-links" aria-label="Project links">
            {githubUrl && (
              <a
                className="holo-link"
                href={githubUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`${record.title} on GitHub (opens in a new tab)`}
              >
                <span className="holo-link-kind">GitHub</span>
                <span className="holo-link-value">Mirvo19/{record.repo}</span>
                <span className="holo-link-arrow" aria-hidden="true">↗</span>
              </a>
            )}
            {record.liveUrl && (
              <a
                className="holo-link holo-link-live"
                href={record.liveUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`${record.title}: ${record.liveLabel ?? 'live site'} (opens in a new tab)`}
              >
                <span className="holo-link-kind">{record.liveLabel ?? 'Live site'}</span>
                <span className="holo-link-value">{prettyHost(record.liveUrl)}</span>
                <span className="holo-link-arrow" aria-hidden="true">↗</span>
              </a>
            )}
            {!githubUrl && !record.liveUrl && (
              <span className="holo-link is-static">
                <span className="holo-link-kind">Source</span>
                <span className="holo-link-value">This site — no external link yet</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
