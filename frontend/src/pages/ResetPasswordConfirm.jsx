import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './ForgotPassword.css';

const ResetPasswordConfirm = () => {
    const { uidb64, token } = useParams();
    const navigate = useNavigate();
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [successWithoutSession, setSuccessWithoutSession] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage('');
        setError('');

        if (newPassword !== confirmPassword) {
            setError('Les mots de passe ne correspondent pas.');
            return;
        }

        setLoading(true);
        try {
            const response = await axiosInstance.post('core/password-reset-confirm/', {
                uidb64,
                token,
                new_password: newPassword,
            });
            if (response.data?.access) {
                storeAuth(response.data);
                navigate(response.data.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard');
                return;
            }
            setSuccessWithoutSession(true);
            setMessage('Mot de passe réinitialisé avec succès.');
        } catch (err) {
            setError(err.response?.data?.detail || 'Le lien est invalide ou a expiré.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="forgot-page">
            <Link to="/login" className="forgot-back-link">
                <ArrowLeft size={18} /> Retour
            </Link>

            <section className="forgot-card">
                <div className="forgot-logo">R</div>
                <div className="forgot-header">
                    <h1>Réinitialiser le mot de passe</h1>
                    <p>Choisissez un nouveau mot de passe pour retrouver votre espace REGLO.</p>
                </div>

                {message && <div className="forgot-alert success">{message}</div>}
                {error && <div className="forgot-alert error">{error}</div>}

                {successWithoutSession ? (
                    <Link to="/login" className="forgot-submit">Se connecter</Link>
                ) : (
                    <form className="forgot-form" onSubmit={handleSubmit}>
                        <label htmlFor="new-password">Nouveau mot de passe</label>
                        <div className="forgot-input-wrap">
                            <Lock size={18} />
                            <input
                                id="new-password"
                                type="password"
                                value={newPassword}
                                onChange={(event) => setNewPassword(event.target.value)}
                                minLength={8}
                                required
                            />
                        </div>

                        <label htmlFor="confirm-password">Confirmer le mot de passe</label>
                        <div className="forgot-input-wrap">
                            <Lock size={18} />
                            <input
                                id="confirm-password"
                                type="password"
                                value={confirmPassword}
                                onChange={(event) => setConfirmPassword(event.target.value)}
                                minLength={8}
                                required
                            />
                        </div>

                        <button className="forgot-submit" type="submit" disabled={loading}>
                            {loading ? <span className="forgot-spinner" /> : 'Valider'}
                        </button>
                    </form>
                )}
            </section>
        </div>
    );
};

const storeAuth = (data) => {
    localStorage.setItem('token', data.access);
    localStorage.setItem('refresh_token', data.refresh);
    localStorage.setItem('user_role', data.role);
    localStorage.setItem('user', JSON.stringify({
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
    }));
};

export default ResetPasswordConfirm;
