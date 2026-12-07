
import { Routes } from './components/routes/Routes';
import { Legend } from './components/legend/Legend';
import { ThemeToggle } from './components/theme/ThemeToggle';
import { RouteInfo } from './components/routes/RouteInfo';
import { LayerSelector } from './components/map/LayerSelector';
import { LocationControl } from './components/map/LocationControl';
import { FitToYear } from './components/map/FitToYear';
import { Timeline } from './components/timeline/Timeline';
import Filter from './components/filter/Filter';
import { useFilter } from './context/FilterContext';
import { useVisibleRoutes } from './hook/useVisibleRoutes';
import './leaflet.css'
import './Viewer.css'
import { MapContainer, useMapEvents } from 'react-leaflet'

// Component to handle map events
const MapEventHandler = ({ onZoom }: { onZoom: (zoom: number) => void }) => {
    useMapEvents({
        zoom: (e) => onZoom(e.target.getZoom()),
    });
    return null;
};

export const Viewer = () => {
    const oviedoCoordinates = [{ lat: 43.36227016055732, lng: -5.848699146428481 }];
    const { setZoomLevel, selectedRouteId } = useFilter();

    // The selected route, unless the search or the timeline hides it
    const visibleRoutes = useVisibleRoutes();
    const selectedRoute = visibleRoutes.find((r) => r.id === selectedRouteId) ?? null;

    return (
        <div className="viewer-container">
            <MapContainer 
                center={oviedoCoordinates[0]} 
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
            </MapContainer>
            
            {/* Legend */}
            <div className="legend-container">
                <Legend />
            </div>

            {/* Theme Toggle */}
            <div className="theme-toggle-container">
                <ThemeToggle />
            </div>

            {/* Search box */}
            <Filter />

            {/* Timeline by year */}
            <Timeline />

            {/* Route Info Panel */}
            <RouteInfo route={selectedRoute} />
        </div>
    )
}
