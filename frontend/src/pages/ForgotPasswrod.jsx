import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './ForgotPassword.css';

// Importation du logo depuis les assets
import regloLogo from '../assets/regloLogo.png';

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
    // Conteneur aligné au centre sans l'image de fond globale pour garder le formulaire épuré
    <div className="forgot-page" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: '#ffffff', padding: '20px' }}>
      
      <section className="forgot-card" style={{ width: '100%', maxWidth: '480px', position: 'relative' }}>
        
        <Link to="/login" className="forgot-back-link" style={{ position: 'absolute', top: '-40px', left: '0', display: 'flex', alignItems: 'center', gap: '5px', textDecoration: 'none' }}>
          <ArrowLeft size={18} /> Retour à la connexion
        </Link>

        <div className="forgot-header">
          {/* TON HEADER EXACT QUE TU AIMES ET AS VALIDÉ */}
          <div className="logo-container-web" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
              <img src={regloLogo} alt="REGLO Logo" className="brand-logo-img" style={{ height: '80px', width: 'auto', marginTop: '30px' }} />
              <span className="brand-logo-text" style={{ fontSize: '28px', fontWeight: '900', marginRight: '40px', marginLeft: '-15px', color: '#04341f', letterSpacing: '-0.5px' }}>REGLO</span>
          </div>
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