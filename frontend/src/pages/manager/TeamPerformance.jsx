import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, CheckCircle2, Clock, AlertCircle, BarChart3, Award } from 'lucide-react';
import './TeamPerformance.css';

const TeamPerformance = () => {
    const [stats, setStats] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const token = localStorage.getItem('token');
                const response = await axios.get('http://127.0.0.1:8000/api/core/team-stats/', {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setStats(response.data);
                setLoading(false);
            } catch (err) {
                console.error("Erreur stats", err);
                setStats([
                    { name: "Ahmed", tasksDone: 12, tasksPending: 3, performance: 85, avatar: "A" },
                    { name: "Sara", tasksDone: 8, tasksPending: 1, performance: 92, avatar: "S" },
                    { name: "Ryad", tasksDone: 5, tasksPending: 6, performance: 45, avatar: "R" }
                ]);
                setLoading(false);
            }
        };
        fetchStats();
    }, []);

    if (loading) return (
        <div className="performance-loader">
            <div className="pulse"></div>
            <p>Analyse des indicateurs clés...</p>
        </div>
    );

    return (
        <motion.div 
            className="perf-container"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
        >
            <div className="perf-header">
                <div>
                    <h1>Performances d'Équipe</h1>
                    <p>Analyse de l'efficacité opérationnelle et de la conformité.</p>
                </div>
                <div className="overall-badge">
                    <BarChart3 size={18} />
                    <span>Vue d'ensemble 2026</span>
                </div>
            </div>

            <div className="perf-grid">
                {stats.map((member, index) => (
                    <motion.div 
                        key={index} 
                        className="perf-card"
                        whileHover={{ y: -5 }}
                    >
                        <div className="card-top">
                            <div className="member-info">
                                <div className="member-avatar">{member.avatar}</div>
                                <h3>{member.name}</h3>
                            </div>
                            <div className={`perf-badge ${member.performance > 70 ? 'high' : 'low'}`}>
                                {member.performance > 70 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                                {member.performance}%
                            </div>
                        </div>

                        <div className="progress-section">
                            <div className="progress-labels">
                                <span>Taux de complétion</span>
                                <strong>{member.tasksDone} terminées</strong>
                            </div>
                            <div className="progress-bar-bg">
                                <motion.div 
                                    className="progress-bar-fill"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(member.tasksDone / (member.tasksDone + member.tasksPending)) * 100}%` }}
                                    transition={{ duration: 1, delay: 0.5 }}
                                ></motion.div>
                            </div>
                        </div>

                        <div className="mini-stats-grid">
                            <div className="m-stat-box">
                                <Clock size={16} className="text-blue" />
                                <div className="m-stat-data">
                                    <span className="m-stat-val">{member.tasksPending}</span>
                                    <span className="m-stat-label">En cours</span>
                                </div>
                            </div>
                            <div className="m-stat-box">
                                <AlertCircle size={16} className="text-red" />
                                <div className="m-stat-data">
                                    <span className="m-stat-val">0</span>
                                    <span className="m-stat-label">Retards</span>
                                </div>
                            </div>
                            <div className="m-stat-box">
                                <CheckCircle2 size={16} className="text-green" />
                                <div className="m-stat-data">
                                    <span className="m-stat-val">{member.tasksDone}</span>
                                    <span className="m-stat-label">Validées</span>
                                </div>
                            </div>
                        </div>

                        {member.performance > 90 && (
                            <div className="top-performer-tag">
                                <Award size={14} /> Top Performeur
                            </div>
                        )}
                    </motion.div>
                ))}
            </div>
        </motion.div>
    );
};

export default TeamPerformance;