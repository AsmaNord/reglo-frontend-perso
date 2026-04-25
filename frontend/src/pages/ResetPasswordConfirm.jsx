import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const ResetPasswordConfirm = () => {
    const { uidb64, token } = useParams(); // On récupère les IDs du lien e-mail
    const navigate = useNavigate();
    
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (newPassword !== confirmPassword) {
            setMessage("Les mots de passe ne correspondent pas.");
            return;
        }

        try {
            // Cet endpoint sera créé dans Django à l'étape suivante
            await axios.post('http://localhost:8000/api/core/password-reset-confirm/', {
                uidb64,
                token,
                new_password: newPassword
            });
            alert("Mot de passe réinitialisé avec succès !");
            navigate('/login');
        } catch (error) {
            setMessage("Le lien est invalide ou a expiré.");
        }
    };

    return (
        <div className="reset-container">
            <h2>Réinitialiser le mot de passe</h2>
            <form onSubmit={handleSubmit}>
                <input 
                    type="password" 
                    placeholder="Nouveau mot de passe" 
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required 
                />
                <input 
                    type="password" 
                    placeholder="Confirmer le mot de passe" 
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required 
                />
                <button type="submit">Valider</button>
            </form>
            {message && <p style={{color: 'red'}}>{message}</p>}
        </div>
    );
};

export default ResetPasswordConfirm;