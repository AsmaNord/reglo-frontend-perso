import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import axiosInstance from '../../api/axiosConfig';
import './ManagerSettings.css';

const ManagerSettings = () => {
    const [settings, setSettings] = useState(null);
    const [form, setForm] = useState({});
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const hydrateForm = (data) => {
        setSettings(data);
        setForm({
            company_name: data.company?.name || '',
            manager_first_name: data.manager?.first_name || '',
            manager_last_name: data.manager?.last_name || '',
            manager_email: data.manager?.email || '',
            sector_ids: (data.company?.sectors || []).map(item => item.id),
            company_domain_ids: (data.company?.company_domains || []).map(item => item.id),
            current_password: '',
        });
    };

    const fetchSettings = async () => {
        try {
            setError('');
            const response = await axiosInstance.get('manager/settings/');
            hydrateForm(response.data);
        } catch (err) {
            setError(err.response?.data?.detail || 'Chargement des paramètres impossible.');
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const updateMulti = (key, selectedOptions) => {
        setForm(prev => ({
            ...prev,
            [key]: Array.from(selectedOptions).map(option => Number(option.value)),
        }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!window.confirm('Confirmer la mise à jour des paramètres du service ?')) return;
        try {
            setMessage('');
            setError('');
            const response = await axiosInstance.patch('manager/settings/', {
                ...form,
                confirm: true,
            });
            hydrateForm(response.data);
            setMessage('Paramètres mis à jour.');
        } catch (err) {
            const data = err.response?.data || {};
            setError(data.detail || data.current_password || data.manager_email || 'Mise à jour impossible.');
        }
    };

    if (!settings) {
        return (
            <div className="settings-container">
                <p>Chargement des paramètres...</p>
                {error && <p className="settings-error">{error}</p>}
            </div>
        );
    }

    return (
        <motion.div className="settings-container" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="settings-header">
                <h1>Paramètres du service</h1>
                <p>Gérez les informations de l'entreprise et les domaines utilisés par la veille.</p>
            </div>

            {message && <p className="settings-success">{message}</p>}
            {error && <p className="settings-error">{error}</p>}

            <form className="settings-card" onSubmit={handleSave}>
                <div className="settings-grid">
                    <label>
                        Nom de l'entreprise
                        <input
                            value={form.company_name}
                            onChange={(e) => setForm(prev => ({ ...prev, company_name: e.target.value }))}
                        />
                    </label>

                    <label>
                        Immatriculation
                        <input value={settings.company.registration_number || ''} disabled />
                    </label>

                    <label>
                        Prénom manager
                        <input
                            value={form.manager_first_name}
                            onChange={(e) => setForm(prev => ({ ...prev, manager_first_name: e.target.value }))}
                        />
                    </label>

                    <label>
                        Nom manager
                        <input
                            value={form.manager_last_name}
                            onChange={(e) => setForm(prev => ({ ...prev, manager_last_name: e.target.value }))}
                        />
                    </label>

                    <label>
                        Email manager
                        <input
                            type="email"
                            value={form.manager_email}
                            onChange={(e) => setForm(prev => ({ ...prev, manager_email: e.target.value }))}
                        />
                    </label>

                    <label>
                        Mot de passe actuel pour changer l'email
                        <input
                            type="password"
                            value={form.current_password}
                            onChange={(e) => setForm(prev => ({ ...prev, current_password: e.target.value }))}
                        />
                    </label>

                    <label>
                        Secteurs
                        <select
                            multiple
                            value={(form.sector_ids || []).map(String)}
                            onChange={(e) => updateMulti('sector_ids', e.target.selectedOptions)}
                        >
                            {(settings.options?.sectors || []).map(item => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Domaines métier
                        <select
                            multiple
                            value={(form.company_domain_ids || []).map(String)}
                            onChange={(e) => updateMulti('company_domain_ids', e.target.selectedOptions)}
                        >
                            {(settings.options?.company_domains || []).map(item => (
                                <option key={item.id} value={item.id}>{item.label}</option>
                            ))}
                        </select>
                    </label>
                </div>

                <p className="settings-note">
                    Les secteurs et domaines métier pilotent les textes affichés dans la veille réglementaire.
                </p>
                <button className="settings-save" type="submit">Enregistrer</button>
            </form>
        </motion.div>
    );
};

export default ManagerSettings;
