import React from 'react';
import { useFilter } from '../../context/FilterContext';
import './ThemeToggle.css';
import { Icon } from '../icons/Icon';

export const ThemeToggle: React.FC = () => {
    const { theme, setTheme } = useFilter();

    return (
        <button
            className="theme-toggle"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            title={`Cambiar a tema ${theme === 'light' ? 'oscuro' : 'claro'}`}
            aria-label="Cambiar tema"
        >
            {theme === 'light' ? (
                <Icon name="moon" className="theme-icon" />
            ) : (
                <Icon name="sun" className="theme-icon" />
            )}
        </button>
    );
};
