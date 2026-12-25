import Cassette from '../components/Cassette.jsx';
import skills from '../data/skills.json';

export default function Skills() {
  return (
    <>
      <div className="hero-text">
        <h1>My Skills:</h1>
      </div>
      <div id="shelf">
        {skills.map((skill) => (
          <Cassette key={skill.name} skill={skill} />
        ))}
      </div>
    </>
  );
}
