import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('access_token');

    // Si le token n'existe pas, on renvoie l'utilisateur vers le login
    if (!token) {
        return <Navigate to="/login" replace />;
    }

    // Si le token existe, on affiche la page demandée
    return children;
};

export default ProtectedRoute;