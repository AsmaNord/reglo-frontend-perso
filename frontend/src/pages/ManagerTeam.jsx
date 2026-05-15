import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
    UserPlus, Mail, Shield, Trash2, UserCheck,
    Users, Crown, Check, X, Lock, AlertCircle, Info, Eye
} from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './ManagerTeam.css';

const ManagerTeam = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("LECTEUR");
    const [companyDomains, setCompanyDomains] = useState([]);
    const [selectedDomainIds, setSelectedDomainIds] = useState([]);
    const [members, setMembers] = useState([]);
    const [invitations, setInvitations] = useState([]);
    const [license, setLicense] = useState({ name: "Licence Gratuite", limit: 3, used: 0, remaining: 3, is_limit_reached: false });
    const [selectedMember, setSelectedMember] = useState(null);
    const [selectedInvitation, setSelectedInvitation] = useState(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileCache, setProfileCache] = useState({});
    const [loading, setLoading] = useState(true);
    const [domainRequest, setDomainRequest] = useState(null);
    const [domainRequestSelection, setDomainRequestSelection] = useState([]);

    // États ergonomiques
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    const [notification, setNotification] = useState(null);
    const [showDomainError, setShowDomainError] = useState(false);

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
            fetchTeam();
        } catch (err) {
            console.error("Erreur de mise à jour:", err.response?.data);
            showNotice(err.response?.data?.role || "Échec de la mise à jour du rôle", "error");
        }
    };

    useEffect(() => { fetchTeam(); }, []);

    useEffect(() => {
        if (role === "ANALYSTE" && selectedDomainIds.length === 0 && companyDomains.length > 0) {
            setSelectedDomainIds(companyDomains.map(domain => domain.id));
        }
    }, [role, companyDomains, selectedDomainIds.length]);

    const handleInvite = async (e) => {
        e.preventDefault();
        if (isQuotaReached) return;

        try {
            await axiosInstance.post('manager/team/invite/', {
                email,
                role,
                company_domain_ids: role === "LECTEUR" ? [] : selectedDomainIds,
            });
            setEmail("");
            setSelectedDomainIds([]);
            setShowDomainError(false);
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
                const invitationId = `${userId}`.replace('inv-', '');
                await axiosInstance.patch(`manager/team/invitations/${invitationId}/revoke/`, { confirm: true });
                setDeleteConfirm(null);
                showNotice("Invitation révoquée", "success");
                fetchTeam();
                return;
            }
            await axiosInstance.patch(`manager/team/${userId}/revoke/`, { confirm: true });
            setDeleteConfirm(null);
            showNotice("Collaborateur retiré", "success");
            fetchTeam();
        } catch (err) {
            showNotice(err.response?.data?.detail || "Erreur lors de la suppression", "error");
        }
    };

    const openProfile = async (userId) => {
        const cached = profileCache[userId] || members.find(member => member.id === userId);
        if (cached) setSelectedMember(cached);
        setProfileLoading(true);
        try {
            const response = await axiosInstance.get(`manager/team/${userId}/`);
            setProfileCache(prev => ({ ...prev, [userId]: response.data }));
            setSelectedMember(response.data);
        } catch (err) {
            showNotice(err.response?.data?.detail || "Profil indisponible", "error");
        } finally {
            setProfileLoading(false);
        }
    };

    useEffect(() => {
        const notificationId = searchParams.get('demandeDomaines');
        if (!notificationId || loading) return;
        const loadDomainRequest = async () => {
            try {
                const notifResponse = await axiosInstance.get(`alerts/notifications/${notificationId}/`);
                const metadata = notifResponse.data.metadata || {};
                const analystId = metadata.analyst_user_id;
                const member = members.find(item => item.id === analystId);
                const memberResponse = member ? { data: member } : await axiosInstance.get(`manager/team/${analystId}/`);
                setDomainRequest({
                    notificationId,
                    notification: notifResponse.data,
                    analyst: memberResponse.data,
                    requestedDomains: metadata.requested_domains || [],
                });
                setDomainRequestSelection(metadata.requested_domain_ids || []);
            } catch {
                showNotice("Demande de domaines introuvable", "error");
            }
        };
        loadDomainRequest();
    }, [searchParams, loading, members]);

    const toggleDomain = (domainId) => {
        setShowDomainError(false);
        setSelectedDomainIds(prev =>
            prev.includes(domainId)
                ? prev.filter(id => id !== domainId)
                : [...prev, domainId]
        );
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

    const toggleProfileDomain = async (domainId) => {
        if (!selectedMember) return;
        const currentIds = (selectedMember.company_domains || []).map(domain => domain.id);
        const nextIds = currentIds.includes(domainId)
            ? currentIds.filter(id => id !== domainId)
            : [...currentIds, domainId];
        const nextDomains = companyDomains.filter(domain => nextIds.includes(domain.id));
        setSelectedMember(prev => prev ? { ...prev, company_domains: nextDomains } : prev);
        try {
            await axiosInstance.patch(`manager/team/${selectedMember.id}/domains/`, { company_domain_ids: nextIds });
            setProfileCache(prev => ({
                ...prev,
                [selectedMember.id]: {
                    ...(prev[selectedMember.id] || selectedMember),
                    company_domains: nextDomains,
                },
            }));
            fetchTeam();
        } catch (err) {
            showNotice(err.response?.data?.company_domain_ids || "Erreur de mise à jour des domaines", "error");
            openProfile(selectedMember.id);
        }
    };

    const toggleDomainRequestSelection = (domainId) => {
        setDomainRequestSelection(prev => prev.includes(domainId)
            ? prev.filter(id => id !== domainId)
            : [...prev, domainId]
        );
    };

    const closeDomainRequest = () => {
        setDomainRequest(null);
        setDomainRequestSelection([]);
        setSearchParams({});
    };

    const handleDomainRequestDecision = async (action) => {
        try {
            await axiosInstance.patch(`manager/domain-requests/${domainRequest.notificationId}/`, {
                action,
                company_domain_ids: domainRequestSelection,
            });
            showNotice(action === 'assign' ? "Domaines assignés" : "Demande ignorée", "success");
            closeDomainRequest();
            fetchTeam();
        } catch (err) {
            showNotice(err.response?.data?.company_domain_ids || "Traitement de la demande impossible", "error");
        }
    };

    if (loading) return (
        <div className="loader-container">
            <div className="spinner"></div>
            <p>Analyse de la structure d'équipe...</p>
        </div>
    );

    return (
        <Motion.div className="team-container" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>

            <header className="team-header">
                <div className="header-text">
                    <h1>Mon Équipe</h1>
                </div>
                <div className="quota-card-minimal">
                    <div className="quota-stats">
                        <span>Licences Gratuites</span>
                        <span className={isQuotaReached ? "quota-count full" : "quota-count"}>
                            {license.used} / {license.limit}
                        </span>
                    </div>
                    <div className="quota-bar-track">
                        <Motion.div
                            className="quota-bar-fill"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((license.used / license.limit) * 100, 100)}%` }}
                            transition={{ duration: 1, ease: "circOut" }}
                            style={{ background: isQuotaReached ? '#f38517' : '#2da464' }}
                        />
                    </div>
                    {isQuotaReached && <div className="quota-premium-tag"><Crown size={12} /> Plan Limité</div>}
                </div>
            </header>

            <section className="invite-section-card">
                <div className="invite-title">
                    <UserPlus size={20} className={isQuotaReached ? "text-muted" : "icon-green"} />
                    <h3>{isQuotaReached ? "Quota Maximum Atteint" : "Inviter un collaborateur"}</h3>
                </div>

                <form onSubmit={handleInvite} className={`invite-form-grid ${isQuotaReached ? 'disabled-opacity' : ''}`}>
                    <div className="input-with-icon">
                        <Mail size={16} color="#94a3b8" />
                        <input
                            type="email" placeholder="Email du collaborateur..."
                            value={email} onChange={(e) => setEmail(e.target.value)}
                            disabled={isQuotaReached} required
                        />
                    </div>

                    <div className="role-toggle-group">
                        <button
                            type="button"
                            className={`role-btn ${role === "LECTEUR" ? "active" : ""}`}
                            onClick={() => setRole("LECTEUR")}
                            disabled={isQuotaReached}
                        >
                            <Shield size={14} /> Lecteur
                        </button>
                        <button
                            type="button"
                            className={`role-btn ${role === "ANALYSTE" ? "active" : ""}`}
                            onClick={() => setRole("ANALYSTE")}
                            disabled={isQuotaReached}
                        >
                            <UserCheck size={14} /> Analyste
                        </button>
                    </div>

                    <div className="domain-chips-container">
                        {role === "LECTEUR" ? (
                            <div className="lecteur-info-box">
                                <span className="lecteur-all-access-text">
                                    <Info size={16} /> Le lecteur a un accès complet en consultation sur tous les domaines.
                                </span>
                            </div>
                        ) : (
                            <>
                                <div className={`chips-grid ${showDomainError ? 'required-error' : ''}`}>
                                    {companyDomains.map(domain => (
                                        <button
                                            key={domain.id}
                                            type="button"
                                            className={`chip-item ${selectedDomainIds.includes(domain.id) ? 'active' : ''}`}
                                            onClick={() => toggleDomain(domain.id)}
                                            disabled={isQuotaReached}
                                        >
                                            {domain.label}
                                        </button>
                                    ))}
                                </div>
                                {showDomainError && <span className="error-text">Sélectionnez au moins un domaine</span>}
                            </>
                        )}
                    </div>

                    <button
                        type="submit"
                        className="btn-send-invite"
                        disabled={isQuotaReached || !email}
                    >
                        <Mail size={18} />
                        {isQuotaReached ? "Quota atteint" : "Inviter"}
                    </button>
                </form>

                {isQuotaReached && (
                    <div className="limit-message">
                        <Lock size={14} /> Vous avez atteint la limite de votre plan actuel.
                    </div>
                )}
            </section>

            <AnimatePresence>
                {notification && (
                    <Motion.div
                        className={`reglo-toast ${notification.type}`}
                        initial={{ y: 50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 20, opacity: 0 }}
                    >
                        {notification.type === "success" ? <Check size={18} /> : <AlertCircle size={18} />}
                        {notification.msg}
                    </Motion.div>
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
                                <Motion.tr key="empty">
                                    <td colSpan="5" className="empty-state-row">
                                        <div className="empty-content">
                                            <Users size={32} />
                                            <p>Aucun collaborateur actif.</p>
                                        </div>
                                    </td>
                                </Motion.tr>
                            ) : (
                                members.map(c => (
                                    <Motion.tr
                                        key={c.id}
                                        layout
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, x: -30 }}
                                    >
                                        <td className="user-cell" data-label="Collaborateur">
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

                                        <td data-label="Rôle">
                                            <div className="role-selector-wrapper">
                                                <select
                                                    className={`role-badge-modern interactive ${c.role.toLowerCase()}`}
                                                    value={c.role}
                                                    onChange={(e) => handleRoleChange(c.id, e.target.value)}
                                                >
                                                    <option value="LECTEUR">LECTEUR</option>
                                                    <option value="ANALYSTE">ANALYSTE</option>
                                                </select>
                                                <Shield size={12} className="select-icon-overlay" />
                                            </div>
                                        </td>

                                        <td data-label="Domaines">
                                            {c.role === 'LECTEUR' ? (
                                                <div className="lecteur-table-domain">
                                                    <Check size={14} className="icon-green" />
                                                    <span>Tous les domaines</span>
                                                </div>
                                            ) : (
                                                <div className="domain-manage-container">
                                                    <div className="active-chips-inline">
                                                        {c.company_domains && c.company_domains.map(dom => (
                                                            <span key={dom.id} className="mini-chip">
                                                                {dom.label}
                                                            </span>
                                                        ))}
                                                        {(!c.company_domains || c.company_domains.length === 0) &&
                                                            <span className="no-domain-text">Aucun domaine</span>
                                                        }
                                                        {c.domain_update_required && (
                                                            <span className="domain-update-warning">Domaines à mettre à jour</span>
                                                        )}
                                                    </div>

                                                    <div className="selector-overlay">
                                                        <select
                                                            multiple
                                                            className="minimal-domain-selector"
                                                            value={(c.company_domains || []).map(d => String(d.id))}
                                                            onChange={(e) => handleMemberDomains(c.id, e.target.selectedOptions)}
                                                        >
                                                            {companyDomains.map(domain => (
                                                                <option key={domain.id} value={domain.id}>
                                                                    {domain.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <span className="edit-hint">Maintenir Ctrl pour multi-sélection</span>
                                                    </div>
                                                </div>
                                            )}
                                        </td>

                                        <td data-label="Statut">
                                            <div className="status-flex">
                                                <span className="status-dot active-solid"></span>
                                                <span className="status-label">Actif</span>
                                            </div>
                                        </td>

                                        <td className="text-right" data-label="Actions">
                                            {deleteConfirm === c.id ? (
                                                <div className="confirm-group">
                                                    <button className="btn-confirm-yes" onClick={() => handleDelete(c.id)}>Supprimer</button>
                                                    <button className="btn-confirm-no" onClick={() => setDeleteConfirm(null)}><X size={14} /></button>
                                                </div>
                                            ) : (
                                                <div className="member-actions">
                                                    <button className="delete-member-btn" onClick={() => openProfile(c.id)} title="Voir le profil">
                                                        <UserCheck size={18} />
                                                    </button>
                                                    <button className="delete-member-btn" onClick={() => setDeleteConfirm(c.id)} title="Retirer">
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </Motion.tr>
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
                                <td className="user-cell" data-label="Invitation">
                                    <div className="user-avatar-modern">{inv.email.charAt(0).toUpperCase()}</div>
                                    <div className="user-info-text">
                                        <span className="user-email">{inv.email}</span>
                                        <span className="user-activity">Envoyée le {inv.invited_at ? new Date(inv.invited_at).toLocaleString('fr-FR') : "-"}</span>
                                    </div>
                                </td>
                                <td data-label="Rôle prévu">
                                    <span className={`role-badge-modern invitation-role ${inv.role.toLowerCase()}`}>
                                        {inv.role}
                                        <Shield size={12} className="role-inline-icon" />
                                    </span>
                                </td>
                                <td data-label="Domaines prévus">
                                    <span className="domain-summary">
                                        {inv.role === 'LECTEUR'
                                            ? "Tous les domaines"
                                            : (inv.company_domains || []).map(domain => domain.label).join(", ") || "Aucun"}
                                    </span>
                                </td>
                                <td data-label="Statut">
                                    <div className="status-flex">
                                        <span className="status-dot pending-pulse"></span>
                                        <span className="status-label">En attente</span>
                                    </div>
                                </td>
                                <td className="text-right" data-label="Actions">
                                    <div className="member-actions">
                                        <button
                                            className="delete-member-btn"
                                            onClick={() => setSelectedInvitation(inv)}
                                            title="Voir les détails"
                                        >
                                            <Eye size={18} />
                                        </button>
                                        <button
                                            className="delete-member-btn"
                                            onClick={() => handleDelete(`inv-${inv.id}`)}
                                            title="Révoquer"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <AnimatePresence>
                {selectedMember && (
                    <Motion.div className="member-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <Motion.div className="member-modal" initial={{ y: 20 }} animate={{ y: 0 }}>
                            <button className="member-modal-close" onClick={() => setSelectedMember(null)}><X size={16} /></button>
                            <h3>{selectedMember.full_name || selectedMember.email}</h3>
                            <p>{selectedMember.email}</p>
                            {profileLoading && <div className="profile-loading-line">Chargement du profil...</div>}
                            <div className="member-profile-grid">
                                <span>Rôle</span><strong>{selectedMember.role}</strong>
                                <span>Statut</span><strong>{selectedMember.status}</strong>
                                <span>Domaines</span><strong>{(selectedMember.company_domains || []).map(domain => domain.label).join(", ") || "-"}</strong>
                                <span>Arrivée</span><strong>{selectedMember.joined_at ? new Date(selectedMember.joined_at).toLocaleDateString('fr-FR') : "-"}</strong>
                                <span>Dernière activité</span><strong>{selectedMember.last_activity ? new Date(selectedMember.last_activity).toLocaleString('fr-FR') : "-"}</strong>
                                <span>Tâches</span>
                                <strong>
                                    {selectedMember.task_stats?.completed_tasks || 0}/{selectedMember.task_stats?.total_tasks || 0} terminées
                                </strong>
                            </div>
                            {selectedMember.role === 'ANALYSTE' && (
                                <div className="member-domain-editor">
                                    <span>Modifier les domaines</span>
                                    <div className="chips-grid">
                                        {companyDomains.map(domain => (
                                            <button
                                                key={domain.id}
                                                type="button"
                                                className={`chip-item ${(selectedMember.company_domains || []).some(item => item.id === domain.id) ? 'active' : ''}`}
                                                onClick={() => toggleProfileDomain(domain.id)}
                                            >
                                                {domain.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </Motion.div>
                    </Motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {selectedInvitation && (
                    <Motion.div className="member-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <Motion.div className="member-modal" initial={{ y: 20 }} animate={{ y: 0 }}>
                            <button className="member-modal-close" onClick={() => setSelectedInvitation(null)}><X size={16} /></button>
                            <h3>Invitation en attente</h3>
                            <p>{selectedInvitation.email}</p>
                            <div className="member-profile-grid">
                                <span>Email</span><strong>{selectedInvitation.email}</strong>
                                <span>Rôle prévu</span><strong>{selectedInvitation.role}</strong>
                                <span>Statut</span><strong>En attente</strong>
                                <span>Envoyée le</span><strong>{selectedInvitation.invited_at ? new Date(selectedInvitation.invited_at).toLocaleString('fr-FR') : '-'}</strong>
                                <span>Domaines</span>
                                <strong>
                                    {selectedInvitation.role === 'LECTEUR'
                                        ? 'Tous les domaines'
                                        : (selectedInvitation.company_domains || []).map(domain => domain.label).join(', ') || 'Aucun'}
                                </strong>
                            </div>
                        </Motion.div>
                    </Motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {domainRequest && (
                    <Motion.div className="member-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <Motion.div className="member-modal domain-request-review" initial={{ y: 20 }} animate={{ y: 0 }}>
                            <button className="member-modal-close" onClick={closeDomainRequest}><X size={16} /></button>
                            <h3>Demande de domaines</h3>
                            <p>{domainRequest.analyst.full_name || domainRequest.analyst.email}</p>
                            <div className="domain-request-section">
                                <span>Domaines demandés</span>
                                <strong>{domainRequest.requestedDomains.map(domain => domain.label).join(', ') || '-'}</strong>
                            </div>
                            <div className="domain-request-section">
                                <span>Domaines actuels</span>
                                <strong>{(domainRequest.analyst.company_domains || []).map(domain => domain.label).join(', ') || 'Aucun'}</strong>
                            </div>
                            <div className="chips-grid review-grid">
                                {companyDomains.map(domain => (
                                    <button
                                        key={domain.id}
                                        type="button"
                                        className={`chip-item ${domainRequestSelection.includes(domain.id) ? 'active' : ''}`}
                                        onClick={() => toggleDomainRequestSelection(domain.id)}
                                    >
                                        {domain.label}
                                    </button>
                                ))}
                            </div>
                            <div className="domain-request-actions">
                                <button className="btn-confirm-no" onClick={() => handleDomainRequestDecision('reject')}>Ignorer</button>
                                <button className="btn-confirm-yes assign" onClick={() => handleDomainRequestDecision('assign')} disabled={domainRequestSelection.length === 0}>Assigner</button>
                            </div>
                        </Motion.div>
                    </Motion.div>
                )}
            </AnimatePresence>
        </Motion.div>
    );
};

export default ManagerTeam;
