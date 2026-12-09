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

const FitToSalidas = ({ items }: { items: SalidaEnMapa[] }) => {
    const map = useMap();
    useEffect(() => {
        const points = items
            .filter((i) => i.punto.lat >= FIT_MIN_LAT)
            .map((i): [number, number] => [i.punto.lat, i.punto.lng]);
        if (points.length === 0) return;
        map.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 12 });
    }, [map, items]);
    return null;
};

interface Rutas2027MapProps {
    items: SalidaEnMapa[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}

export const Rutas2027Map = ({ items, selectedId, onSelect }: Rutas2027MapProps) => (
    <MapContainer center={ASTURIAS_CENTER} zoom={8} scrollWheelZoom={true} className="cordal-map">
        <LayerSelector />
        <FitToSalidas items={items} />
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
