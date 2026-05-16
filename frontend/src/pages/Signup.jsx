import { useState, useEffect } from "react";
import axios from 'axios';
import Select from 'react-select';
import { motion as Motion, AnimatePresence } from "framer-motion";
import { useNavigate, Link } from "react-router-dom";
import { User, Mail, Lock, Eye, EyeOff, Building2, FileText, ArrowRight, ArrowLeft, AlertCircle } from "lucide-react";

// Importation des assets
import abstractBg from '../assets/abstract-green-background.jpg';
import regloLogo from '../assets/regloLogo.png';
import "./Signup.css";

function Signup() {
    const [step, setStep] = useState(1);
    const [sectors, setSectors] = useState([]);
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        firstName: "", lastName: "", email: "", password: "", confirmPassword: "",
        companyName: "", registrationNumber: "", sectors: []
    });

    // Validation d'étape
    const isStep1Valid = formData.firstName &&
        formData.lastName &&
        formData.email.includes('@') &&
        formData.password.length >= 8 &&
        formData.password === formData.confirmPassword;

    const isStep2Valid = formData.companyName &&
        formData.registrationNumber &&
        formData.sectors.length > 0;

    // Récupération des secteurs depuis l'API Django
    useEffect(() => {
        const fetchSectors = async () => {
            try {
                const response = await axios.get('http://127.0.0.1:8000/api/core/sectors/');
                setSectors(response.data.map(s => ({ value: s.id, label: s.name })));
            } catch (error) { 
                console.error("Erreur lors de la récupération des secteurs :", error); 
            }
        };
        fetchSectors();
    }, []);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSignup = async (e) => {
        e.preventDefault();
        if (!isStep2Valid) return;
        setIsLoading(true);
        try {
            await axios.post('http://127.0.0.1:8000/api/core/signup/', {
                first_name: formData.firstName,
                last_name: formData.lastName,
                email: formData.email,
                password: formData.password,
                company_name: formData.companyName,
                registration_number: formData.registrationNumber,
                sector_ids: formData.sectors
            });
            navigate('/waiting');
        } catch (error) {
            console.error(error);
            alert("Erreur lors de l'inscription.");
        } finally { setIsLoading(false); }
    };

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            borderRadius: '8px',
            padding: '2px 4px',
            backgroundColor: '#f8fafc',
            border: state.isFocused ? '1px solid #002316' : '1px solid #e2e8f0',
            boxShadow: state.isFocused ? '0 0 0 3px rgba(0, 35, 22, 0.08)' : 'none',
            '&:hover': {
                border: '1px solid #002316'
            }
        }),
        multiValue: (base) => ({
            ...base,
            backgroundColor: '#d4f5e2',
            borderRadius: '6px',
            padding: '1px 6px',
        }),
        multiValueLabel: (base) => ({
            ...base,
            color: '#002316',
            fontWeight: '600',
            fontSize: '13px',
        }),
        multiValueRemove: (base) => ({
            ...base,
            color: '#2da464',
            cursor: 'pointer',
            '&:hover': {
                backgroundColor: '#2da464',
                color: 'white',
                borderRadius: '0 6px 6px 0',
            },
        }),
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected
                ? '#002316'
                : state.isFocused
                    ? '#f0fdf4'
                    : 'white',
            color: state.isSelected ? 'white' : '#001a0d',
            cursor: 'pointer',
            '&:active': {
                backgroundColor: '#002316',
            },
        }),
        menu: (base) => ({
            ...base,
            borderRadius: '8px',
            overflow: 'hidden',
            boxShadow: '0 10px 25px rgba(0,0,0,0.05)',
        })
    };

    return (
        <div className="signup-container">
            {/* CÔTÉ DROIT : Visuel (Inversé grâce au row-reverse en CSS) */}
            <div className="signup-visual-side" style={{ backgroundImage: `url(${abstractBg})` }}>
                <div className="visual-overlay"></div>
                <Motion.div 
                    className="visual-content"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.6, delay: 0.1 }}
                >
                    <h1>Rejoignez REGLO aujourd'hui</h1>
                    <p>Prenez une longueur d'avance. Centralisez, analysez et maîtrisez l'évolution juridique et réglementaire en Algérie.</p>
                </Motion.div>
            </div>

            {/* CÔTÉ GAUCHE : Formulaire */}
            <div className="signup-form-side">
                {step === 1 && (
                    <Link to="/login" className="back-to-login-link">
                        <ArrowLeft size={18} /> Retour à la connexion
                    </Link>
                )}

                <div className="signup-card">
                    <div className="signup-header">
                        {/* TON HEADER EXACT QUE TU AIMES ET AS VALIDÉ */}
                        <div className="logo-container-web" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                            <img src={regloLogo} alt="REGLO Logo" className="brand-logo-img" style={{ height: '80px', width: 'auto', marginTop: '30px' }} />
                            <span className="brand-logo-text" style={{ fontSize: '28px', fontWeight: '900', marginRight: '40px', marginLeft: '-15px', color: '#04341f', letterSpacing: '-0.5px' }}>REGLO</span>
                        </div>
                        <h2>Inscription Manager</h2>
                        <p>Complétez les deux étapes pour créer votre espace.</p>
                    </div>

                    {/* STRUCTURE DU STEPPER DE PROGRESSION */}
                    <div className="step-tracker">
                        <div className={`step-item ${step === 1 ? 'active' : 'completed'}`}>
                            <div className="step-number">{step > 1 ? "✓" : "1"}</div>
                            <span className="step-label">Profil</span>
                        </div>
                        <div className={`step-line ${step > 1 ? 'filled' : ''}`}></div>
                        <div className={`step-item ${step === 2 ? 'active' : ''}`}>
                            <div className="step-number">2</div>
                            <span className="step-label">Entreprise</span>
                        </div>
                    </div>

                    <form onSubmit={handleSignup} className="signup-form">
                        <AnimatePresence mode="wait">
                            {step === 1 ? (
                                <Motion.div 
                                    key="s1" 
                                    initial={{ opacity: 0, x: -10 }} 
                                    animate={{ opacity: 1, x: 0 }} 
                                    exit={{ opacity: 0, x: 10 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <div className="input-row">
                                        <div className="input-field">
                                            <label>Nom <span className="req">*</span></label>
                                            <div className="input-wrapper">
                                                <User className="input-icon" size={18} />
                                                <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="Belkacem" required />
                                            </div>
                                        </div>

                                        <div className="input-field">
                                            <label>Prénom <span className="req">*</span></label>
                                            <div className="input-wrapper">
                                                <User className="input-icon" size={18} />
                                                <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="Mouloud" required />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="input-field">
                                        <label>Email professionnel <span className="req">*</span></label>
                                        <div className="input-wrapper">
                                            <Mail className="input-icon" size={18} />
                                            <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="m.bel@entreprise.dz" required />
                                        </div>
                                    </div>

                                    <div className="input-field">
                                        <label>Mot de passe <span className="req">*</span></label>
                                        <div className="input-wrapper">
                                            <Lock className="input-icon" size={18} />
                                            <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} placeholder="8+ caractères" required />
                                            <button type="button" className="toggle-password" onClick={() => setShowPassword(!showPassword)}>
                                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="input-field">
                                        <label>Confirmer le mot de passe <span className="req">*</span></label>
                                        <div className="input-wrapper">
                                            <Lock className="input-icon" size={18} />
                                            <input type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} required />
                                        </div>
                                        {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                                            <p className="error-text">
                                                <AlertCircle size={12} /> Les mots de passe ne correspondent pas
                                            </p>
                                        )}
                                    </div>

                                    <Motion.button 
                                        type="button" 
                                        className="submit-btn" 
                                        disabled={!isStep1Valid} 
                                        onClick={() => setStep(2)}
                                        whileHover={isStep1Valid ? { translateY: -2 } : {}}
                                        whileTap={isStep1Valid ? { scale: 0.98 } : {}}
                                    >
                                        Suivant <ArrowRight size={18} style={{ marginLeft: '8px' }} />
                                    </Motion.button>
                                </Motion.div>
                            ) : (
                                <Motion.div 
                                    key="s2" 
                                    initial={{ opacity: 0, x: 10 }} 
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -10 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <div className="input-field">
                                        <label>Société <span className="req">*</span></label>
                                        <div className="input-wrapper">
                                            <Building2 className="input-icon" size={18} />
                                            <input type="text" name="companyName" value={formData.companyName} onChange={handleChange} placeholder="Nom officiel" required />
                                        </div>
                                    </div>

                                    <div className="input-field">
                                        <label>N° Registre Commerce <span className="req">*</span></label>
                                        <div className="input-wrapper">
                                            <FileText className="input-icon" size={18} />
                                            <input type="text" name="registrationNumber" value={formData.registrationNumber} onChange={handleChange} placeholder="Ex: 21B0123456" required />
                                        </div>
                                    </div>

                                    <div className="input-field">
                                        <label>Secteurs de veille <span className="req">*</span></label>
                                        <Select
                                            isMulti
                                            options={sectors}
                                            styles={customSelectStyles}
                                            placeholder="Choisir..."
                                            className="react-select-container"
                                            classNamePrefix="react-select"
                                            onChange={(opts) => setFormData({ ...formData, sectors: opts ? opts.map(o => o.value) : [] })}
                                        />
                                    </div>

                                    <div className="signup-action-buttons">
                                        <button type="button" className="secondary-btn" onClick={() => setStep(1)}>
                                            <ArrowLeft size={18} style={{ marginRight: '6px' }} /> Retour
                                        </button>
                                        <Motion.button 
                                            type="submit" 
                                            className="submit-btn" 
                                            disabled={!isStep2Valid || isLoading}
                                            whileHover={isStep2Valid && !isLoading ? { translateY: -2 } : {}}
                                            whileTap={isStep2Valid && !isLoading ? { scale: 0.98 } : {}}
                                        >
                                            {isLoading ? "Envoi..." : "Créer mon compte"}
                                        </Motion.button>
                                    </div>
                                </Motion.div>
                            )}
                        </AnimatePresence>
                    </form>
                </div>
            </div>
        </div>
    );
}

export default Signup;