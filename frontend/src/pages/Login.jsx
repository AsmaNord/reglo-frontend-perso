import { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';

// Importation de l'image de fond et du logo depuis les assets
import abstractBg from '../assets/abstract-green-background.jpg';
import regloLogo from '../assets/regloLogo.png';
import './Login.css';

function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const navigate = useNavigate();
    
    const renderError = () => {
        if (!error) return null;
        if (error.includes('reglo.org@gmail.com')) {
            return (
                <>
                    Votre compte a été bloqué. Contactez votre manager ou l'administration REGLO :{' '}
                    <a href="https://mail.google.com/mail/?view=cm&fs=1&to=reglo.org@gmail.com" target="_blank" rel="noreferrer">
                        reglo.org@gmail.com
                    </a>
                </>
            );
        }
        return error;
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        console.log("Tentative de connexion avec :", email);
        setIsLoading(true);
        setError('');

        try {
            console.log("Appel API en cours...");
            const response = await axios.post('http://127.0.0.1:8000/api/core/login/', {
                email: email,
                password: password
            });
            console.log("Réponse complète de Django :", response.data);
            localStorage.setItem('token', response.data.access);
            localStorage.setItem('refresh_token', response.data.refresh);
            localStorage.setItem('user_role', response.data.role);

            localStorage.setItem('user', JSON.stringify({
                first_name: response.data.first_name,
                last_name: response.data.last_name,
                email: response.data.email
            }));

            const role = response.data.role;

            if (role === 'ADMIN') {
                navigate('/admin/dashboard');
            } else if (['MANAGER', 'ANALYSTE', 'LECTEUR'].includes(role)) {
                navigate('/dashboard');
            } else {
                navigate('/');
            }
        } catch (err) {
            setError(err.response?.data?.detail || "Identifiants incorrects ou compte non activé.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="login-container">
            {/* CÔTÉ GAUCHE : Visuel & Image */}
            <div className="login-visual-side" style={{ backgroundImage: `url(${abstractBg})` }}>
                <div className="visual-overlay"></div>
                <Motion.div 
                    className="visual-content"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                >
                    <h1>Le futur de la veille réglementaire</h1>
                    <p>Simplifiez votre conformité en Algérie. Automatisez votre monitoring légal et réduisez vos risques.</p>
                </Motion.div>
            </div>

            {/* CÔTÉ DROIT : Formulaire */}
            <div className="login-form-side">
                <Link to="/" className="back-link">
                    <ArrowLeft size={18} /> Retour
                </Link>

                <Motion.div
                    className="login-card"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                >
                    <div className="login-header">
                        {/* CONTENEUR DU LOGO AJUSTÉ POUR INTEGRER LE TEXTE COMME SUR MOBILE */}
                        <div className="logo-container-web" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                            <img src={regloLogo} alt="REGLO Logo" className="brand-logo-img" style={{ height: '80px', width: 'auto', marginTop: '30px' }} />
                            <span className="brand-logo-text" style={{ fontSize: '28px', fontWeight: '900', marginRight: '40px', marginLeft: '-15px', color: '#04341f', letterSpacing: '-0.5px' }}>REGLO</span>
                        </div>
                        <h2>Connexion</h2>
                        <p>Accédez à votre veille réglementaire Reglo</p>
                    </div>

                    <AnimatePresence>
                        {error && (
                            <Motion.div
                                className="error-message"
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                            >
                                {renderError()}
                            </Motion.div>
                        )}
                    </AnimatePresence>

                    <form className="login-form" onSubmit={handleLogin}>
                        <div className="input-field">
                            <label>Email professionnel</label>
                            <div className="input-wrapper">
                                <Mail className="input-icon" size={18} />
                                <input
                                    type="email"
                                    placeholder="exemple@entreprise.dz"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="input-field">
                            <label>Mot de passe</label>
                            <div className="input-wrapper">
                                <Lock className="input-icon" size={18} />
                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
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

                        <div className="form-options">
                            <Link to="/forgot-password">Mot de passe oublié ?</Link>
                        </div>

                        <Motion.button
                            className={`submit-btn ${isLoading ? 'loading' : ''}`}
                            type="submit"
                            whileHover={{ translateY: -2 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={isLoading}
                        >
                            {isLoading ? <div className="spinner"></div> : "Se connecter"}
                        </Motion.button>
                    </form>

                    <div className="login-footer">
                        Nouveau sur Reglo ? <Link to="/signup">Créer un compte</Link>
                    </div>
                </Motion.div>
            </div>
        </div>
    );
}

export default Login;