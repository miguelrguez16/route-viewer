import { Pane } from "react-leaflet";
import { RouteSimple } from './RouteSimple';
import { ROUTE_PANES } from './routeStyle';
import { useVisibleRoutes } from '../../hook/useVisibleRoutes';
import { useFilter } from '../../context/FilterContext';

export const Routes = () => {
    const routes = useVisibleRoutes();
    const { selectedRouteId } = useFilter();
    const hasSelection = routes.some((r) => r.id === selectedRouteId);
    return (
        <>
            <Pane name={ROUTE_PANES.casing} style={{ zIndex: 410 }} />
            <Pane name={ROUTE_PANES.line} style={{ zIndex: 420 }} />
            <Pane name={ROUTE_PANES.hit} style={{ zIndex: 430 }} />
            {routes.map((route) => (
                // Key and id come from the GPX file name, so they stay the
                // same whatever the search or the year filter hides.
                <RouteSimple key={route.id} route={route} hasSelection={hasSelection} />
            ))}
        </>
    );
};
