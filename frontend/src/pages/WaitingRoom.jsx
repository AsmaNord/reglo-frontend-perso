import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { Clock, ArrowLeft, LogOut } from 'lucide-react';
import './WaitingPage.css';

// Importation du logo depuis les assets (le même que sur la page Login)
import regloLogo from '../assets/regloLogo.png';

function WaitingPage() {
    const navigate = useNavigate();

    const handleLogout = () => {
        localStorage.clear();
        navigate('/');
    };

    return (
        <div className="waiting-page-container">
            {/* Bouton pour retourner à la racine du site */}
            <button className="back-root-btn" onClick={handleLogout}>
                <ArrowLeft size={16} /> Retour à l'accueil
            </button>

            <Motion.div 
                className="waiting-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
            >
                {/* --- HEADER LOGO ET BRANDTEXT IDENTIQUE A LOGIN --- */}
                <div className="logo-container-web" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                    <img src={regloLogo} alt="REGLO Logo" className="brand-logo-img" style={{ height: '80px', width: 'auto', marginTop: '30px' }} />
                    <span className="brand-logo-text" style={{ fontSize: '28px', fontWeight: '900', marginRight: '40px', marginLeft: '-15px', color: '#04341f', letterSpacing: '-0.5px' }}>REGLO</span>
                </div>
                {/* -------------------------------------------------- */}

                <div className="waiting-status-icon">
                    <div className="waiting-icon-wrapper">
                        <Clock size={32} className="icon-clock" />
                        
                    </div>
                </div>

                <h2>Demande en cours d'approbation</h2>
                
                <p className="waiting-description">
                    Votre inscription a bien été enregistrée sur la plateforme. 
                    Un administrateur de <strong className="brand-text">REGLO</strong> vérifie actuellement vos informations professionnelles.
                </p>

                <div className="waiting-notice">
                    <p>Dès validation de votre compte, vous recevrez un e-mail et vous pourrez vous connecter.</p>
                </div>

                <div className="waiting-actions">
                    <Link to="/login" className="btn-reglo-primary">
                        Aller à la page de connexion
                    </Link>
                    
                </div>
            </Motion.div>
        </div>
    );
}

export default WaitingPage;