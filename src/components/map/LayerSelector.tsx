import { useMemo } from 'react';
import { LayersControl, TileLayer } from 'react-leaflet';
import './LayerSelector.css';
import { iconHtml } from '../icons/Icon';

export const LayerSelector = () => {
    // Using Leaflet providers URLs
    const layers = useMemo(
        () => ({
            osm: {
                name: 'OpenStreetMap',
                url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                attribution:
                    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                icon: 'map' as const,
                maxNativeZoom: 19,
            },
            satellite: {
                name: 'Satélite',
                url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                attribution: '&copy; <a href="https://www.esri.com/">Esri</a>',
                icon: 'satellite' as const,
                maxNativeZoom: 19,
            },
            terrain: {
                name: 'Relieve',
                url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
                attribution: '&copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
                icon: 'mountain' as const,
                // OpenTopoMap only has tiles up to zoom 17; past that Leaflet scales them up
                maxNativeZoom: 17,
            },
            dark: {
                name: 'Oscuro',
                url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
                attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
                icon: 'moon' as const,
                // Esri Canvas basemaps only have tiles up to zoom 16
                maxNativeZoom: 16,
            },
            light: {
                name: 'Claro',
                url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
                attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
                icon: 'sun' as const,
                maxNativeZoom: 16,
            },
        }),
        [],
    );

    return (
        <LayersControl position="topright">
            {Object.entries(layers).map(([key, layer], index) => (
                <LayersControl.BaseLayer
                    key={key}
                    checked={index === 0}
                    name={`${iconHtml(layer.icon)} ${layer.name}`}
                >
                    <TileLayer
                        url={layer.url}
                        attribution={layer.attribution}
                        maxZoom={19}
                        minZoom={1}
                        noWrap={true}
                        detectRetina={true}
                        maxNativeZoom={layer.maxNativeZoom}
                    />
                </LayersControl.BaseLayer>
            ))}
        </LayersControl>
    );
};
