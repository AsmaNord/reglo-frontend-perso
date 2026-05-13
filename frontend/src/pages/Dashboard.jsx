import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, AlertTriangle, CheckCircle, Users } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './Dashboard.css';

function Dashboard() {
    const role = localStorage.getItem('user_role');
    const [summary, setSummary] = useState({
        tracked_legal_texts: 0,
        critical_alerts: 0,
        conformity: 100,
        active_members: 0,
        latest_activity: [],
    });

    useEffect(() => {
        const fetchSummary = async () => {
            try {
                const response = await axiosInstance.get('manager/dashboard/');
                setSummary(response.data);
            } catch (error) {
                console.error("Erreur chargement dashboard manager:", error);
            }
        };
        fetchSummary();
    }, []);

    const stats = [
        { label: 'Lois suivies', value: summary.tracked_legal_texts, icon: <FileText color="#3498db" />, trend: 'Flux entreprise' },
        { label: 'Alertes critiques', value: summary.critical_alerts, icon: <AlertTriangle color="#f1c40f" />, trend: 'Action requise' },
        { label: 'Conformité', value: `${summary.conformity}%`, icon: <CheckCircle color="#2ecc71" />, trend: 'Tâches validées' },
        { label: 'Membres actifs', value: summary.active_members, icon: <Users color="#9b59b6" />, trend: 'Entreprise' },
    ];

    return (
        <motion.div 
            className="dashboard-content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
        >
            <div className="welcome-section">
                <h1>Bienvenue, {role === 'MANAGER' ? 'Directeur' : role === 'LECTEUR' ? 'Lecteur' : 'Analyste'}</h1>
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
                    <h3>Dernières actions</h3>
                    <Link to="/regulations" className="text-btn">Voir tout</Link>
                </div>
                {summary.latest_activity?.length ? (
                    <div className="empty-activity">
                        {summary.latest_activity.map((item) => (
                            <Link
                                key={`${item.type}-${item.url}-${item.date}`}
                                to={item.url || "/regulations"}
                                className="activity-link"
                            >
                                <strong>{item.title || "Action REGLO"}</strong>
                                <span>
                                    {item.type || "action"} • {item.status || "-"} • {item.date ? new Date(item.date).toLocaleString('fr-FR') : 'Date non renseignée'}
                                </span>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <div className="empty-activity">
                        <p>Aucune action récente.</p>
                        <span>Les nouveaux textes, tâches, invitations et archives apparaîtront ici.</span>
                    </div>
                )}
            </div>
        </motion.div>
    );
}

export default Dashboard;
