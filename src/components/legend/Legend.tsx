import React, { useState } from 'react';
import './Legend.css';
import { ALTITUDE_SCALE_MAX, altitudeGradientCss, getColorByYear } from '../routes/routeStyle';
import { useFilter } from '../../context/FilterContext';
import { ROUTE_YEARS } from '../../data/routes';
import { Icon } from '../icons/Icon';

interface LegendProps {
    maxAltitude?: number;
}

export const Legend: React.FC<LegendProps> = ({ maxAltitude = ALTITUDE_SCALE_MAX }) => {
    // Start collapsed on phones/tablets so the legend does not cover the map.
    const [isExpanded, setIsExpanded] = useState(
        () => typeof window === 'undefined' || !window.matchMedia('(max-width: 768px)').matches,
    );

    const { colorMode, setColorMode } = useFilter();
    const altitudeStops = [0, 500, 1000, 1500, 2000, maxAltitude];

    return (
        <div className="legend">
            <div className="legend-title">
                <span>Leyenda</span>
                <button
                    className="legend-toggle-btn"
                    onClick={() => setIsExpanded(!isExpanded)}
                    title={isExpanded ? 'Plegar' : 'Desplegar'}
                    aria-label={isExpanded ? 'Plegar leyenda' : 'Desplegar leyenda'}
                >
                    {isExpanded ? '−' : '+'}
                </button>
            </div>

            {isExpanded && (
                <div className="legend-content">
                    {colorMode === 'altitude' ? (
                        <div className="legend-section">
                            <div className="legend-item-title">Altitud máxima (m)</div>
                            <div
                                className="altitude-gradient"
                                style={{ background: altitudeGradientCss() }}
                            />
                            <div className="altitude-labels">
                                {altitudeStops.map((alt) => (
                                    <span key={alt} className="altitude-label">
                                        {alt.toLocaleString('es-ES')}
                                    </span>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="legend-section">
                            <div className="legend-item-title">Año de la ruta</div>
                            <div className="year-swatches">
                                {ROUTE_YEARS.map((year) => (
                                    <span key={year} className="year-swatch">
                                        <span
                                            className="year-swatch-color"
                                            style={{
                                                background: getColorByYear(year, ROUTE_YEARS),
                                            }}
                                        />
                                        {year}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="legend-section mt-3">
                        <div className="legend-item-title">Interacción</div>
                        <div className="legend-item">
                            <div className="line-sample default-line">
                                <span />
                            </div>
                            <span>Ruta</span>
                        </div>
                        <div className="legend-item">
                            <div className="line-sample hover-line">
                                <span />
                            </div>
                            <span>Ruta resaltada o seleccionada</span>
                        </div>
                        <div className="legend-item">
                            <div className="marker-sample">
                                <Icon name="pin" />
                            </div>
                            <span>Inicio / punto más alto</span>
                        </div>
                    </div>

                    <div className="legend-section mt-3">
                        <div className="legend-item-title">Colorear rutas por</div>
                        {(['altitude', 'year'] as const).map((mode) => (
                            <div className="legend-item" key={mode}>
                                <input
                                    type="radio"
                                    name="color-mode"
                                    id={`color-mode-${mode}`}
                                    checked={colorMode === mode}
                                    onChange={() => setColorMode(mode)}
                                    className="legend-checkbox"
                                />
                                <label htmlFor={`color-mode-${mode}`}>
                                    {mode === 'altitude' ? 'Altitud máxima' : 'Año'}
                                </label>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
