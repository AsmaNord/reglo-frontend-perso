import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axiosInstance from '../api/axiosConfig';
import './Login.css';

const AcceptInvitation = () => {
    const { token } = useParams();
    const [fullName, setFullName] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setLoading(true);
        setMessage('');
        setError('');
        try {
            await axiosInstance.post(`core/team/invitations/accept/${token}/`, {
                full_name: fullName,
                password,
            });
            setMessage('Invitation acceptée. Vous pouvez vous connecter.');
            setFullName('');
            setPassword('');
        } catch (err) {
            const data = err.response?.data || {};
            setError(data.detail || data.non_field_errors?.[0] || 'Invitation invalide ou expirée.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <form className="login-card" onSubmit={handleSubmit}>
                <div className="login-header">
                    <h2>Accepter l'invitation</h2>
                    <p>Créez votre accès collaborateur REGLO.</p>
                </div>
                {message && <p className="success-message">{message}</p>}
                {error && <p className="error-message">{error}</p>}
                <div className="input-field">
                    <label>Nom complet</label>
                    <input
                        type="text"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        required
                    />
                </div>
                <div className="input-field">
                    <label>Mot de passe</label>
                    <input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        minLength={8}
                        required
                    />
                </div>
                <button className="submit-btn" type="submit" disabled={loading}>
                    {loading ? 'Activation...' : "Créer mon accès"}
                </button>
                {message && <p className="login-footer"><Link to="/login">Se connecter</Link></p>}
            </form>
        </div>
    );
};

export default AcceptInvitation;
