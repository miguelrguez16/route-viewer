import { Marker, Polyline, Popup, Tooltip } from "react-leaflet";
import L from "leaflet";
import { getColorByAltitude, ROUTE_PANES } from "./routeStyle";
import Waypoint from "./waypoint.svg";
import React, { useMemo } from "react";
import { useFilter } from '../../context/FilterContext';
import './RouteSimple.css';

interface Props {
    name: string;
    coordinates: {
        lat: number;
        lng: number;
        alt: number;
    }[];
    topAltitude: number;
    routeId?: string;
}

export const RouteSimple: React.FC<Props> = ({
    name,
    coordinates,
    topAltitude,
    routeId,
}) => {
    const [isHovered, setIsHovered] = React.useState(false);
    const { zoomLevel, selectedRouteId, setSelectedRouteId } = useFilter();
    const isSelected = routeId === selectedRouteId;

    const waypointIcon = useMemo(() => {
        const value = new Number(25 * zoomLevel / 20).valueOf();
        return L.icon({
            iconUrl: Waypoint,
            iconSize: [value, value],
            className: 'waypoint-marker'
        });
    }, [zoomLevel]);

    const casingRef = React.useRef<L.Polyline>(null);
    const lineRef = React.useRef<L.Polyline>(null);
    const isDimmed = selectedRouteId !== null && !isSelected;

    // Colour by the route's highest point on a fixed scale shared with the legend.
    const baseColor = useMemo(() => getColorByAltitude(topAltitude), [topAltitude]);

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
                        <span>🏔️ {topAltitude}m</span>
                    </div>
                </Tooltip>
            )}
            {(isHovered || isSelected) && (
                <>
                    <Marker position={coordinates[0]} icon={waypointIcon}>
                        <Popup className="route-popup">
                            <div>
                                <strong>{name}</strong>
                                <p style={{ margin: '4px 0 0 0', fontSize: '12px' }}>
                                    📍 Inicio: {Math.round(coordinates[0].alt)}m
                                </p>
                            </div>
                        </Popup>
                    </Marker>
                    <Marker
                        position={
                            coordinates.find((coord) => coord.alt === topAltitude) ??
                            coordinates[0]
                        }
                        icon={waypointIcon}
                    >
                        <Popup className="route-popup">
                            <div>
                                <strong>Pico Máximo</strong>
                                <p style={{ margin: '4px 0 0 0', fontSize: '12px' }}>
                                    🏔️ Altitud: {topAltitude}m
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
                positions={coordinates}
                interactive={false}
            />
            <Polyline
                ref={lineRef}
                pane={ROUTE_PANES.line}
                pathOptions={lineOptions}
                positions={coordinates}
                interactive={false}
            />
            {/* Wide transparent line: easier to hover on desktop and tap on mobile */}
            <Polyline
                pane={ROUTE_PANES.hit}
                pathOptions={{ color: '#000', opacity: 0, weight: 18 }}
                positions={coordinates}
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
                        if (routeId) {
                            setSelectedRouteId(routeId);
                        }
                    }
                }}
            />
        </>
    );
};
