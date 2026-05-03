import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    UserPlus, Mail, Shield, Trash2, UserCheck,
    Users, Crown, Check, X, Lock, AlertCircle
} from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './ManagerTeam.css';

const ManagerTeam = () => {
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("LECTEUR");
    const [companyDomains, setCompanyDomains] = useState([]);
    const [selectedDomainIds, setSelectedDomainIds] = useState([]);
    const [members, setMembers] = useState([]);
    const [invitations, setInvitations] = useState([]);
    const [license, setLicense] = useState({ name: "Licence Gratuite", limit: 3, used: 0, remaining: 3, is_limit_reached: false });
    const [selectedMember, setSelectedMember] = useState(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [loading, setLoading] = useState(true);

    // États ergonomiques
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    const [notification, setNotification] = useState(null);

    const isQuotaReached = license.is_limit_reached;

    const showNotice = (msg, type = "success") => {
        setNotification({ msg, type });
        setTimeout(() => setNotification(null), 3500);
    };

    const fetchTeam = async () => {
        try {
            const response = await axiosInstance.get('manager/team/');
            setCompanyDomains(response.data.company_domains || []);
            setMembers(response.data.members || []);
            setInvitations(response.data.invitations || []);
            setLicense(response.data.license || { name: "Licence Gratuite", limit: 3, used: 0, remaining: 3, is_limit_reached: false });
            setLoading(false);
        } catch (err) {
            console.error("Erreur chargement équipe", err);
            setLoading(false);
        }
    }

    const handleRoleChange = async (userId, newRole) => {
        try {
            if (`${userId}`.startsWith('inv-')) return;
            await axiosInstance.patch(`manager/team/${userId}/role/`, { role: newRole });

            setMembers(prev => prev.map(c =>
                c.id === userId ? { ...c, role: newRole } : c
            ));

            showNotice("Rôle mis à jour !");
        } catch (err) {
            console.error("Erreur de mise à jour:", err.response?.data);
            showNotice(err.response?.data?.role || "Échec de la mise à jour du rôle", "error");
        }
    };

    useEffect(() => { fetchTeam(); }, []);

    const handleInvite = async (e) => {
        e.preventDefault();
        if (isQuotaReached) return;
        try {
            await axiosInstance.post('manager/team/invite/', {
                email,
                role,
                company_domain_ids: selectedDomainIds,
            });
            setEmail("");
            setSelectedDomainIds([]);
            showNotice(`Invitation envoyée à ${email}`);
            fetchTeam();
        } catch (err) {
            const data = err.response?.data || {};
            showNotice(data.detail || data.role || data.email || data.non_field_errors?.[0] || "Erreur d'invitation", "error");
        }
    };

    const handleDelete = async (userId) => {
        try {
            if (`${userId}`.startsWith('inv-')) {
                if (!window.confirm("Révoquer cette invitation ?")) return;
                const invitationId = `${userId}`.replace('inv-', '');
                await axiosInstance.patch(`manager/team/invitations/${invitationId}/revoke/`, { confirm: true });
                setDeleteConfirm(null);
                showNotice("Invitation révoquée", "success");
                fetchTeam();
                return;
            }
            if (!window.confirm("Révoquer l'accès de ce collaborateur ?")) return;
            await axiosInstance.patch(`manager/team/${userId}/revoke/`, { confirm: true });
            setDeleteConfirm(null);
            showNotice("Collaborateur retiré", "success");
            fetchTeam();
        } catch (err) {
            showNotice(err.response?.data?.detail || "Erreur lors de la suppression", "error");
        }
    };

    const openProfile = async (userId) => {
        setProfileLoading(true);
        try {
            const response = await axiosInstance.get(`manager/team/${userId}/`);
            setSelectedMember(response.data);
        } catch (err) {
            showNotice(err.response?.data?.detail || "Profil indisponible", "error");
        } finally {
            setProfileLoading(false);
        }
    };

    const handleDomainSelection = (e) => {
        setSelectedDomainIds(Array.from(e.target.selectedOptions).map(option => Number(option.value)));
    };

    const handleMemberDomains = async (userId, selectedOptions) => {
        const company_domain_ids = Array.from(selectedOptions).map(option => Number(option.value));
        try {
            await axiosInstance.patch(`manager/team/${userId}/domains/`, { company_domain_ids });
            showNotice("Domaines mis à jour");
            fetchTeam();
        } catch (err) {
            showNotice(err.response?.data?.company_domain_ids || "Erreur de mise à jour des domaines", "error");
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
                            {license.used} / {license.limit}
                        </span>
                    </div>
                    <div className="quota-bar-track">
                        <motion.div
                            className="quota-bar-fill"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((license.used / license.limit) * 100, 100)}%` }}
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
                                <option value="LECTEUR">LECTEUR</option>
                                <option value="ANALYSTE">ANALYSTE</option>
                            </select>
                        </div>
                        <div className="input-group">
                            <Shield size={18} className="input-icon" />
                            <select
                                multiple
                                value={selectedDomainIds.map(String)}
                                onChange={handleDomainSelection}
                                disabled={isQuotaReached}
                            >
                                {companyDomains.map(domain => (
                                    <option key={domain.id} value={domain.id}>{domain.label}</option>
                                ))}
                            </select>
                        </div>
                        <button type="submit" className={`invite-btn ${isQuotaReached ? 'premium-glow' : ''}`}>
                            {isQuotaReached ? "Quota atteint" : "Envoyer l'invitation"}
                        </button>
                    </form>

                    {isQuotaReached && (
                        <motion.div className="lock-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                            <Lock size={20} />
                            <p>Vous avez utilisé vos {license.limit} accès gratuits.</p>
                            <button type="button" className="upgrade-link">Licence supérieure requise</button>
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

            <h2 className="team-section-title">Membres actifs</h2>
            <div className="team-table-wrapper">
                <table className="team-table">
                    <thead>
                        <tr>
                            <th>Collaborateur</th>
                            <th>Rôle</th>
                            <th>Domaines</th>
                            <th>Statut</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        <AnimatePresence mode="popLayout">
                            {members.length === 0 ? (
                                <motion.tr
                                    key="empty"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                >
                                    <td colSpan="5" className="empty-state-row">
                                        <div className="empty-content">
                                            <Users size={32} />
                                            <p>Aucun collaborateur actif.</p>
                                        </div>
                                    </td>
                                </motion.tr>
                            ) : (
                                members.map(c => (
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
                                                <span className="user-activity">
                                                    Dernière activité : {c.last_activity ? new Date(c.last_activity).toLocaleString('fr-FR') : "Non renseignée"}
                                                </span>
                                            </div>
                                        </td>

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

                                        <td>
                                            <select
                                                multiple
                                                className="domain-select"
                                                value={(c.company_domains || []).map(domain => String(domain.id))}
                                                onChange={(e) => handleMemberDomains(c.id, e.target.selectedOptions)}
                                            >
                                                {companyDomains.map(domain => (
                                                    <option key={domain.id} value={domain.id}>{domain.label}</option>
                                                ))}
                                            </select>
                                        </td>

                                        <td>
                                            <div className="status-flex">
                                                <span className="status-dot active-solid"></span>
                                                <span className="status-label">Actif</span>
                                            </div>
                                        </td>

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
                                                <div className="member-actions">
                                                    <button
                                                        className="delete-member-btn"
                                                        onClick={() => openProfile(c.id)}
                                                        title="Voir le profil"
                                                    >
                                                        <UserCheck size={18} />
                                                    </button>
                                                    <button
                                                        className="delete-member-btn"
                                                        onClick={() => setDeleteConfirm(c.id)}
                                                        title="Retirer du projet"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </motion.tr>
                                ))
                            )}
                        </AnimatePresence>
                    </tbody>
                </table>
            </div>

            <h2 className="team-section-title">Invitations en attente</h2>
            <div className="team-table-wrapper">
                <table className="team-table">
                    <thead>
                        <tr>
                            <th>Invitation</th>
                            <th>Rôle prévu</th>
                            <th>Domaines prévus</th>
                            <th>Statut</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {invitations.length === 0 ? (
                            <tr>
                                <td colSpan="5" className="empty-state-row">
                                    <div className="empty-content">
                                        <Mail size={32} />
                                        <p>Aucune invitation en attente.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : invitations.map(inv => (
                            <tr key={inv.id}>
                                <td className="user-cell">
                                    <div className="user-avatar-modern">{inv.email.charAt(0).toUpperCase()}</div>
                                    <div className="user-info-text">
                                        <span className="user-email">{inv.email}</span>
                                        <span className="user-activity">Envoyée le {inv.invited_at ? new Date(inv.invited_at).toLocaleString('fr-FR') : "-"}</span>
                                    </div>
                                </td>
                                <td><span className={`role-badge-modern ${inv.role.toLowerCase()}`}>{inv.role}</span></td>
                                <td>
                                    <span className="domain-summary">
                                        {(inv.company_domains || []).map(domain => domain.label).join(", ") || "Aucun"}
                                    </span>
                                </td>
                                <td>
                                    <div className="status-flex">
                                        <span className="status-dot pending-pulse"></span>
                                        <span className="status-label">En attente</span>
                                    </div>
                                </td>
                                <td className="text-right">
                                    <button
                                        className="delete-member-btn"
                                        onClick={() => handleDelete(`inv-${inv.id}`)}
                                        title="Révoquer l'invitation"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <AnimatePresence>
                {selectedMember && (
                    <motion.div
                        className="member-modal-backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <motion.div className="member-modal" initial={{ y: 20 }} animate={{ y: 0 }}>
                            <button className="member-modal-close" onClick={() => setSelectedMember(null)}>
                                <X size={16} />
                            </button>
                            <h3>{selectedMember.full_name || selectedMember.email}</h3>
                            <p>{selectedMember.email}</p>
                            <div className="member-profile-grid">
                                <span>Rôle</span><strong>{selectedMember.role}</strong>
                                <span>Statut</span><strong>{selectedMember.status}</strong>
                                <span>Domaines</span><strong>{(selectedMember.company_domains || []).map(domain => domain.label).join(", ") || "-"}</strong>
                                <span>Arrivée</span><strong>{selectedMember.joined_at ? new Date(selectedMember.joined_at).toLocaleDateString('fr-FR') : "-"}</strong>
                                <span>Dernière activité</span><strong>{selectedMember.last_activity ? new Date(selectedMember.last_activity).toLocaleString('fr-FR') : "-"}</strong>
                                <span>Tâches</span>
                                <strong>
                                    {selectedMember.task_stats?.completed_tasks || 0}/{selectedMember.task_stats?.total_tasks || 0} terminées,
                                    {" "}{selectedMember.task_stats?.late_tasks || 0} en retard
                                </strong>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
                {profileLoading && <div className="profile-loading">Chargement du profil...</div>}
            </AnimatePresence>
        </motion.div>
    );
};

export default ManagerTeam;
