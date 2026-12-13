import { useEffect } from 'react';
import { CircleMarker, MapContainer, Polyline, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { isVisited, type Cordal, type Peak } from '../../data/peaks';
import { getRouteById } from '../../data/routes';
import { LayerSelector } from '../map/LayerSelector';
import { ASTURIAS_CENTER } from '../../data/points';

// Also used by the legend in CordalesScreen.css (.dot.visited / .dot.pending).
const PEAK_COLORS = { visited: '#15803d', pending: '#dc2626' };

const peakBounds = (peaks: Peak[]) => {
    const points = peaks
        .filter((p) => p.lat !== null && p.lng !== null)
        .map((p): [number, number] => [p.lat!, p.lng!]);
    return points.length > 0 ? L.latLngBounds(points) : null;
};

// Room for the controls drawn over the map: zoom buttons and layer picker
// at the top, legend at the bottom.
const FIT_OPTIONS: L.FitBoundsOptions = {
    paddingTopLeft: [40, 40],
    paddingBottomRight: [40, 44],
    maxZoom: 14,
};

// Moves the map to the summits whenever they change (a new cordal, or a
// new challenge on the map of all of them), and again when the map changes
// size (the window or the layout) while it was still showing all of them.
const FitToPeaks = ({ peaks }: { peaks: Peak[] }) => {
    const map = useMap();
    useEffect(() => {
        const bounds = peakBounds(peaks);
        if (!bounds) return;
        map.fitBounds(bounds, FIT_OPTIONS);

        const container = map.getContainer();
        let size = { w: container.clientWidth, h: container.clientHeight };
        const observer = new ResizeObserver(() => {
            const next = { w: container.clientWidth, h: container.clientHeight };
            if (next.w === size.w && next.h === size.h) return;
            size = next;
            const showingAll = map.getBounds().contains(bounds);
            map.invalidateSize({ pan: false });
            if (showingAll) map.fitBounds(bounds, FIT_OPTIONS);
        });
        observer.observe(container);
        return () => observer.disconnect();
    }, [map, peaks]);
    return null;
};

// Centres the map on a summit picked in the search box. Placed after
// FitToPeaks so it wins when the search also changes the cordal.
const FocusPeak = ({ focus }: { focus: PeakFocus | null }) => {
    const map = useMap();
    useEffect(() => {
        const peak = focus?.peak;
        if (!peak || peak.lat === null || peak.lng === null) return;
        map.setView([peak.lat, peak.lng], Math.max(map.getZoom(), 14));
    }, [map, focus]);
    return null;
};

// Brings a summit picked in the table into view when it is off the map.
const RevealSelected = ({ peak }: { peak: Peak | undefined }) => {
    const map = useMap();
    useEffect(() => {
        if (!peak || peak.lat === null || peak.lng === null) return;
        const latLng = L.latLng(peak.lat, peak.lng);
        if (!map.getBounds().pad(-0.05).contains(latLng)) map.panTo(latLng);
    }, [map, peak]);
    return null;
};

// A new object for every search pick, so picking the same summit again
// still moves the map back to it.
export interface PeakFocus {
    peak: Peak;
}

interface CordalMapProps {
    cordal: Cordal;
    selectedPeakId: string | null;
    onSelectPeak: (id: string) => void;
    focus: PeakFocus | null;
}

// Pending summits first, then the visited ones and the selected one last, so
// they are drawn on top where markers overlap.
const drawOrder = (peak: Peak, selectedPeakId: string | null) =>
    peak.id === selectedPeakId ? 2 : isVisited(peak) ? 1 : 0;

export const CordalMap = ({ cordal, selectedPeakId, onSelectPeak, focus }: CordalMapProps) => {
    const located = cordal.peaks
        .filter((p) => p.lat !== null && p.lng !== null)
        .sort((a, b) => drawOrder(a, selectedPeakId) - drawOrder(b, selectedPeakId));
    const selected = located.find((p) => p.id === selectedPeakId);
    // Routes that reach at least one summit of this cordal.
    const routeIds = [...new Set(cordal.peaks.flatMap((p) => p.visits.map((v) => v.routeId)))];
    const routes = routeIds.map(getRouteById).filter((r) => r !== null);

    return (
        <MapContainer
            center={ASTURIAS_CENTER}
            zoom={9}
            // Fractional zoom so the summits fill the map instead of jumping
            // to the next whole zoom level out.
            zoomSnap={0.25}
            scrollWheelZoom={true}
            className="cordal-map"
        >
            <LayerSelector />
            <FitToPeaks peaks={cordal.peaks} />
            <FocusPeak focus={focus} />
            <RevealSelected peak={selected} />
            {routes.map((route) => (
                <Polyline
                    key={route.id}
                    positions={route.coords.map(([lat, lng]) => [lat, lng])}
                    pathOptions={{ color: '#2563eb', weight: 3, opacity: 0.7 }}
                />
            ))}
            {located.map((peak) => {
                const visited = isVisited(peak);
                const isSelected = peak.id === selectedPeakId;
                return (
                    <CircleMarker
                        // Leaflet stacks markers in the order they are added:
                        // a new key re-adds the selected one on top.
                        key={`${peak.id}${isSelected ? '-selected' : ''}`}
                        center={[peak.lat!, peak.lng!]}
                        radius={isSelected ? 10 : 7}
                        pathOptions={{
                            // White outline so both colours stand out on the
                            // greens and browns of the relief map.
                            color: '#ffffff',
                            weight: isSelected ? 3 : 2,
                            fillColor: visited ? PEAK_COLORS.visited : PEAK_COLORS.pending,
                            fillOpacity: 1,
                        }}
                        eventHandlers={{ click: () => onSelectPeak(peak.id) }}
                    >
                        <Tooltip direction="top" offset={[0, -6]}>
                            {peak.name} · {peak.alt.toLocaleString('es-ES')} m
                            {visited ? ' · pisada' : ''}
                        </Tooltip>
                    </CircleMarker>
                );
            })}
        </MapContainer>
    );
};

interface OverviewMapProps {
    peaks: Peak[];
    // Group (cordal or park) of each summit, and its colour; null for the
    // summits outside any, drawn in grey.
    groupOf: (peak: Peak) => { name: string; color: string | null };
    onSelectPeak: (peak: Peak) => void;
}

// Grey of the summits outside any cordal or park.
export const OTHER_COLOR = '#8a8f98';

// Summits outside the groups first, then pending, then visited, so the
// coloured and the visited ones are drawn on top where markers overlap.
const overviewOrder = (peak: Peak, color: string | null) =>
    (color ? 2 : 0) + (isVisited(peak) ? 1 : 0);

// Every summit of the challenge, coloured by its cordal (or park). Visited
// ones are bigger and solid; pending ones smaller and paler.
export const OverviewMap = ({ peaks, groupOf, onSelectPeak }: OverviewMapProps) => {
    const located = peaks
        .filter((p) => p.lat !== null && p.lng !== null)
        .map((peak) => ({ peak, group: groupOf(peak) }))
        .sort(
            (a, b) => overviewOrder(a.peak, a.group.color) - overviewOrder(b.peak, b.group.color),
        );

    return (
        <MapContainer
            center={ASTURIAS_CENTER}
            zoom={9}
            zoomSnap={0.25}
            scrollWheelZoom={true}
            className="cordal-map"
        >
            <LayerSelector />
            <FitToPeaks peaks={peaks} />
            {located.map(({ peak, group }) => {
                const visited = isVisited(peak);
                const color = group.color ?? OTHER_COLOR;
                return (
                    <CircleMarker
                        key={peak.id}
                        center={[peak.lat!, peak.lng!]}
                        radius={visited ? 7 : group.color ? 5 : 4}
                        pathOptions={{
                            color: '#ffffff',
                            weight: visited ? 2 : 1,
                            fillColor: color,
                            fillOpacity: visited ? 1 : 0.75,
                        }}
                        eventHandlers={{ click: () => onSelectPeak(peak) }}
                    >
                        <Tooltip direction="top" offset={[0, -6]}>
                            <strong>{peak.name}</strong> · {peak.alt.toLocaleString('es-ES')} m
                            {visited ? ' · pisada' : ''}
                            <br />
                            {group.name}
                        </Tooltip>
                    </CircleMarker>
                );
            })}
        </MapContainer>
    );
};
