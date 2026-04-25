import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import {
    UserPlus, Mail, Shield, Trash2, UserCheck,
    Clock, Users, Crown, Check, X, Lock, AlertCircle
} from 'lucide-react';
import './ManagerTeam.css';

const ManagerTeam = () => {
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("LECTEUR");
    const [collaborators, setCollaborators] = useState([]);
    const [loading, setLoading] = useState(true);

    // États ergonomiques
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    const [notification, setNotification] = useState(null);

    const MAX_FREE_MEMBERS = 4;
    const isQuotaReached = collaborators.length >= MAX_FREE_MEMBERS;

    const showNotice = (msg, type = "success") => {
        setNotification({ msg, type });
        setTimeout(() => setNotification(null), 3500);
    };

    const fetchTeam = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get('http://127.0.0.1:8000/api/core/my-team/', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCollaborators(response.data);
            setLoading(false);
        } catch (err) {
            console.error("Erreur chargement équipe", err);
            // Mock pour le test visuel
            setCollaborators([
                { id: 1, email: "ahmed@reglo.dz", role: "ANALYSTE", is_pending: false, last_active: "Il y a 2h" },
                { id: 2, email: "sara.dev@company.com", role: "LECTEUR", is_pending: true, last_active: "Jamais" }
            ]);
            setLoading(false);
        }
    }

    const handleRoleChange = async (userId, newRole) => {
        try {
            const token = localStorage.getItem('token');

            // L'URL doit correspondre au urls.py de Django
            const response = await axios.patch(
                `http://127.0.0.1:8000/api/core/update-role/${userId}/`,
                { role: newRole },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            // Mise à jour de l'état local pour que l'interface change tout de suite
            setCollaborators(prev => prev.map(c =>
                c.id === userId ? { ...c, role: newRole } : c
            ));

            showNotice("Rôle mis à jour !");
        } catch (err) {
            console.error("Erreur de mise à jour:", err.response?.data);
            showNotice("Échec de la mise à jour du rôle", "error");
        }
    };

    useEffect(() => { fetchTeam(); }, []);

    const handleInvite = async (e) => {
        e.preventDefault();
        if (isQuotaReached) return;
        try {
            const token = localStorage.getItem('token');
            await axios.post('http://127.0.0.1:8000/api/core/invite-collaborator/',
                { email, role },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setEmail("");
            showNotice(`Invitation envoyée à ${email}`);
            fetchTeam();
        } catch (err) {
            showNotice(err.response?.data?.error || "Erreur d'invitation", "error");
        }
    };

    const handleDelete = async (userId) => {
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`http://127.0.0.1:8000/api/core/delete-collaborator/${userId}/`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setDeleteConfirm(null);
            showNotice("Collaborateur retiré", "success");
            fetchTeam();
        } catch (err) {
            showNotice("Erreur lors de la suppression", "error");
        }
    };

    if (loading) return (
        <div className="loader-container">
            <div className="spinner"></div>
            <p>Analyse de la structure d'équipe...</p>
        </div>
    );

    return (
        <motion.div className="team-container" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>

            {/* 1. SMART QUOTA HEADER */}
            <header className="team-header">
                <div className="header-text">
                    <h1>Mon Équipe</h1>
                    <p>Gérez les accès et les rôles de vos collaborateurs REGLO.</p>
                </div>
                <div className="quota-card-minimal">
                    <div className="quota-stats">
                        <span>Licences Gratuites</span>
                        <span className={isQuotaReached ? "quota-count full" : "quota-count"}>
                            {collaborators.length} / {MAX_FREE_MEMBERS}
                        </span>
                    </div>
                    <div className="quota-bar-track">
                        <motion.div
                            className="quota-bar-fill"
                            initial={{ width: 0 }}
                            animate={{ width: `${(collaborators.length / MAX_FREE_MEMBERS) * 100}%` }}
                            transition={{ duration: 1, ease: "circOut" }}
                            style={{ background: isQuotaReached ? '#001a0d' : '#2da464' }}
                        />
                    </div>
                    {isQuotaReached && <div className="quota-premium-tag"><Crown size={12} /> Plan Limité</div>}
                </div>
            </header>

            {/* 2. FEATURE GATING (Invite Section) */}
            <section className={`invite-section ${isQuotaReached ? 'is-locked' : ''}`}>
                <div className="invite-card">
                    <div className="invite-title">
                        <UserPlus size={20} className={isQuotaReached ? "text-muted" : "icon-green"} />
                        <h3>{isQuotaReached ? "Quota Maximum Atteint" : "Inviter un collaborateur"}</h3>
                    </div>
                    <form onSubmit={handleInvite} className="invite-form">
                        <div className="input-group">
                            <Mail size={18} className="input-icon" />
                            <input
                                type="email" placeholder="adresse@email.com"
                                value={email} onChange={(e) => setEmail(e.target.value)}
                                disabled={isQuotaReached} required
                            />
                        </div>
                        <div className="input-group">
                            <Shield size={18} className="input-icon" />
                            <select value={role} onChange={(e) => setRole(e.target.value)} disabled={isQuotaReached}>
                                <option value="LECTEUR">Lecteur (Lecture seule)</option>
                                <option value="ANALYSTE">Analyste (Édition)</option>
                            </select>
                        </div>
                        <button type="submit" className={`invite-btn ${isQuotaReached ? 'premium-glow' : ''}`}>
                            {isQuotaReached ? "Passer au Premium" : "Envoyer l'invitation"}
                        </button>
                    </form>

                    {isQuotaReached && (
                        <motion.div className="lock-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                            <Lock size={20} />
                            <p>Vous avez utilisé vos 5 slots gratuits.</p>
                            <button className="upgrade-link">Débloquer l'équipe illimitée →</button>
                        </motion.div>
                    )}
                </div>
            </section>

            {/* NOTIFICATIONS ERGONOMIQUES */}
            <AnimatePresence>
                {notification && (
                    <motion.div
                        className={`reglo-toast ${notification.type}`}
                        initial={{ y: 50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 20, opacity: 0 }}
                    >
                        {notification.type === "success" ? <Check size={18} /> : <AlertCircle size={18} />}
                        {notification.msg}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* 3 & 5. MEMBERS TABLE + MICRO-INTERACTIONS */}
            <div className="team-table-wrapper">
                <table className="team-table">
                    <thead>
                        <tr>
                            <th>Collaborateur</th>
                            <th>Rôle</th>
                            <th>Statut</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        <AnimatePresence mode="popLayout">
                            {collaborators.length === 0 ? (
                                <motion.tr
                                    key="empty"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                >
                                    <td colSpan="4" className="empty-state-row">
                                        <div className="empty-content">
                                            <Users size={32} />
                                            <p>Aucun collaborateur. Invitez votre binôme pour commencer !</p>
                                        </div>
                                    </td>
                                </motion.tr>
                            ) : (
                                collaborators.map(c => (
                                    <motion.tr
                                        key={c.id}
                                        layout
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, x: -30 }}
                                        transition={{ duration: 0.2 }}
                                    >
                                        {/* COLONNE : IDENTITÉ */}
                                        <td className="user-cell">
                                            <div className="user-avatar-modern">
                                                {c.email.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="user-info-text">
                                                <span className="user-email">{c.email}</span>
                                                <span className="user-activity">Dernière activité : {c.last_active || "2h"}</span>
                                            </div>
                                        </td>

                                        {/* COLONNE : RÔLE INTERACTIF (Nouveauté) */}
                                        <td>
                                            <div className="role-selector-wrapper">
                                                <select
                                                    className={`role-badge-modern interactive ${c.role.toLowerCase()}`}
                                                    value={c.role}
                                                    onChange={(e) => handleRoleChange(c.id, e.target.value)}
                                                    title="Changer le rôle"
                                                >
                                                    <option value="LECTEUR">LECTEUR</option>
                                                    <option value="ANALYSTE">ANALYSTE</option>
                                                </select>
                                                <Shield size={12} className="select-icon-overlay" />
                                            </div>
                                        </td>

                                        {/* COLONNE : STATUT */}
                                        <td>
                                            <div className="status-flex">
                                                <span className={`status-dot ${c.is_pending ? 'pending-pulse' : 'active-solid'}`}></span>
                                                <span className="status-label">
                                                    {c.is_pending ? "En attente" : "Actif"}
                                                </span>
                                            </div>
                                        </td>

                                        {/* COLONNE : ACTIONS (DOUBLE-TAP) */}
                                        <td className="text-right">
                                            {deleteConfirm === c.id ? (
                                                <motion.div
                                                    className="confirm-group"
                                                    initial={{ scale: 0.8, opacity: 0 }}
                                                    animate={{ scale: 1, opacity: 1 }}
                                                >
                                                    <button
                                                        className="btn-confirm-yes"
                                                        onClick={() => handleDelete(c.id)}
                                                    >
                                                        Supprimer
                                                    </button>
                                                    <button
                                                        className="btn-confirm-no"
                                                        onClick={() => setDeleteConfirm(null)}
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </motion.div>
                                            ) : (
                                                <button
                                                    className="delete-member-btn"
                                                    onClick={() => setDeleteConfirm(c.id)}
                                                    title="Retirer du projet"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            )}
                                        </td>
                                    </motion.tr>
                                ))
                            )}
                        </AnimatePresence>
                    </tbody>
                </table>
            </div>
        </motion.div>
    );
};

export default ManagerTeam;