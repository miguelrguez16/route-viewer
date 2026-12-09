import { Routes } from './components/routes/Routes';
import { Legend } from './components/legend/Legend';
import { ThemeToggle } from './components/theme/ThemeToggle';
import { RouteInfo } from './components/routes/RouteInfo';
import { LayerSelector } from './components/map/LayerSelector';
import { LocationControl } from './components/map/LocationControl';
import { FitToYear } from './components/map/FitToYear';
import { FitToSelectedRoute } from './components/map/FitToSelectedRoute';
import { Timeline } from './components/timeline/Timeline';
import Filter from './components/filter/Filter';
import { useFilter } from './context/FilterContext';
import { useVisibleRoutes } from './hook/useVisibleRoutes';
import './leaflet.css';
import { AppLink } from './hook/useAppPath';
import './Viewer.css';
import { MapContainer, useMapEvents } from 'react-leaflet';
import { ASTURIAS_CENTER } from './data/points';

// Component to handle map events
const MapEventHandler = ({ onZoom }: { onZoom: (zoom: number) => void }) => {
    useMapEvents({
        zoom: (e) => onZoom(e.target.getZoom()),
    });
    return null;
};

export const Viewer = () => {
    const { setZoomLevel, selectedRouteId } = useFilter();

    // The selected route, unless the search or the timeline hides it
    const visibleRoutes = useVisibleRoutes();
    const selectedRoute = visibleRoutes.find((r) => r.id === selectedRouteId) ?? null;

    return (
        <div className="viewer-container">
            <MapContainer
                center={ASTURIAS_CENTER}
                zoom={13}
                scrollWheelZoom={true}
                style={{ height: '100vh', width: '100%' }}
                className="route-map"
                zoomControl={true}
            >
                {/* Layer selector */}
                <LayerSelector />

                {/* Add routes */}
                <Routes />

                {/* Map event handler */}
                <MapEventHandler onZoom={setZoomLevel} />

                {/* Location control */}
                <LocationControl />

                {/* Zoom to the routes of the year picked in the timeline */}
                <FitToYear />

                {/* Show the route opened from the cordales screen */}
                <FitToSelectedRoute />
            </MapContainer>

            {/* Legend */}
            <div className="legend-container">
                <Legend />
            </div>

            {/* Theme Toggle and links to the cordales and 2027 outings screens */}
            <div className="theme-toggle-container">
                <ThemeToggle />
                <AppLink
                    className="cordales-link"
                    to="/cordales"
                    title="Cumbres por cordales"
                    aria-label="Ver cumbres por cordales"
                >
                    ⛰️
                </AppLink>
                <AppLink
                    className="cordales-link"
                    to="/rutas-2027"
                    title="Salidas 2027"
                    aria-label="Ver salidas de 2027"
                >
                    📅
                </AppLink>
            </div>

            {/* Search box */}
            <Filter />

            {/* Timeline by year */}
            <Timeline />

            {/* Route Info Panel */}
            <RouteInfo route={selectedRoute} />
        </div>
    );
};
