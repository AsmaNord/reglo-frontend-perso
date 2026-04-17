import { useNavigate } from 'react-router-dom';

function Dashboard() {
    const navigate = useNavigate();
    const role = localStorage.getItem('user_role');

    const handleLogout = () => {
        localStorage.clear(); // Efface les tokens et le rôle
        navigate('/login');
    };

    return (
        <div style={{ padding: '20px' }}>
            <h1>Bienvenue sur votre Dashboard REGLO</h1>
            <p>Statut : Connecté en tant que <strong>{role}</strong></p>
            
            <div style={{ marginTop: '30px', border: '1px solid #ccc', padding: '15px' }}>
                <h3>Résumé de l'activité (À venir)</h3>
                <p>Ici s'afficheront vos alertes réglementaires et vos tâches.</p>
            </div>

            <button 
                onClick={handleLogout}
                style={{ marginTop: '20px', backgroundColor: '#ff4444', color: 'white', border: 'none', padding: '10px 20px', cursor: 'pointer' }}
            >
                Se déconnecter
            </button>
        </div>
    );
}

export default Dashboard;