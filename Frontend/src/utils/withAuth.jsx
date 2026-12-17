import { useEffect } from "react";
import { useNavigate } from "react-router-dom"

const withAuth = (WrappedComponent) => {
    const AuthComponent = (props) => {
        const router = useNavigate();

        const isAuthenticated = () => {
            const token = localStorage.getItem("token");
            return Boolean(token && token.trim());
        }

        useEffect(() => {
            if (!isAuthenticated()) {
                router("/auth")
            }
        }, [router])

        if (!isAuthenticated()) {
            return null;
        }

        return <WrappedComponent {...props} />
    }

    return AuthComponent;
}

export default withAuth;