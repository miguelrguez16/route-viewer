import { useEffect, useMemo } from 'react';
import { CircleMarker, MapContainer, Polygon, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { isTechoVisited, type Concejo } from '../../data/concejos';
import { LayerSelector } from '../map/LayerSelector';
import { ASTURIAS_CENTER } from '../../data/points';

const COLORS = { visited: '#15803d', pending: '#dc2626', selected: '#2563eb' };

const FIT_OPTIONS: L.FitBoundsOptions = {
    paddingTopLeft: [40, 40],
    paddingBottomRight: [40, 44],
};

const boundsOf = (concejos: Concejo[]) =>
    L.latLngBounds(concejos.flatMap((c) => c.outline.flatMap((rings) => rings[0])));

// The whole of Asturias, or the concejo picked, and again when the map
// changes size while it showed all of it.
const FitView = ({ concejos, selected }: { concejos: Concejo[]; selected: Concejo | null }) => {
    const map = useMap();
    const all = useMemo(() => boundsOf(concejos), [concejos]);
    useEffect(() => {
        if (selected) {
            map.flyToBounds(boundsOf([selected]), { ...FIT_OPTIONS, maxZoom: 13, duration: 0.6 });
            return;
        }
        // Once the layout has settled: the map can mount before the table
        // beside it takes its width.
        const frame = requestAnimationFrame(() => {
            map.invalidateSize({ pan: false });
            map.fitBounds(all, FIT_OPTIONS);
        });
        const container = map.getContainer();
        let size = { w: container.clientWidth, h: container.clientHeight };
        const observer = new ResizeObserver(() => {
            const next = { w: container.clientWidth, h: container.clientHeight };
            if (next.w === size.w && next.h === size.h) return;
            size = next;
            const showingAll = map.getBounds().contains(all);
            map.invalidateSize({ pan: false });
            if (showingAll) map.fitBounds(all, FIT_OPTIONS);
        });
        observer.observe(container);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [map, all, selected]);
    return null;
};

interface TechosMapProps {
    concejos: Concejo[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}

// The 78 concejos, shaded green once their top is reached, with a marker on
// each top. A top on the border of several concejos gets one marker per
// concejo, drawn on the same spot.
export const TechosMap = ({ concejos, selectedId, onSelect }: TechosMapProps) => {
    const selected = concejos.find((c) => c.id === selectedId) ?? null;
    // The selected concejo last, so its outline is drawn over its neighbours'.
    const ordered = [...concejos].sort(
        (a, b) => Number(a.id === selectedId) - Number(b.id === selectedId),
    );

    return (
        <MapContainer
            center={ASTURIAS_CENTER}
            zoom={8}
            zoomSnap={0.25}
            scrollWheelZoom={true}
            className="cordal-map"
        >
            <LayerSelector />
            <FitView concejos={concejos} selected={selected} />
            {ordered.map((c) => {
                const isSelected = c.id === selectedId;
                const visited = isTechoVisited(c);
                return (
                    <Polygon
                        key={`${c.id}${isSelected ? '-selected' : ''}`}
                        positions={c.outline}
                        pathOptions={{
                            color: isSelected ? COLORS.selected : '#475569',
                            weight: isSelected ? 3 : 1,
                            opacity: isSelected ? 1 : 0.7,
                            fillColor: visited ? COLORS.visited : '#94a3b8',
                            fillOpacity: visited ? 0.3 : isSelected ? 0.15 : 0.06,
                        }}
                        eventHandlers={{ click: () => onSelect(c.id) }}
                    >
                        <Tooltip sticky>{c.name}</Tooltip>
                    </Polygon>
                );
            })}
            {ordered
                .filter((c) => c.lat !== null && c.lng !== null)
                .map((c) => {
                    const isSelected = c.id === selectedId;
                    const visited = isTechoVisited(c);
                    return (
                        <CircleMarker
                            key={`${c.id}-top${isSelected ? '-selected' : ''}`}
                            center={[c.lat!, c.lng!]}
                            radius={isSelected ? 9 : 6}
                            pathOptions={{
                                color: '#ffffff',
                                weight: 2,
                                // Dashed: the spot is the terrain model's top.
                                dashArray: c.approx ? '3 3' : undefined,
                                fillColor: visited ? COLORS.visited : COLORS.pending,
                                fillOpacity: 1,
                            }}
                            eventHandlers={{ click: () => onSelect(c.id) }}
                        >
                            <Tooltip direction="top" offset={[0, -6]}>
                                <strong>{c.peak?.name ?? 'Zona más alta'}</strong> ·{' '}
                                {c.alt.toLocaleString('es-ES')} m{visited ? ' · pisado' : ''}
                                <br />
                                {[c.name, ...c.sharedWith].join(' · ')}
                            </Tooltip>
                        </CircleMarker>
                    );
                })}
        </MapContainer>
    );
};
