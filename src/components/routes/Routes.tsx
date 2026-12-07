import RoutesFile from "./routes.json";
import { useFilter } from "../../context/FilterContext";
import { Pane } from "react-leaflet";
import { RouteSimple } from './RouteSimple';
import { ROUTE_PANES } from './routeStyle';

export const Routes = () => {
    const { routeNameFilter } = useFilter();

    const routes = RoutesFile.routes;
    return (
        <>
            <Pane name={ROUTE_PANES.casing} style={{ zIndex: 410 }} />
            <Pane name={ROUTE_PANES.line} style={{ zIndex: 420 }} />
            <Pane name={ROUTE_PANES.hit} style={{ zIndex: 430 }} />
            {routes
                .filter((r) => r.name.includes(routeNameFilter))
                .map((route, index) => (
                    <RouteSimple 
                        key={`route-${index}`}
                        routeId={`route-${index}`}
                        name={route.name} 
                        coordinates={route.coordinates} 
                        topAltitude={route.topAltitude} 
                    />
                ))}
        </>
    );
};
