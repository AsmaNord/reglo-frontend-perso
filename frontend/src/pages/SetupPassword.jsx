import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const SetupPassword = () => {
    const [searchParams] = useSearchParams();
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const navigate = useNavigate();

    const email = searchParams.get("email");

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            alert("Les mots de passe ne correspondent pas.");
            return;
        }

        try {
            // L'URL doit être exactement celle-ci :
            await axios.post('http://127.0.0.1:8000/api/core/setup-password/', {
                email: email, // L'email récupéré depuis l'URL (?email=...)
                password: password
            });

            alert("Félicitations ! Votre compte est activé.");
            navigate('/login');
        } catch (err) {
            alert("Erreur : Ce lien est invalide ou le compte est déjà activé.");
            console.error(err);
        }
    };

    // Le return doit être à l'intérieur de la fonction SetupPassword
    return (
        <div style={{ padding: '50px', textAlign: 'center' }}>
            <h2>Bienvenue sur Reglo</h2>
            <p>Définissez votre mot de passe pour le compte : <strong>{email}</strong></p>
            <form onSubmit={handleSubmit} style={{ display: 'inline-block', textAlign: 'left', marginTop: '20px' }}>
                <div style={{ marginBottom: '10px' }}>
                    <label>Nouveau mot de passe :</label><br />
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required style={inputStyle} />
                </div>
                <div style={{ marginBottom: '20px' }}>
                    <label>Confirmez le mot de passe :</label><br />
                    <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required style={inputStyle} />
                </div>
                <button type="submit" style={btnStyle}>Activer mon compte</button>
            </form>
        </div>
    );
};

// Styles définis en dehors du composant
const inputStyle = { padding: '10px', width: '300px', borderRadius: '4px', border: '1px solid #ccc' };
const btnStyle = { padding: '10px 20px', backgroundColor: '#2ecc71', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' };

export default SetupPassword;