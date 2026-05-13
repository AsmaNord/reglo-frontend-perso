import React, { useEffect, useState } from 'react';
import { AlertTriangle, Database, RadioTower, UserCheck } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';

const AdminDashboard = () => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        axiosInstance.get('core/admin/dashboard/')
            .then((response) => setData(response.data))
            .catch((err) => setError(err.response?.data?.detail || 'Chargement du tableau de bord impossible.'))
            .finally(() => setLoading(false));
    }, []);

    const cards = [
        { label: 'Utilisateurs en attente', value: data?.cards?.pending_users ?? 0, icon: UserCheck, color: '#b76e00' },
        { label: 'Textes scrapés sur 24h', value: data?.cards?.scraped_texts_24h ?? 0, icon: Database, color: '#1f7a4d' },
        { label: 'Sources actives', value: data?.cards?.active_sources ?? 0, icon: RadioTower, color: '#246fb2' },
        { label: 'Alertes système', value: data?.cards?.system_alerts ?? 0, icon: AlertTriangle, color: '#b42318' },
    ];

    if (loading) return <p style={stateStyle}>Chargement du tableau de bord...</p>;

    return (
        <div>
            <h2 style={titleStyle}>Tableau de bord</h2>
            {error && <p style={errorStyle}>{error}</p>}

            <div style={gridStyle}>
                {cards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <section key={card.label} style={cardStyle}>
                            <Icon size={24} color={card.color} />
                            <strong style={{ ...valueStyle, color: card.color }}>{card.value}</strong>
                            <span style={labelStyle}>{card.label}</span>
                        </section>
                    );
                })}
            </div>

            <section style={panelStyle}>
                <h3 style={panelTitleStyle}>Dernières activités admin/system</h3>
                {(data?.activities || []).length === 0 ? (
                    <p style={emptyStyle}>Aucune activité récente.</p>
                ) : (
                    <div style={activityListStyle}>
                        {data.activities.map((activity) => (
                            <div key={activity.id} style={activityItemStyle}>
                                <strong>{activity.title}</strong>
                                <span>{activity.actor_email || 'Système'} · {new Date(activity.created_at).toLocaleString('fr-FR')}</span>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
};

const titleStyle = { margin: '0 0 24px', color: '#243447' };
const stateStyle = { color: '#52616f' };
const errorStyle = { color: '#b42318', backgroundColor: '#fff1f0', padding: '10px 12px', borderRadius: '6px' };
const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '28px' };
const cardStyle = { backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #e5e9ef', display: 'grid', gap: '10px' };
const valueStyle = { fontSize: '28px' };
const labelStyle = { color: '#667085', fontSize: '14px' };
const panelStyle = { backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e5e9ef' };
const panelTitleStyle = { margin: 0, padding: '18px 20px', borderBottom: '1px solid #edf1f5', color: '#243447' };
const emptyStyle = { margin: 0, padding: '20px', color: '#667085' };
const activityListStyle = { display: 'grid' };
const activityItemStyle = { padding: '14px 20px', borderBottom: '1px solid #f0f3f6', display: 'grid', gap: '4px', color: '#243447', fontSize: '14px' };

export default AdminDashboard;
