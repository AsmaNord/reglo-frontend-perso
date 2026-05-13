import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
            {/* Header Sticky pour l'action rapide */}
            <div className="settings-sticky-header">
                <div className="header-content">
                    <div>
                        <h1>Paramètres du service</h1>
                        <p>Gérez la configuration de Reglo</p>
                    </div>
                    <button 
                        className={`settings-save-btn ${isDirty ? 'dirty' : ''}`} 
                        disabled={!isDirty || isSaving}
                        onClick={handleSave}
                    >
                        {isSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                    </button>
                </div>
            </div>

            <AnimatePresence>
                {message && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="settings-success">{message}</motion.div>}
                {error && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="settings-error">{error}</motion.div>}
                {(form.sector_ids || []).length === 0 && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="settings-warning">
                        Vous devez sélectionner au moins un secteur d'activité.
                    </motion.div>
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
                            onChange={(e) => setForm(prev => ({ ...prev, company_name: e.target.value }))}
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
                    <p className="section-desc">Tous les domaines de l'entreprise sont disponibles. Les secteurs sélectionnés ajoutent automatiquement leurs domaines recommandés.</p>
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

            {impact && (
                <div className="settings-modal-backdrop">
                    <div className="settings-impact-modal">
                        <h3>Domaines des analystes à mettre à jour</h3>
                        <p>Certains analystes ont des domaines qui seront retirés ou modifiés. Vous pouvez les ajuster maintenant ou le faire plus tard depuis Mon Équipe.</p>
                        <div className="impact-list">
                            {impact.map(analyst => (
                                <div key={analyst.id} className="impact-item">
                                    <div>
                                        <strong>{analyst.full_name || analyst.email}</strong>
                                        <span>{analyst.email}</span>
                            </div>
                            <p>Domaines retirés : {(analyst.removed_domains || []).map(domain => domain.label).join(', ') || 'Aucun'}</p>
                            <p>Domaines disponibles après modification : {selectedCompanyDomainOptions.map(domain => domain.label).join(', ') || 'Aucun domaine sélectionné'}</p>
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
