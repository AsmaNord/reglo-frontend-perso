import React from 'react';

const AdminDashboard = () => {
    // Plus tard, ces données viendront de l'API
    const stats = [
        { label: "Utilisateurs en attente", value: "3", icon: "👤", color: "#f39c12" },
        { label: "Textes scrapés (24h)", value: "12", icon: "📄", color: "#27ae60" },
        { label: "Sources actives", value: "1", icon: "🌐", color: "#3498db" },
        { label: "Alertes système", value: "0", icon: "⚠️", color: "#e74c3c" },
    ];

    return (
        <div>
            <h2 style={{ marginBottom: '30px', color: '#2c3e50' }}>Tableau de Bord</h2>
            
            {/* Grille de statistiques */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '40px' }}>
                {stats.map((stat, index) => (
                    <div key={index} style={cardStyle}>
                        <div style={{ fontSize: '30px', marginBottom: '10px' }}>{stat.icon}</div>
                        <div style={{ fontSize: '24px', fontWeight: 'bold', color: stat.color }}>{stat.value}</div>
                        <div style={{ color: '#7f8c8d', fontSize: '14px' }}>{stat.label}</div>
                    </div>
                ))}
            </div>

            {/* Section État du Scraper */}
            <div style={{ ...cardStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                    <h3 style={{ margin: 0 }}>Statut du Scraper (Cron Job)</h3>
                    <p style={{ color: '#7f8c8d', margin: '5px 0 0 0' }}>Dernière exécution : Aujourd'hui à 08:00</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#27ae60' }}></span>
                    <span style={{ fontWeight: 'bold', color: '#27ae60' }}>OPÉRATIONNEL</span>
                </div>
            </div>
        </div>
    );
};

const cardStyle = {
    backgroundColor: 'white',
    padding: '25px',
    borderRadius: '12px',
    boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
    textAlign: 'left'
};

export default AdminDashboard;