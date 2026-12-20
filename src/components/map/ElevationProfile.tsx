import React, { useMemo } from 'react';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import type { Route } from '../../data/routes';
import './ElevationProfile.css';
import { Icon } from '../icons/Icon';

interface ElevationProfileProps {
    route: Route;
}

export const ElevationProfile: React.FC<ElevationProfileProps> = ({ route }) => {
    // Distance along the track is computed by the parser on the full GPX.
    const data = useMemo(
        () => route.coords.map(([, , altitude, distance]) => ({ distance, altitude })),
        [route.coords],
    );

    const stats = useMemo(
        () =>
            data.length === 0
                ? null
                : {
                      minAlt: route.minAlt,
                      maxAlt: route.maxAlt,
                      totalDistance: route.distanceKm,
                      ascent: route.ascent,
                  },
        [data.length, route],
    );

    if (data.length === 0 || !stats) {
        return <div className="elevation-profile empty">Sin datos de elevación</div>;
    }

    return (
        <div className="elevation-profile">
            <div className="elevation-header">
                <h4 className="elevation-title">Perfil de Elevación</h4>
                <div className="elevation-stats">
                    <div className="elevation-stat">
                        <span className="stat-label">
                            <Icon name="ruler" /> Distancia
                        </span>
                        <span className="stat-value">{stats.totalDistance.toFixed(1)} km</span>
                    </div>
                    <div className="elevation-stat">
                        <span className="stat-label">
                            <Icon name="up" /> Desnivel +
                        </span>
                        <span className="stat-value">{stats.ascent} m</span>
                    </div>
                </div>
            </div>

            <div className="elevation-chart-container">
                <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="var(--border-color)"
                            opacity={0.5}
                        />
                        <XAxis
                            dataKey="distance"
                            type="number"
                            domain={[0, 'dataMax']}
                            tickFormatter={(v: number) => v.toFixed(1)}
                            label={{
                                value: 'Distancia (km)',
                                position: 'insideBottomRight',
                                offset: -5,
                            }}
                            tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                        />
                        <YAxis
                            label={{
                                value: 'Altitud (m)',
                                angle: -90,
                                position: 'insideLeft',
                                offset: 10,
                            }}
                            tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                        />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: 'var(--bg-primary)',
                                border: '1px solid var(--border-color)',
                                borderRadius: '6px',
                                color: 'var(--text-primary)',
                                fontSize: '12px',
                            }}
                            formatter={(value) => [`${value} m`, 'Altitud']}
                            labelFormatter={(value) => `${value} km`}
                        />
                        <Line
                            type="monotone"
                            dataKey="altitude"
                            stroke="var(--primary-color, #007bff)"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>

            <div className="elevation-details">
                <div className="elevation-detail-item">
                    <span className="detail-label">
                        <Icon name="mountain" /> Máximo
                    </span>
                    <span className="detail-value">{stats.maxAlt} m</span>
                </div>
                <div className="elevation-detail-item">
                    <span className="detail-label">
                        <Icon name="pin" /> Mínimo
                    </span>
                    <span className="detail-value">{stats.minAlt} m</span>
                </div>
                <div className="elevation-detail-item">
                    <span className="detail-label">
                        <Icon name="ruler" /> Total
                    </span>
                    <span className="detail-value">{stats.totalDistance.toFixed(1)} km</span>
                </div>
            </div>
        </div>
    );
};
