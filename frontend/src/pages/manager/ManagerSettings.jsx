import React, { useEffect, useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import axiosInstance from '../../api/axiosConfig';
import './ManagerSettings.css';

const ManagerSettings = () => {
    const [settings, setSettings] = useState(null);
    const [initialForm, setInitialForm] = useState({}); // Pour comparer les changements
    const [form, setForm] = useState({});
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [impact, setImpact] = useState(null);
    const [impactUpdates, setImpactUpdates] = useState({});
    const [showSavePrompt, setShowSavePrompt] = useState(false);

    const hydrateForm = (data) => {
        setSettings(data);
        const initialData = {
            company_name: data.company?.name || '',
            sector_ids: (data.company?.sectors || []).map(item => item.id),
            company_domain_ids: (data.company?.company_domains || []).map(item => item.id),
        };
        setForm(initialData);
        setInitialForm(JSON.stringify(initialData)); // On stocke une empreinte pour comparer
    };

    // Vérifier si le formulaire a été modifié
    const isDirty = initialForm !== JSON.stringify(form);
    const selectedCompanyDomainOptions = (settings?.options?.company_domains || [])
        .filter(domain => (form.company_domain_ids || []).includes(domain.id));

    const fetchSettings = async () => {
        try {
            const response = await axiosInstance.get('manager/settings/');
            hydrateForm(response.data);
        } catch {
            setError('Chargement des paramètres impossible.');
        }
    };

    useEffect(() => { fetchSettings(); }, []);

    useEffect(() => {
        let lastScrollY = window.scrollY;
        const handleScroll = () => {
            const currentScrollY = window.scrollY;
            setShowSavePrompt(currentScrollY < lastScrollY);
            lastScrollY = currentScrollY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const toggleSelection = (key, id) => {
        setForm(prev => {
            const currentIds = prev[key] || [];
            const isSelected = currentIds.includes(id);
            const newIds = isSelected
                ? currentIds.filter(itemId => itemId !== id)
                : [...currentIds, id];
            if (key === 'sector_ids') {
                const sector = (settings.options?.sectors || []).find(item => item.id === id);
                const defaultDomainIds = (sector?.default_company_domains || []).map(domain => domain.id);
                if (!isSelected) {
                    return {
                        ...prev,
                        sector_ids: newIds,
                        company_domain_ids: Array.from(new Set([...(prev.company_domain_ids || []), ...defaultDomainIds])),
                    };
                }

                const remainingDefaultIds = new Set(
                    (settings.options?.sectors || [])
                        .filter(item => newIds.includes(item.id))
                        .flatMap(item => (item.default_company_domains || []).map(domain => domain.id))
                );
                return {
                    ...prev,
                    sector_ids: newIds,
                    company_domain_ids: (prev.company_domain_ids || []).filter(domainId =>
                        !defaultDomainIds.includes(domainId) || remainingDefaultIds.has(domainId)
                    ),
                };
            }
            return { ...prev, [key]: newIds };
        });
    };

    const savePayload = async (payload) => {
        const response = await axiosInstance.patch('manager/settings/', payload);
        hydrateForm(response.data);
        setMessage('Modifications enregistrées !');
        setTimeout(() => setMessage(''), 3000);
        setImpact(null);
        setImpactUpdates({});
    };

    const handleSave = async (e) => {
        if (e) e.preventDefault();
        if ((form.sector_ids || []).length === 0) {
            setError("Vous devez sélectionner au moins un secteur d'activité.");
            return;
        }
        setIsSaving(true);
        try {
            setMessage('');
            setError('');
            await savePayload({ ...form, confirm: true });
        } catch (err) {
            if (err.response?.status === 409 && err.response?.data?.code === 'ANALYST_DOMAIN_IMPACT') {
                const affected = err.response.data.affected_analysts || [];
                setImpact(affected);
                setImpactUpdates(Object.fromEntries(
                    affected.map(item => [item.id, item.suggested_domain_ids || []])
                ));
                setError('');
            } else {
                setError(err.response?.data?.sector_ids || err.response?.data?.detail || 'Erreur lors de la mise à jour.');
            }
        } finally {
            setIsSaving(false);
        }
    };

    const toggleImpactDomain = (userId, domainId) => {
        setImpactUpdates(prev => {
            const current = prev[userId] || [];
            return {
                ...prev,
                [userId]: current.includes(domainId)
                    ? current.filter(id => id !== domainId)
                    : [...current, domainId],
            };
        });
    };

    const resetChanges = () => {
        try {
            setForm(JSON.parse(initialForm));
            setError('');
        } catch {
            fetchSettings();
        }
    };

    const confirmImpactUpdates = async (modifierPlusTard = false) => {
        setIsSaving(true);
        try {
            await savePayload({
                ...form,
                confirm: true,
                analyst_domain_decision: modifierPlusTard
                    ? { modifier_plus_tard: true }
                    : { updates: impactUpdates },
            });
        } catch (err) {
            setError(err.response?.data?.detail || 'Erreur lors de la mise à jour.');
        } finally {
            setIsSaving(false);
        }
    };

    if (!settings) return <div className="settings-loader">Chargement...</div>;

    return (
        <div className="settings-container">
            <div className="settings-sticky-header">
                <div className="header-content">
                    <div>
                        <h1>Paramètres du service</h1>
                        <p>Gérez la configuration de Reglo</p>
                    </div>
                    <button
                        className={`settings-save-btn settings-top-save ${isDirty ? 'dirty' : ''}`}
                        disabled={!isDirty || isSaving}
                        onClick={handleSave}
                        type="button"
                    >
                        {isSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                    </button>
                </div>
            </div>

            <AnimatePresence>
                {message && <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="settings-success">{message}</Motion.div>}
                {error && <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="settings-error">{error}</Motion.div>}
                {(form.sector_ids || []).length === 0 && (
                    <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="settings-warning">
                        Vous devez sélectionner au moins un secteur d'activité.
                    </Motion.div>
                )}
            </AnimatePresence>

            <form className="settings-form">
                <section className="settings-section">
                    <h2 className="section-title">Identité de l'entreprise</h2>
                    <div className="input-group">
                        <label>Nom de l'entreprise</label>
                        <input
                            type="text"
                            value={form.company_name}
                            readOnly
                            className="settings-readonly-input"
                        />
                    </div>
                </section>

                <section className="settings-section">
                    <h2 className="section-title">Secteurs d'activité</h2>
                    <div className="tags-container">
                        {(settings.options?.sectors || []).map(item => (
                            <button
                                type="button"
                                key={item.id}
                                className={`tag-button ${form.sector_ids?.includes(item.id) ? 'active' : ''}`}
                                onClick={() => toggleSelection('sector_ids', item.id)}
                            >
                                {item.name}
                            </button>
                        ))}
                    </div>
                </section>

                <section className="settings-section">
                    <h2 className="section-title">Domaines métier</h2>
                    <div className="tags-container">
                        {(settings.options?.company_domains || []).map(item => (
                            <button
                                type="button"
                                key={item.id}
                                className={`tag-button ${form.company_domain_ids?.includes(item.id) ? 'active' : ''}`}
                                onClick={() => toggleSelection('company_domain_ids', item.id)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </section>
            </form>

            <AnimatePresence>
                {isDirty && showSavePrompt && !impact && (
                    <Motion.div
                        className="settings-save-prompt"
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 18 }}
                    >
                        <span>Voulez-vous enregistrer les modifications ?</span>
                        <div>
                            <button type="button" className="settings-prompt-cancel" onClick={resetChanges} disabled={isSaving}>
                                Annuler
                            </button>
                            <button type="button" className="settings-save-btn dirty" onClick={handleSave} disabled={isSaving}>
                                {isSaving ? 'Enregistrement...' : 'Confirmer'}
                            </button>
                        </div>
                    </Motion.div>
                )}
            </AnimatePresence>

            {impact && (
                <div className="settings-modal-backdrop">
                    <div className="settings-impact-modal">
                        <button
                            type="button"
                            className="settings-impact-close"
                            onClick={() => {
                                setImpact(null);
                                setImpactUpdates({});
                            }}
                            aria-label="Annuler les changements de domaines"
                        >
                            ×
                        </button>
                        <h3>Domaines des analystes à mettre à jour</h3>
                        <div className="impact-list">
                            {impact.map(analyst => (
                                <div key={analyst.id} className="impact-item">
                                    <div className="impact-user-head">
                                        <strong>{analyst.full_name || analyst.email}</strong>
                                        <span>{analyst.email}</span>
                                    </div>
                                    <div className="impact-detail-grid">
                                        <div>
                                            <span>Domaines retirés</span>
                                            <strong>{(analyst.removed_domains || []).map(domain => domain.label).join(', ') || 'Aucun'}</strong>
                                        </div>
                                        <div>
                                            <span>Domaines disponibles</span>
                                            <strong>{selectedCompanyDomainOptions.map(domain => domain.label).join(', ') || 'Aucun domaine sélectionné'}</strong>
                                        </div>
                                    </div>
                                    <div className="tags-container compact">
                                        {selectedCompanyDomainOptions.map(domain => (
                                            <button
                                                type="button"
                                                key={domain.id}
                                                className={`tag-button ${impactUpdates[analyst.id]?.includes(domain.id) ? 'active' : ''}`}
                                                onClick={() => toggleImpactDomain(analyst.id, domain.id)}
                                            >
                                                {domain.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="impact-actions">
                            <button type="button" className="btn-secondary-settings" onClick={() => confirmImpactUpdates(true)} disabled={isSaving}>
                                Modifier plus tard
                            </button>
                            <button type="button" className="settings-save-btn dirty" onClick={() => confirmImpactUpdates(false)} disabled={isSaving}>
                                Appliquer les affectations
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManagerSettings;
