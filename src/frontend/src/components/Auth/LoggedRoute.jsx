import { Navigate, Outlet, useLocation } from "react-router-dom";
import isLogged from "../utils/isLogged";


function getLoginNotice(pathname) {
    if (pathname.startsWith("/venues")) {
        return "Para acessar os detalhes dos espaços culturais e eventos, é necessário entrar na sua conta.";
    }
    return "Faça login na sua conta para continuar acessando esta página.";
}

function LoggedRoute(){
    const location = useLocation();
    const userLogged = isLogged();

    return userLogged ? (
        <Outlet />
    ) : (
        <Navigate
            to="/login"
            replace
            state={{
                prevRoute: `${location.pathname}${location.search}`,
                authNotice: getLoginNotice(location.pathname),
            }}
        />
    );
}

export default LoggedRoute;