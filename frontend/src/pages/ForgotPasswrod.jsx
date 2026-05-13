import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './ForgotPassword.css';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      await axiosInstance.post('core/password-reset/', { email });
      setMessage("Si cette adresse existe, un lien de réinitialisation vient d'être envoyé.");
    } catch (error) {
      console.error("Erreur détaillée:", error.response);
      setError("La demande n'a pas pu être envoyée. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-page">
      <Link to="/login" className="forgot-back-link">
        <ArrowLeft size={18} /> Retour à la connexion
      </Link>

      <section className="forgot-card">
        <div className="forgot-logo">R</div>
        <div className="forgot-header">
          <h1>Mot de passe oublié</h1>
          <p>Entrez votre adresse e-mail pour recevoir un lien de réinitialisation.</p>
        </div>

        {message && <div className="forgot-alert success">{message}</div>}
        {error && <div className="forgot-alert error">{error}</div>}

        <form onSubmit={handleSubmit} className="forgot-form">
          <label htmlFor="reset-email">Adresse e-mail</label>
          <div className="forgot-input-wrap">
            <Mail size={18} />
            <input
              id="reset-email"
              type="email"
              placeholder="nom@entreprise.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="forgot-submit" disabled={loading}>
            {loading ? <span className="forgot-spinner" /> : <><Send size={18} /> Envoyer le lien</>}
          </button>
        </form>
      </section>
    </div>
  );
};

export default ForgotPassword;
