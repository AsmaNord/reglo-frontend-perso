import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const AdminValidation = () => {
    const [pendingUsers, setPendingUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate(); // Initialise le hook de navigation

    useEffect(() => {
        // 1. On vérifie le rôle immédiatement
        const userRole = localStorage.getItem('user_role');

        if (userRole !== 'ADMIN') {
            // Si ce n'est pas un admin, on le dégage gentiment
            navigate('/');
            return; // On arrête l'exécution ici
        }

        // 2. Si c'est bien un admin, on charge les données
        fetchUsers();
    }, [navigate]);

    const fetchUsers = async () => {
        try {
            const token = localStorage.getItem('access_token'); // Vérifie si c'est 'access' ou 'token' dans ton localStorage
            const response = await axios.get('http://127.0.0.1:8000/api/core/pending-users/', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setPendingUsers(response.data);
            setLoading(false);
        } catch (err) {
            console.error("Erreur:", err);
            setLoading(false);
        }
    };

    const handleApprove = async (userId) => {
        try {
            const token = localStorage.getItem('access_token');

            // On appelle l'API de validation (ou qu'il y a dans ton backend)
            await axios.post(`http://127.0.0.1:8000/api/core/approve-user/${userId}/`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });

            // On retire l'utilisateur de la liste visuelle sans recharger la page
            setPendingUsers(pendingUsers.filter(user => user.id !== userId));

            alert("Utilisateur validé avec succès !");
        } catch (err) {
            console.error("Erreur lors de la validation:", err.response?.data);
            alert("Erreur lors de la validation de l'utilisateur.");
        }
    };

    if (loading) return <div style={{ padding: '20px' }}>Chargement...</div>;

    return (
        <div>
            <h2 style={{ color: '#2c3e50', marginBottom: '10px' }}>Validations en attente</h2>
            <p style={{ color: '#7f8c8d', marginBottom: '30px' }}>Approuvez les nouveaux comptes pour leur donner accès à Regolo.</p>

            <div style={containerStyle}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={headerRowStyle}>
                            <th style={thStyle}>UTILISATEUR</th>
                            <th style={thStyle}>EMAIL</th>
                            <th style={thStyle}>ENTREPRISE</th>
                            <th style={thStyle} style={{ textAlign: 'right', paddingRight: '30px' }}>ACTION</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pendingUsers.length === 0 ? (
                            <tr>
                                <td colSpan="4" style={{ padding: '40px', textAlign: 'center', color: '#bdc3c7' }}>
                                    ✨ Tous les comptes sont à jour. Aucune demande en attente.
                                </td>
                            </tr>
                        ) : (
                            pendingUsers.map(user => (
                                <tr key={user.id} style={rowStyle}>
                                    <td style={tdStyle}>
                                        <div style={{ fontWeight: '600', color: '#2c3e50' }}>{user.first_name} {user.last_name}</div>
                                    </td>
                                    <td style={{ ...tdStyle, color: '#7f8c8d' }}>{user.email}</td>
                                    <td style={tdStyle}>
                                        <span style={companyBadgeStyle}>{user.company_name || "Individuel"}</span>
                                    </td>
                                    <td style={{ ...tdStyle, textAlign: 'right', paddingRight: '30px' }}>
                                        <button onClick={() => handleApprove(user.id)} style={approveBtnStyle}>
                                            Approuver
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

// --- STYLES ---
const containerStyle = {
    backgroundColor: 'white',
    borderRadius: '12px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
    overflow: 'hidden'
};
const headerRowStyle = { backgroundColor: '#fcfcfc', borderBottom: '1px solid #eee', textAlign: 'left' };
const thStyle = { padding: '15px 20px', fontSize: '12px', color: '#95a5a6', textTransform: 'uppercase', letterSpacing: '1px' };
const tdStyle = { padding: '20px', fontSize: '14px', borderBottom: '1px solid #f9f9f9' };
const rowStyle = { transition: 'background 0.2s' };
const companyBadgeStyle = { backgroundColor: '#e8f4fd', color: '#3498db', padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600' };
const approveBtnStyle = {
    backgroundColor: '#27ae60', color: 'white', border: 'none', padding: '8px 20px',
    borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px',
    boxShadow: '0 2px 4px rgba(39, 174, 96, 0.2)', transition: 'transform 0.1s'
};

export default AdminValidation;