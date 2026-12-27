import { Link, useLocation } from 'react-router-dom';

const links = [
  { id: 'btn1', to: '/', label: 'Home' },
  { id: 'btn2', to: '/skills', label: 'Skills' },
  { id: 'btn3', to: '/projects', label: 'Projects' },
  { id: 'btn4', to: '/contact', label: 'Contact' },
];

export default function Header() {
  const { pathname } = useLocation();

  const isActive = (to) => (to === '/' ? pathname === '/' : pathname.startsWith(to));

  return (
    <nav className="header-btn" aria-label="Primary">
      {links.map((link) => {
        const active = isActive(link.to);

        return (
          <Link
            key={link.id}
            id={link.id}
            to={link.to}
            className={`nav-key${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className="nav-led" aria-hidden="true" />
            <span className="nav-label">{link.label}</span>
            <span className="nav-grip" aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
