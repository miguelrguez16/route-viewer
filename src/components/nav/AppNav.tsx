import type { ReactNode } from 'react';
import { ThemeToggle } from '../theme/ThemeToggle';
import { AppLink } from '../../hook/useAppPath';
import { Icon, type IconName } from '../icons/Icon';
import './AppNav.css';

export type Section = 'inicio' | 'cumbres' | 'salidas';

// The section on screen shows its icon filled; the others, outlined.
const SECTIONS: { id: Section; to: string; label: string; icon: IconName; outline: IconName }[] = [
    { id: 'inicio', to: '/', label: 'Inicio', icon: 'home', outline: 'homeOutline' },
    {
        id: 'cumbres',
        to: '/cordales',
        label: 'Cumbres',
        icon: 'mountain',
        outline: 'mountainOutline',
    },
    {
        id: 'salidas',
        to: '/rutas-2027',
        label: 'Salidas 2027',
        icon: 'calendar',
        outline: 'calendarOutline',
    },
];

// The bar at the bottom on phones shows the icons alone; the label stays for
// screen readers and as a tooltip.
const NavLinks = ({ current, className }: { current: Section; className: string }) => (
    <nav className={className} aria-label="Secciones">
        {SECTIONS.map((s) => (
            <AppLink
                key={s.id}
                to={s.to}
                title={s.label}
                aria-label={s.label}
                className={s.id === current ? 'active' : ''}
                aria-current={s.id === current ? 'page' : undefined}
            >
                <Icon name={s.id === current ? s.icon : s.outline} className="app-icon" />
                <span className="app-nav-label">{s.label}</span>
            </AppLink>
        ))}
    </nav>
);

// The frame of every screen: a header with the sections and the theme button
// on top and, on phones, the sections in a bar at the bottom instead, where
// the thumb reaches them.
export const AppShell = ({ current, children }: { current: Section; children: ReactNode }) => (
    <div className="app-shell">
        <header className="app-header">
            <AppLink to="/" className="app-brand">
                <Icon name="mountain" className="app-icon" /> Route Viewer
            </AppLink>
            <NavLinks current={current} className="app-nav app-nav-top" />
            <ThemeToggle />
        </header>
        <div className="app-content">{children}</div>
        <NavLinks current={current} className="app-nav app-nav-bottom" />
    </div>
);
