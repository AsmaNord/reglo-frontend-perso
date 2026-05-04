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

    const fetchSettings = async () => {
        try {
            const response = await axiosInstance.get('manager/settings/');
            hydrateForm(response.data);
        } catch (err) {
            setError('Chargement des paramètres impossible.');
        }
    };

    useEffect(() => { fetchSettings(); }, []);

    const toggleSelection = (key, id) => {
        setForm(prev => {
            const currentIds = prev[key] || [];
            const newIds = currentIds.includes(id)
                ? currentIds.filter(itemId => itemId !== id)
                : [...currentIds, id];
            return { ...prev, [key]: newIds };
        });
    };

    const handleSave = async (e) => {
        if (e) e.preventDefault();
        setIsSaving(true);
        try {
            setMessage('');
            setError('');
            const response = await axiosInstance.patch('manager/settings/', { ...form, confirm: true });
            hydrateForm(response.data);
            setMessage('Modifications enregistrées !');
            setTimeout(() => setMessage(''), 3000);
        } catch (err) {
            setError('Erreur lors de la mise à jour.');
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
        </div>
    );
};

export default ManagerSettings;