import React, { useState } from 'react';
import './Legend.css';
import { ALTITUDE_SCALE_MAX, altitudeGradientCss } from '../routes/routeStyle';

interface LegendProps {
    maxAltitude?: number;
}

export const Legend: React.FC<LegendProps> = ({ maxAltitude = ALTITUDE_SCALE_MAX }) => {
    // Start collapsed on phones/tablets so the legend does not cover the map.
    const [isExpanded, setIsExpanded] = useState(
        () => typeof window === 'undefined' || !window.matchMedia('(max-width: 768px)').matches
    );

    const altitudeStops = [0, 500, 1000, 1500, 2000, maxAltitude];

    return (
        <div className="legend">
            <div className="legend-title">
                <span>Legend</span>
                <button 
                    className="legend-toggle-btn"
                    onClick={() => setIsExpanded(!isExpanded)}
                    title={isExpanded ? 'Collapse' : 'Expand'}
                    aria-label="Toggle legend"
                >
                    {isExpanded ? '−' : '+'}
                </button>
            </div>
            
            {isExpanded && (
                <div className="legend-content">
                    <div className="legend-section">
                        <div className="legend-item-title">Max. altitude (m)</div>
                        <div
                            className="altitude-gradient"
                            style={{ background: altitudeGradientCss() }}
                        />
                        <div className="altitude-labels">
                            {altitudeStops.map((alt) => (
                                <span key={alt} className="altitude-label">
                                    {alt.toLocaleString()}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="legend-section mt-3">
                        <div className="legend-item-title">Interaction</div>
                        <div className="legend-item">
                            <div className="line-sample default-line"><span /></div>
                            <span>Normal route</span>
                        </div>
                        <div className="legend-item">
                            <div className="line-sample hover-line"><span /></div>
                            <span>Route on hover / selected</span>
                        </div>
                        <div className="legend-item">
                            <div className="marker-sample">📍</div>
                            <span>Start / Peak</span>
                        </div>
                    </div>

                    <div className="legend-section mt-3">
                        <div className="legend-item-title">Options</div>
                        <div className="legend-item">
                            <input 
                                type="checkbox" 
                                id="show-elevation" 
                                defaultChecked 
                                className="legend-checkbox"
                            />
                            <label htmlFor="show-elevation">Show altitude</label>
                        </div>
                        <div className="legend-item">
                            <input 
                                type="checkbox" 
                                id="show-markers" 
                                defaultChecked 
                                className="legend-checkbox"
                            />
                            <label htmlFor="show-markers">Show markers</label>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
