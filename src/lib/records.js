import records from '../data/records.json';
import skills from '../data/skills.json';

export { records, skills };

export const MIXTAPES = [
  {
    id: 'interfaces',
    number: '01',
    title: 'Interfaces',
    accent: '#f07f6f',
    columns: 4,
    blurb: 'Markup, styling and browser logic: the layer people actually see and touch.',
    skills: ['HTML', 'CSS3', 'JS', 'React'],
  },
  {
    id: 'backend',
    number: '02',
    title: 'Backend',
    accent: '#6fa8ec',
    columns: 4,
    blurb: 'Schemas, APIs and the server-side plumbing that keep the data moving.',
    skills: ['PostgreSQL', 'Redis', 'Django', 'Flask'],
  },
  {
    id: 'cloud-delivery',
    number: '03',
    title: 'Cloud and delivery',
    accent: '#e6b85c',
    columns: 3,
    blurb: 'Where it runs, how it ships and the tools that keep it reachable.',
    skills: ['AWS', 'Azure', 'Docker', 'NGINX', 'Git', 'Linux'],
  },
  {
    id: 'hardware',
    number: '04',
    title: 'Hardware',
    accent: '#86c17a',
    columns: 3,
    blurb: 'Firmware, microcontrollers and code that talks to sensors and motors.',
    skills: ['C', 'C++', 'Arduino'],
  },
];

const skillByName = new Map(skills.map((skill) => [skill.name, skill]));
const tapeById = new Map(MIXTAPES.map((tape) => [tape.id, tape]));
const recordNumberById = new Map(records.map((record, index) => [record.id, index + 1]));

export function getSkill(name) {
  return skillByName.get(name) ?? null;
}

export function getTape(id) {
  return tapeById.get(id) ?? null;
}

export function getRecordNumber(id) {
  return recordNumberById.get(id) ?? null;
}

export function getRecordsForSkill(name) {
  return records.filter((record) => record.skills.includes(name));
}

export function getRecordsForTape(tapeOrId) {
  const tape = typeof tapeOrId === 'string' ? tapeById.get(tapeOrId) : tapeOrId;
  if (!tape) return [];
  return records.filter((record) => record.skills.some((name) => tape.skills.includes(name)));
}

const ACCENT_PRIORITY = ['backend', 'hardware', 'interfaces', 'cloud-delivery'];

export function getTapeForRecord(record) {
  for (const id of ACCENT_PRIORITY) {
    const tape = tapeById.get(id);
    if (tape && record.skills.some((name) => tape.skills.includes(name))) return tape;
  }
  return null;
}

export function projectsPath({ skill, tape, record } = {}) {
  const params = new URLSearchParams();
  if (skill) params.set('skill', skill);
  if (tape) params.set('tape', tape);
  const query = params.toString();
  return `/projects${query ? `?${query}` : ''}${record ? `#${record}` : ''}`;
}
