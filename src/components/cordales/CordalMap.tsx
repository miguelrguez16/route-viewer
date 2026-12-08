import { useEffect } from 'react';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { isVisited, type Cordal } from '../../data/peaks';
import { getRouteById } from '../../data/routes';

// Also used by the legend in CordalesScreen.css (.dot.visited / .dot.pending).
const PEAK_COLORS = { visited: '#15803d', pending: '#dc2626' };

const ASTURIAS_CENTER: [number, number] = [43.25, -5.85];

// Moves the map to the summits of the cordal whenever the cordal changes.
const FitToCordal = ({ cordal }: { cordal: Cordal }) => {
    const map = useMap();
    useEffect(() => {
        const points = cordal.peaks
            .filter((p) => p.lat !== null && p.lng !== null)
            .map((p): [number, number] => [p.lat!, p.lng!]);
        if (points.length === 0) return;
        map.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 14 });
    }, [map, cordal]);
    return null;
};

interface CordalMapProps {
    cordal: Cordal;
    selectedPeakId: string | null;
    onSelectPeak: (id: string) => void;
}

export const CordalMap = ({ cordal, selectedPeakId, onSelectPeak }: CordalMapProps) => {
    const located = cordal.peaks.filter((p) => p.lat !== null && p.lng !== null);
    // Routes that reach at least one summit of this cordal.
    const routeIds = [...new Set(cordal.peaks.flatMap((p) => p.visits.map((v) => v.routeId)))];
    const routes = routeIds.map(getRouteById).filter((r) => r !== null);

    return (
        <MapContainer
            center={ASTURIAS_CENTER}
            zoom={9}
            scrollWheelZoom={true}
            className="cordal-map"
        >
            <TileLayer
                url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://opentopomap.org">OpenTopoMap</a>, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                maxNativeZoom={17}
                maxZoom={18}
            />
            <FitToCordal cordal={cordal} />
            {routes.map((route) => (
                <Polyline
                    key={route.id}
                    positions={route.coords.map(([lat, lng]) => [lat, lng])}
                    pathOptions={{ color: '#2563eb', weight: 3, opacity: 0.7 }}
                />
            ))}
            {located.map((peak) => {
                const visited = isVisited(peak);
                const selected = peak.id === selectedPeakId;
                return (
                    <CircleMarker
                        key={peak.id}
                        center={[peak.lat!, peak.lng!]}
                        radius={selected ? 10 : 7}
                        pathOptions={{
                            // White outline so both colours stand out on the
                            // greens and browns of the relief map.
                            color: '#ffffff',
                            weight: selected ? 3 : 2,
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
