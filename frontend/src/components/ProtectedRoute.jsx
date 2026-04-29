import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, allowedRoles }) => {
    const token = localStorage.getItem('token');
    
    // CORRECTION : On retire le JSON.parse car user_role est une simple chaîne
    const userRole = localStorage.getItem('user_role');

    // 1. Pas de token ? Direction Login
    if (!token) {
        return <Navigate to="/login" replace />;
    }

    // 2. Vérification des rôles
    // Si allowedRoles existe et que le rôle de l'utilisateur n'est pas dedans
    if (allowedRoles && !allowedRoles.includes(userRole)) {
        // Redirection vers le dashboard pour éviter de rester sur une page interdite
        return <Navigate to="/dashboard" replace />;
    }

    return children;
};

export default ProtectedRoute;