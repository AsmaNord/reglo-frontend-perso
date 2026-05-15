import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../api/axiosConfig';
import './Login.css';

const AcceptInvitation = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const [lastName, setLastName] = useState('');
    const [firstName, setFirstName] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError('');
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
        <div className="login-page">
            <form className="login-card" onSubmit={handleSubmit}>
                <div className="login-header">
                    <h2>Accepter l'invitation</h2>
                    <p>Créez votre accès collaborateur REGLO.</p>
                </div>
                {error && <p className="error-message">{error}</p>}
                <div className="input-field">
                    <label>Nom</label>
                    <input
                        type="text"
                        value={lastName}
                        onChange={(event) => setLastName(event.target.value)}
                        required
                    />
                </div>
                <div className="input-field">
                    <label>Prénom</label>
                    <input
                        type="text"
                        value={firstName}
                        onChange={(event) => setFirstName(event.target.value)}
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
            </form>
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
