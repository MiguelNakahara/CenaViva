import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

export default function useTrackRoute(){
    const location = useLocation();
    const [prevRoute, setPrevRoute] = useState(null);
    const currRoute = useRef(location.pathname);

    useEffect(() => {

        if(location.pathname !== currRoute.current){

            setPrevRoute(currRoute.current);
            currRoute.current = location.pathname;
        }
    }, [location]);

    return prevRoute;
}
