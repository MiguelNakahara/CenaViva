import { useNavigate } from "react-router-dom";

export default function isLogged(){

    const token = localStorage.getItem('token');
    if(token)
        return true;
    else
        return false;

}