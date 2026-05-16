import React, { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import logoImg from '../assets/regloLogo.png'; 
import './AcceptInvitation.css';

const AcceptInvitation = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    
    // États du formulaire
    const [lastName, setLastName] = useState('');
    const [firstName, setFirstName] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    
    // Un seul état "œil" pour le premier champ uniquement
    const [showPassword, setShowPassword] = useState(false);
    
    // Gestion des requêtes et erreurs
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');

        // Validation locale des mots de passe
        if (password !== confirmPassword) {
            setError('Les mots de passe ne correspondent pas.');
            return;
        }

        setLoading(true);
        try {
            const response = await axiosInstance.post(`core/team/invitations/accept/${token}/`, {
                first_name: firstName,
                last_name: lastName,
                password,
            });
            storeAuth(response.data);
            navigate(response.data.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard');
        } catch (err) {
            const data = err.response?.data || {};
            setError(data.detail || data.non_field_errors?.[0] || 'Invitation invalide ou expirée.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-container">
            {/* CÔTÉ GAUCHE : FORMULAIRE */}
            <div className="login-form-side">
                <Link to="/login" className="back-link">
                    <ArrowLeft size={16} />
                    <span>Retour à la connexion</span>
                </Link>

                <div className="login-card">
                    <div className="login-header">
                        <img src={logoImg} alt="REGLO Logo" className="brand-logo-img" />
                        <h2>Accepter l'invitation</h2>
                        <p>Créez votre accès collaborateur REGLO.</p>
                    </div>

                    {/* Alerte d'erreur identique à la page Login */}
                    {error && <div className="error-message">{error}</div>}

                    <form className="login-form" onSubmit={handleSubmit}>
                        {/* NOM & PRÉNOM CÔTE À CÔTE */}
                        <div className="input-row">
                            <div className="input-field">
                                <label>Nom <span className="required-asterisk">*</span></label>
                                <div className="input-wrapper">
                                    <User className="input-icon" size={18} />
                                    <input
                                        type="text"
                                        placeholder="Belkacem"
                                        value={lastName}
                                        onChange={(e) => setLastName(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="input-field">
                                <label>Prénom <span className="required-asterisk">*</span></label>
                                <div className="input-wrapper">
                                    <User className="input-icon" size={18} />
                                    <input
                                        type="text"
                                        placeholder="Mouloud"
                                        value={firstName}
                                        onChange={(e) => setFirstName(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        {/* CHAMP MOT DE PASSE (AVEC ŒIL) */}
                        <div className="input-field">
                            <label>Mot de passe <span className="required-asterisk">*</span></label>
                            <div className="input-wrapper">
                                <Lock className="input-icon" size={18} />
                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder="8+ caractères"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    minLength={8}
                                    required
                                />
                                <button
                                    type="button"
                                    className="toggle-password"
                                    onClick={() => setShowPassword(!showPassword)}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        {/* CHAMP CONFIRMATION MOT DE PASSE (SANS ŒIL) */}
                        <div className="input-field">
                            <label>Confirmer le mot de passe <span className="required-asterisk">*</span></label>
                            <div className="input-wrapper">
                                <Lock className="input-icon" size={18} />
                                <input
                                    type="password"
                                    placeholder="Répétez le mot de passe"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    minLength={8}
                                    required
                                />
                            </div>
                        </div>

                        {/* BOUTON D'ACTIVATION */}
                        <button className="submit-btn" type="submit" disabled={loading}>
                            {loading ? (
                                <div className="spinner"></div>
                            ) : (
                                "Activer mon espace"
                            )}
                        </button>
                    </form>
                </div>
            </div>

            {/* CÔTÉ DROIT : PANNEAU VISUEL */}
            <div className="login-visual-side">
                <div className="visual-overlay"></div>
                <div className="visual-content">
                    <h1>Rejoignez REGLO aujourd'hui</h1>
                    <p>Prenez une longueur d'avance. Centralisez, analysez et maîtrisez l'évolution juridique et réglementaire en Algérie.</p>
                </div>
            </div>
        </div>
    );
};

const storeAuth = (data) => {
    if (!data?.access) return;
    localStorage.setItem('token', data.access);
    localStorage.setItem('refresh_token', data.refresh);
    localStorage.setItem('user_role', data.role);
    localStorage.setItem('user', JSON.stringify({
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
    }));
};

export default AcceptInvitation;