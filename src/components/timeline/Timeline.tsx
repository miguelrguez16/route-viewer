import React, { useEffect, useMemo, useState } from 'react';
import { useFilter } from '../../context/FilterContext';
import { ROUTES, ROUTE_YEARS, routeYear } from '../../data/routes';
import { useVisibleRoutes } from '../../hook/useVisibleRoutes';
import { getColorByYear } from '../routes/routeStyle';
import './Timeline.css';
import { Icon } from '../icons/Icon';

const PLAY_STEP_MS = 1800;

const formatKm = (km: number) => km.toLocaleString('es-ES', { maximumFractionDigits: 0 });

// Routes and km per year, over all routes, for the bars.
const PER_YEAR = ROUTE_YEARS.map((year) => {
    const routes = ROUTES.filter((r) => routeYear(r) === year);
    return { year, count: routes.length, km: routes.reduce((s, r) => s + r.distanceKm, 0) };
});
const MAX_KM = Math.max(...PER_YEAR.map((y) => y.km), 1);

export const Timeline: React.FC = () => {
    const { selectedYear, setSelectedYear, colorMode, setColorMode } = useFilter();
    const visibleRoutes = useVisibleRoutes();
    const [isPlaying, setIsPlaying] = useState(false);

    const summary = useMemo(
        () => ({
            count: visibleRoutes.length,
            km: visibleRoutes.reduce((s, r) => s + r.distanceKm, 0),
            ascent: visibleRoutes.reduce((s, r) => s + r.ascent, 0),
        }),
        [visibleRoutes],
    );

    // Play: show one year after the other, then go back to all years.
    useEffect(() => {
        if (!isPlaying) return;
        const timer = setTimeout(
            () => {
                const index = selectedYear === null ? -1 : ROUTE_YEARS.indexOf(selectedYear);
                if (index + 1 < ROUTE_YEARS.length) {
                    setSelectedYear(ROUTE_YEARS[index + 1]);
                } else {
                    setSelectedYear(null);
                    setIsPlaying(false);
                }
            },
            selectedYear === null ? 0 : PLAY_STEP_MS,
        );
        return () => clearTimeout(timer);
    }, [isPlaying, selectedYear, setSelectedYear]);

    const selectYear = (year: number | null) => {
        setIsPlaying(false);
        setSelectedYear(year);
    };

    const togglePlay = () => {
        if (!isPlaying) setSelectedYear(null);
        setIsPlaying(!isPlaying);
    };

    return (
        <div className="timeline" aria-label="Línea temporal">
            <div className="timeline-header">
                <span className="timeline-title">
                    <Icon name="calendar" /> Línea temporal
                </span>
                <span className="timeline-summary">
                    {summary.count} {summary.count === 1 ? 'ruta' : 'rutas'} ·{' '}
                    {formatKm(summary.km)} km · +{summary.ascent.toLocaleString('es-ES')} m
                </span>
                <div className="timeline-actions">
                    <button
                        className={`timeline-action ${colorMode === 'year' ? 'active' : ''}`}
                        onClick={() => setColorMode(colorMode === 'year' ? 'altitude' : 'year')}
                        aria-pressed={colorMode === 'year'}
                        title="Colorear las rutas por año"
                        aria-label="Colorear las rutas por año"
                    >
                        <Icon name="palette" />
                    </button>
                    <button
                        className={`timeline-action ${isPlaying ? 'active' : ''}`}
                        onClick={togglePlay}
                        title={isPlaying ? 'Pausar' : 'Recorrer los años uno a uno'}
                        aria-label={isPlaying ? 'Pausar' : 'Recorrer los años uno a uno'}
                    >
                        <Icon name={isPlaying ? 'pause' : 'play'} />
                    </button>
                </div>
            </div>

            <div className="timeline-years" role="group" aria-label="Filtrar por año">
                <button
                    className={`timeline-year ${selectedYear === null ? 'active' : ''}`}
                    onClick={() => selectYear(null)}
                    aria-pressed={selectedYear === null}
                >
                    <span className="timeline-bar-track" />
                    <span className="timeline-year-label">Todos</span>
                    <span className="timeline-year-count">{ROUTES.length}</span>
                </button>
                {PER_YEAR.map(({ year, count, km }) => (
                    <button
                        key={year}
                        className={`timeline-year ${selectedYear === year ? 'active' : ''}`}
                        onClick={() => selectYear(selectedYear === year ? null : year)}
                        aria-pressed={selectedYear === year}
                        title={`${year}: ${count} ${count === 1 ? 'ruta' : 'rutas'}, ${formatKm(km)} km`}
                    >
                        <span className="timeline-bar-track">
                            <span
                                className="timeline-bar"
                                style={{
                                    height: `${Math.max(8, (km / MAX_KM) * 100)}%`,
                                    background:
                                        colorMode === 'year'
                                            ? getColorByYear(year, ROUTE_YEARS)
                                            : undefined,
                                }}
                            />
                        </span>
                        <span className="timeline-year-label">{year}</span>
                        <span className="timeline-year-count">{count}</span>
                    </button>
                ))}
            </div>
        </div>
    );
};
