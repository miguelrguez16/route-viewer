import React from 'react';
import { useFilter } from '../../context/FilterContext';
import { ElevationProfile } from '../map/ElevationProfile';
import { formatDate, formatDuration, gpxUrl, type Route } from '../../data/routes';
import './RouteInfo.css';

interface RouteInfoProps {
    route: Route | null;
}

export const RouteInfo: React.FC<RouteInfoProps> = ({ route }) => {
    const { setSelectedRouteId, favorites, toggleFavorite } = useFilter();
    const [showElevation, setShowElevation] = React.useState(false);

    if (!route) {
        return (
            <div className="route-info empty">
                <div className="route-info-placeholder">
                    <p>📍 Haz clic en una ruta para ver sus datos</p>
                </div>
            </div>
        );
    }

    const isFavorite = favorites.includes(route.id);
    const items = [
        { label: '📏 Distancia', value: `${route.distanceKm.toFixed(1)} km` },
        { label: '⏱️ Duración', value: formatDuration(route.durationMin) },
        { label: '↗️ Desnivel +', value: `${route.ascent} m` },
        { label: '↘️ Desnivel −', value: `${route.descent} m` },
        { label: '🏔️ Altitud máx.', value: `${route.maxAlt} m` },
        { label: '📍 Altitud mín.', value: `${route.minAlt} m` },
    ];

    return (
        <div className="route-info visible">
            <div className="route-info-header">
                <div className="route-info-heading">
                    <h3 className="route-info-title">{route.name}</h3>
                    <span className="route-info-date">📅 {formatDate(route.date)}</span>
                </div>
                <button
                    className="route-info-close"
                    onClick={() => setSelectedRouteId(null)}
                    aria-label="Cerrar"
                >
                    ×
                </button>
            </div>

            <div className="route-info-content">
                <div className="route-info-tabs">
                    <button
                        className={`route-info-tab ${!showElevation ? 'active' : ''}`}
                        onClick={() => setShowElevation(false)}
                    >
                        📊 Datos
                    </button>
                    <button
                        className={`route-info-tab ${showElevation ? 'active' : ''}`}
                        onClick={() => setShowElevation(true)}
                    >
                        📈 Elevación
                    </button>
                </div>

                {!showElevation ? (
                    <>
                        <div className="route-info-grid">
                            {items.map((item) => (
                                <div className="route-info-item" key={item.label}>
                                    <span className="route-info-label">{item.label}</span>
                                    <span className="route-info-value">{item.value}</span>
                                </div>
                            ))}
                        </div>
                        {route.description && (
                            <p className="route-info-description">{route.description}</p>
                        )}
                    </>
                ) : (
                    <ElevationProfile route={route} />
                )}
            </div>

            <div className="route-info-footer">
                <a
                    className="route-info-btn primary"
                    href={gpxUrl(route)}
                    download={`${route.id}.gpx`}
                >
                    📥 GPX
                </a>
                {route.url && (
                    <a
                        className="route-info-btn secondary"
                        href={route.url}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        🔗 Wikiloc
                    </a>
                )}
                <button
                    className={`route-info-btn secondary ${isFavorite ? 'active' : ''}`}
                    onClick={() => toggleFavorite(route.id)}
                    aria-pressed={isFavorite}
                >
                    {isFavorite ? '❤️ Favorita' : '🤍 Favorita'}
                </button>
            </div>
        </div>
    );
};
