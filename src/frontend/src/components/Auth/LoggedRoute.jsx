import { Navigate, Outlet, useLocation } from "react-router-dom";
import isLogged from "../utils/isLogged";


function LoggedRoute(){
    const location = useLocation();
    const userLogged = isLogged();

    return userLogged ? (
        <Outlet />
    ) : (
        <Navigate to="/login" state={{prevRoute: location.pathname}} />
    );
}

export default LoggedRoute;