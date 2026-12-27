import { Link } from 'react-router-dom';
import Cassette from '../components/Cassette.jsx';
import skills from '../data/skills.json';
import { MIXTAPES, getRecordsForSkill, projectsPath } from '../lib/records.js';

const skillByName = new Map(skills.map((skill) => [skill.name, skill]));

function SkillCard({ skill }) {
  const count = getRecordsForSkill(skill.name).length;

  if (count === 0) {
    return (
      <div className="skill-card is-unlinked" role="group" aria-label={`${skill.name}: no public record yet`}>
        <Cassette skill={skill} />
      </div>
    );
  }

  return (
    <Link
      className="skill-card"
      to={projectsPath({ skill: skill.name })}
      aria-label={`${skill.name} — open the records that use it.`}
    >
      <Cassette skill={skill} />
    </Link>
  );
}

export default function Skills() {
  return (
    <div className="skills-page">
      <div className="hero-text page-head skills-head">
        <h1>My Skills:</h1>
      </div>

      <div className="mixtapes">
        {MIXTAPES.map((tape) => {
          const tapeSkills = tape.skills.map((name) => skillByName.get(name)).filter(Boolean);

          return (
            <section
              key={tape.id}
              id={`tape-${tape.id}`}
              className="mixtape"
              aria-labelledby={`tape-${tape.id}-title`}
              style={{ '--tape-accent': tape.accent, '--tape-cols': tape.columns }}
            >
              <header className="mixtape-head">
                <h2 id={`tape-${tape.id}-title`} className="mixtape-sign">
                  <span className="mixtape-sign-hanger">
                    <span className="mixtape-sign-sway">
                      <span className="mixtape-sign-string" aria-hidden="true" />
                      <span className="mixtape-sign-board">
                        <span className="mixtape-sign-wear" aria-hidden="true" />
                        {tape.title}
                      </span>
                    </span>
                  </span>
                </h2>
              </header>

              <div className="mixtape-tracks">
                {tapeSkills.map((skill) => (
                  <SkillCard key={skill.name} skill={skill} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
