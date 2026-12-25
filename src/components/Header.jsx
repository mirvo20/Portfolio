import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';

const links = [
  { id: 'btn1', to: '/', label: 'Home', className: '' },
  { id: 'btn2', to: '/contact', label: 'contact', className: 'contact-btn' },
  { id: 'btn3', to: '/skills', label: 'Skills', className: 'skills-btn' },
  { id: 'btn4', to: '/projects', label: 'Projects', className: 'project-btn' },
];

export default function Header() {
  const { pathname } = useLocation();

  const isActive = (to) => (to === '/' ? pathname === '/' : pathname.startsWith(to));

  return (
    <div className="header-btn">
      {links.map((link) => (
        <Fragment key={link.id}>
          <Link to={link.to}>
            <button
              id={link.id}
              className={[link.className, isActive(link.to) ? 'selected' : ''].filter(Boolean).join(' ')}
            >
              {link.label}
            </button>
          </Link>{' '}
        </Fragment>
      ))}
    </div>
  );
}
