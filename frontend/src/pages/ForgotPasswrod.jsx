import React, { useState } from 'react';
import axios from 'axios'; // Ou ton instance API personnalisée

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // C'est ici qu'on appellera ton API Django plus tard
      await axios.post('http://localhost:8000/api/core/password-reset/', { email });
      setMessage("Si cet e-mail existe, un lien a été envoyé.");
    } catch (error) {
      console.error("Erreur détaillée:", error.response);
      setMessage("Une erreur est survenue. Veuillez réessayer.");
    }
  };

  return (
    <div className="forgot-password-container">
      <h2>Mot de passe oublié</h2>
      <form onSubmit={handleSubmit}>
        <input 
          type="email" 
          placeholder="Entrez votre e-mail" 
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required 
        />
        <button type="submit">Envoyer le lien</button>
      </form>
      {message && <p>{message}</p>}
    </div>
  );
};

export default ForgotPassword;