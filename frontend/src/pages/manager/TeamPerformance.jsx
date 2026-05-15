import React, { useState, useEffect } from 'react';
import { motion as Motion } from 'framer-motion';
import { TrendingUp, TrendingDown, CheckCircle2, Clock, AlertCircle, BarChart3, Award } from 'lucide-react';
import axiosInstance from '../../api/axiosConfig';
import './TeamPerformance.css';

const TeamPerformance = () => {
    const currentYear = new Date().getFullYear();
    const [stats, setStats] = useState([]);
    const [summary, setSummary] = useState(null);
    const [year, setYear] = useState(currentYear);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                setLoading(true);
                const response = await axiosInstance.get('manager/performance/', { params: { year } });
                setStats(response.data.collaborators || []);
                setSummary(response.data.summary || null);
                setLoading(false);
            } catch (err) {
                console.error("Erreur stats", err);
                setLoading(false);
            }
        };
        fetchStats();
    }, [year]);

    if (loading) return (
        <div className="performance-loader">
            <div className="pulse"></div>
            <p>Analyse des indicateurs clés...</p>
        </div>
    );

    return (
        <Motion.div 
            className="perf-container"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
        >
            <div className="perf-header">
                <div>
                    <h1>Performances d'Équipe</h1>
                    <p>Analyse de l'efficacité opérationnelle et de la conformité.</p>
                </div>
                <label className="overall-badge year-selector">
                    <BarChart3 size={18} />
                    <span>Année</span>
                    <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
                        {[currentYear + 1, currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map(item => (
                            <option key={item} value={item}>{item}</option>
                        ))}
                    </select>
                </label>
            </div>

            {summary && (
                <div className="company-summary-grid">
                    <div><strong>{summary.total_tasks}</strong><span>Tâches totales</span></div>
                    <div><strong>{summary.completed_tasks}</strong><span>Terminées/validées</span></div>
                    <div><strong>{summary.in_progress_tasks}</strong><span>En cours</span></div>
                    <div><strong>{summary.late_tasks}</strong><span>En retard</span></div>
                    <div><strong>{summary.completion_percentage}%</strong><span>Complétion</span></div>
                </div>
            )}

            <div className="perf-grid">
                {stats.map((member, index) => (
                    <Motion.div 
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
                                <Motion.div 
                                    className="progress-bar-fill"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${member.completion_percentage || member.performance || 0}%` }}
                                    transition={{ duration: 1, delay: 0.5 }}
                                ></Motion.div>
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
                                    <span className="m-stat-val">{member.late_tasks || 0}</span>
                                    <span className="m-stat-label">Retards</span>
                                </div>
                            </div>
                            <div className="m-stat-box">
                                <CheckCircle2 size={16} className="text-green" />
                                <div className="m-stat-data">
                                    <span className="m-stat-val">{member.tasksDone}</span>
                                    <span className="m-stat-label">Terminées</span>
                                </div>
                            </div>
                        </div>

                        {member.performance > 90 && (
                            <div className="top-performer-tag">
                                <Award size={14} /> Top Performeur
                            </div>
                        )}
                    </Motion.div>
                ))}
            </div>
        </Motion.div>
    );
};

export default TeamPerformance;
