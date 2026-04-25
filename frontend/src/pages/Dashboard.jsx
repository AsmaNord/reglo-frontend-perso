import React from 'react';
import { motion } from 'framer-motion';
import { FileText, AlertTriangle, CheckCircle, Users } from 'lucide-react';
import './Dashboard.css';

function Dashboard() {
    const role = localStorage.getItem('user_role');

    const stats = [
        { label: 'Lois suivies', value: '12', icon: <FileText color="#3498db" />, trend: '+2 ce mois' },
        { label: 'Alertes critiques', value: '3', icon: <AlertTriangle color="#f1c40f" />, trend: 'Action requise' },
        { label: 'Conformité', value: '85%', icon: <CheckCircle color="#2ecc71" />, trend: 'Stable' },
        { label: 'Membres actifs', value: role === 'MANAGER' ? '5' : '1', icon: <Users color="#9b59b6" />, trend: 'En ligne' },
    ];

    return (
        <motion.div 
            className="dashboard-content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
        >
            <div className="welcome-section">
                <h1>Bienvenue, {role === 'MANAGER' ? 'Directeur' : 'Collaborateur'}</h1>
                <p>Voici l'état actuel de votre conformité réglementaire.</p>
            </div>

            <div className="stats-grid">
                {stats.map((stat, index) => (
                    <motion.div 
                        key={index} 
                        className="stat-card"
                        whileHover={{ translateY: -5 }}
                    >
                        <div className="stat-icon-wrapper">
                            {stat.icon}
                        </div>
                        <div className="stat-info">
                            <h3>{stat.value}</h3>
                            <p className="stat-label">{stat.label}</p>
                            <span className="stat-trend">{stat.trend}</span>
                        </div>
                    </motion.div>
                ))}
            </div>

            <div className="activity-section">
                <div className="section-header">
                    <h3>Résumé de l'activité</h3>
                    <button className="text-btn">Voir tout</button>
                </div>
                <div className="empty-activity">
                    <div className="empty-illustration">📜</div>
                    <p>Aucune nouvelle alerte pour le moment.</p>
                    <span>Les mises à jour du Journal Officiel apparaîtront ici.</span>
                </div>
            </div>
        </motion.div>
    );
}

export default Dashboard;