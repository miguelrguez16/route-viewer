import { useEffect } from 'react';
import { CircleMarker, MapContainer, Polyline, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { LayerSelector } from '../map/LayerSelector';
import { ASTURIAS_CENTER } from '../../data/points';
import { type Grupo, type Punto, type Salida } from '../../data/rutas2027';
import { type PuntosSalida } from '../../data/rutas2027Puntos';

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
    // Start, intermediate and end points of the selected outing.
    puntos: PuntosSalida | null;
}

const PUNTO_COLORS = { salida: '#16a34a', intermedio: '#7c3aed', llegada: '#dc2626' } as const;
const PUNTO_LETTER = { salida: 'S', intermedio: 'I', llegada: 'L' } as const;

// The selected outing's itinerary: its track when there is one, else its
// points joined by a dashed line (the order of the programme, not the real
// path), each point with its name and how sure its place is.
const Itinerario = ({ puntos }: { puntos: PuntosSalida }) => {
    const located = puntos.puntos.filter((p) => p.lat !== null && p.lon !== null);
    const line = located.map((p): [number, number] => [p.lat!, p.lon!]);
    return (
        <>
            {puntos.trazado ? (
                <Polyline
                    positions={puntos.trazado}
                    pathOptions={{ color: '#7c3aed', weight: 3, opacity: 0.85 }}
                />
            ) : (
                line.length > 1 && (
                    <Polyline
                        positions={line}
                        pathOptions={{
                            color: '#7c3aed',
                            weight: 2,
                            dashArray: '6 6',
                            opacity: 0.8,
                        }}
                    />
                )
            )}
            {located.map((p, i) => (
                <CircleMarker
                    key={`${p.tipo}-${i}`}
                    center={[p.lat!, p.lon!]}
                    radius={6}
                    pathOptions={{
                        color: '#ffffff',
                        weight: 2,
                        fillColor: PUNTO_COLORS[p.tipo],
                        fillOpacity: p.confianza === 'baja' ? 0.5 : 1,
                        dashArray: p.confianza === 'baja' ? '2 3' : undefined,
                    }}
                >
                    <Tooltip direction="right" offset={[6, 0]} permanent={located.length <= 4}>
                        {PUNTO_LETTER[p.tipo]} · {p.nombre}
                        {p.ele ? ` (${p.ele} m)` : ''}
                        {p.confianza !== 'alta' && ` · confianza ${p.confianza}`}
                    </Tooltip>
                </CircleMarker>
            ))}
        </>
    );
};

export const Rutas2027Map = ({ items, selectedId, onSelect, focus, puntos }: Rutas2027MapProps) => (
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
        {puntos && <Itinerario puntos={puntos} />}
    </MapContainer>
);
