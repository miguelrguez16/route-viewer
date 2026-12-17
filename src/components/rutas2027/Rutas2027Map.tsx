import { useEffect } from 'react';
import { CircleMarker, MapContainer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { LayerSelector } from '../map/LayerSelector';
import { ASTURIAS_CENTER } from '../../data/points';
import { type Grupo, type Punto, type Salida } from '../../data/rutas2027';

// Also used by the legend in Rutas2027Screen.css (.rutas-dot).
const GRUPO_COLORS: Record<Grupo, string> = {
    'La Montera': '#2563eb',
    'El Alba': '#ea580c',
};

// Outings further south than this (Sierra de Gata) are drawn but not used to
// frame the map, so the Cantabrian range stays readable.
const FIT_MIN_LAT = 41.5;

export interface SalidaEnMapa {
    salida: Salida;
    punto: Punto;
}

const FIT_OPTIONS: L.FitBoundsOptions = { padding: [30, 30], maxZoom: 12 };

// Frames the outings when they change (a new filter), and again when the map
// changes size (the window or the layout) while it was still showing them all.
const FitToSalidas = ({ items }: { items: SalidaEnMapa[] }) => {
    const map = useMap();
    useEffect(() => {
        const points = items
            .filter((i) => i.punto.lat >= FIT_MIN_LAT)
            .map((i): [number, number] => [i.punto.lat, i.punto.lng]);
        if (points.length === 0) return;
        const bounds = L.latLngBounds(points);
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
    }, [map, items]);
    return null;
};

// Centres the map on an outing picked in the search box. Placed after
// FitToSalidas so it wins when the search also changes the filter.
// A new object for every pick, so picking the same outing again moves the map back.
export interface SalidaFocus {
    punto: Punto;
}

const FocusSalida = ({ focus }: { focus: SalidaFocus | null }) => {
    const map = useMap();
    useEffect(() => {
        if (!focus) return;
        map.setView([focus.punto.lat, focus.punto.lng], Math.max(map.getZoom(), 12));
    }, [map, focus]);
    return null;
};

interface Rutas2027MapProps {
    items: SalidaEnMapa[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    focus: SalidaFocus | null;
}

export const Rutas2027Map = ({ items, selectedId, onSelect, focus }: Rutas2027MapProps) => (
    <MapContainer center={ASTURIAS_CENTER} zoom={8} scrollWheelZoom={true} className="cordal-map">
        <LayerSelector />
        <FitToSalidas items={items} />
        <FocusSalida focus={focus} />
        {items.map(({ salida, punto }) => {
            const selected = salida.id === selectedId;
            return (
                <CircleMarker
                    key={salida.id}
                    center={[punto.lat, punto.lng]}
                    radius={selected ? 10 : 7}
                    pathOptions={{
                        color: '#ffffff',
                        weight: selected ? 3 : 2,
                        fillColor: GRUPO_COLORS[salida.grupo],
                        fillOpacity: salida.reserva ? 0.5 : 1,
                    }}
                    eventHandlers={{ click: () => onSelect(salida.id) }}
                >
                    <Tooltip direction="top" offset={[0, -6]}>
                        {salida.ruta} · {punto.lugar}
                        {punto.cumbre ? '' : ' (aprox.)'}
                    </Tooltip>
                </CircleMarker>
            );
        })}
    </MapContainer>
);
