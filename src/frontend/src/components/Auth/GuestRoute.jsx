import { Navigate, Outlet } from "react-router-dom";
import isLogged from "../utils/isLogged";
import useTrackRoute from "../../hooks/useTrackRoute";

function GuestRoute(){

    const userLogged = isLogged();
    const prevRoute = useTrackRoute();
    
    return userLogged ? (
        <Navigate to={prevRoute || '/'} replace/>
    ): (
        <Outlet />
    );
}

export default GuestRoute;