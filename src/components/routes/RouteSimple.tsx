import { Marker, Polyline, Popup, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { getColorByAltitude, getColorByYear, ROUTE_PANES } from './routeStyle';
import Waypoint from './waypoint.svg';
import React, { useMemo } from 'react';
import { useFilter } from '../../context/FilterContext';
import { ROUTE_YEARS, routeYear, type Route } from '../../data/routes';
import './RouteSimple.css';
import { Icon } from '../icons/Icon';

interface Props {
    route: Route;
    // True when the selected route is on the map, so the others are dimmed.
    hasSelection: boolean;
}

export const RouteSimple: React.FC<Props> = ({ route, hasSelection }) => {
    const { id: routeId, name, maxAlt: topAltitude } = route;
    const [isHovered, setIsHovered] = React.useState(false);
    const { zoomLevel, selectedRouteId, setSelectedRouteId, colorMode } = useFilter();
    const isSelected = routeId === selectedRouteId;
    const positions = useMemo(
        () => route.coords.map(([lat, lng]) => [lat, lng] as [number, number]),
        [route.coords],
    );
    const year = routeYear(route);

    const waypointIcon = useMemo(() => {
        const value = new Number((25 * zoomLevel) / 20).valueOf();
        return L.icon({
            iconUrl: Waypoint,
            iconSize: [value, value],
            className: 'waypoint-marker',
        });
    }, [zoomLevel]);

    const casingRef = React.useRef<L.Polyline>(null);
    const lineRef = React.useRef<L.Polyline>(null);
    const isDimmed = hasSelection && !isSelected;

    // Colour by the route's highest point on a fixed scale shared with the legend,
    // or by the year of the hike when the timeline asks for it.
    const baseColor = useMemo(
        () =>
            colorMode === 'year'
                ? getColorByYear(year, ROUTE_YEARS)
                : getColorByAltitude(topAltitude),
        [colorMode, year, topAltitude],
    );

    const { lineOptions, casingOptions } = useMemo(() => {
        const weight = isSelected ? 6 : isHovered ? 6 : 4;
        const opacity = isDimmed && !isHovered ? 0.35 : 1;
        return {
            lineOptions: {
                color: baseColor,
                weight,
                opacity,
                lineCap: 'round' as const,
                lineJoin: 'round' as const,
            },
            casingOptions: {
                color: '#ffffff',
                weight: weight + 4,
                opacity: opacity * 0.9,
                lineCap: 'round' as const,
                lineJoin: 'round' as const,
            },
        };
    }, [baseColor, isHovered, isSelected, isDimmed]);

    const bringToFront = () => {
        casingRef.current?.bringToFront();
        lineRef.current?.bringToFront();
    };

    React.useEffect(() => {
        if (isSelected) bringToFront();
    }, [isSelected]);

    return (
        <>
            {isHovered && (
                <Tooltip sticky className="route-tooltip hover">
                    <div className="tooltip-content">
                        <strong>{name}</strong>
                        <span>
                            <Icon name="mountain" /> {topAltitude} m
                            {year !== null && (
                                <>
                                    {' · '}
                                    <Icon name="calendar" /> {year}
                                </>
                            )}
                        </span>
                    </div>
                </Tooltip>
            )}
            {(isHovered || isSelected) && (
                <>
                    <Marker position={positions[0]} icon={waypointIcon}>
                        <Popup className="route-popup">
                            <div>
                                <strong>{name}</strong>
                                <p style={{ margin: '4px 0 0 0', fontSize: '12px' }}>
                                    <Icon name="pin" /> Inicio: {route.coords[0][2]} m
                                </p>
                            </div>
                        </Popup>
                    </Marker>
                    <Marker position={route.peak} icon={waypointIcon}>
                        <Popup className="route-popup">
                            <div>
                                <strong>Pico Máximo</strong>
                                <p style={{ margin: '4px 0 0 0', fontSize: '12px' }}>
                                    <Icon name="mountain" /> Altitud: {topAltitude} m
                                </p>
                            </div>
                        </Popup>
                    </Marker>
                </>
            )}
            {isSelected && (
                <Tooltip sticky className="route-tooltip selected">
                    <div className="tooltip-content">
                        <strong>{name}</strong> ✓
                    </div>
                </Tooltip>
            )}
            <Polyline
                ref={casingRef}
                pane={ROUTE_PANES.casing}
                pathOptions={casingOptions}
                positions={positions}
                interactive={false}
            />
            <Polyline
                ref={lineRef}
                pane={ROUTE_PANES.line}
                pathOptions={lineOptions}
                positions={positions}
                interactive={false}
            />
            {/* Wide transparent line: easier to hover on desktop and tap on mobile */}
            <Polyline
                pane={ROUTE_PANES.hit}
                pathOptions={{ color: '#000', opacity: 0, weight: 18 }}
                positions={positions}
                interactive={true}
                eventHandlers={{
                    mouseover: () => {
                        setIsHovered(true);
                        bringToFront();
                    },
                    mouseout: () => {
                        setIsHovered(false);
                    },
                    click: () => {
                        setSelectedRouteId(routeId);
                    },
                }}
            />
        </>
    );
};
