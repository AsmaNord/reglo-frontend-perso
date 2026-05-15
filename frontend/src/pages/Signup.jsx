import { useState, useEffect } from "react";
import axios from 'axios';
import Select from 'react-select';
import { motion as Motion, AnimatePresence } from "framer-motion";
import { useNavigate, Link } from "react-router-dom";
import { User, Mail, Lock, Eye, EyeOff, Building2, FileText, Briefcase, ArrowRight, ArrowLeft, AlertCircle } from "lucide-react";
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

    useEffect(() => {
        const fetchSectors = async () => {
            try {
                const response = await axios.get('http://127.0.0.1:8000/api/core/sectors/');
                setSectors(response.data.map(s => ({ value: s.id, label: s.name })));
            } catch (error) { console.error(error); }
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
        } catch {
            alert("Erreur lors de l'inscription.");
        } finally { setIsLoading(false); }
    };

    const customSelectStyles = {
        // Le conteneur principal
        control: (base, state) => ({
            ...base,
            borderRadius: '14px',
            padding: '4px 8px',
            backgroundColor: '#fcfdfc',
            border: state.isFocused ? '1.5px solid #2da464' : '1.5px solid #eef2f0',
            boxShadow: state.isFocused ? '0 0 0 4px rgba(45, 164, 100, 0.08)' : 'none',
            '&:hover': {
                border: '1.5px solid #2da464'
            }
        }),
        // Les "chips" (les secteurs sélectionnés)
        multiValue: (base) => ({
            ...base,
            backgroundColor: '#d4f5e2', // Le vert clair de tes badges
            borderRadius: '8px',
            padding: '2px 8px',
        }),
        // Le texte dans les chips
        multiValueLabel: (base) => ({
            ...base,
            color: '#001a0d', // Ton noir profond
            fontWeight: '600',
            fontSize: '13px',
        }),
        // La petite croix pour supprimer un chip
        multiValueRemove: (base) => ({
            ...base,
            color: '#2da464',
            cursor: 'pointer',
            '&:hover': {
                backgroundColor: '#2da464',
                color: 'white',
                borderRadius: '0 8px 8px 0',
            },
        }),
        // Les options dans le menu déroulant
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected
                ? '#2da464'
                : state.isFocused
                    ? '#f0fdf4'
                    : 'white',
            color: state.isSelected ? 'white' : '#001a0d',
            cursor: 'pointer',
            '&:active': {
                backgroundColor: '#2da464',
            },
        }),
        // Le menu déroulant lui-même
        menu: (base) => ({
            ...base,
            borderRadius: '12px',
            overflow: 'hidden',
            boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
        })
    };

    return (
        <div className="signup-page">
            {step === 1 && (
                <Link to="/login" className="signup-back-link">
                    <ArrowLeft size={18} /> Retour à la connexion
                </Link>
            )}
            <Motion.div className="signup-card" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="signup-header">
                    <div className="brand-badge">REGLO</div>
                    <h2>Inscription Manager</h2>
                    <p>Complétez les deux étapes pour créer votre espace.</p>
                </div>

                <div className="stepper-ui">
                    <div className={`step-item ${step === 1 ? 'active' : 'done'}`}>
                        <div className="step-circle">{step > 1 ? "✓" : "1"}</div>
                        <span>Profil</span>
                    </div>
                    <div className={`step-line ${step > 1 ? 'done' : ''}`}></div>
                    <div className={`step-item ${step === 2 ? 'active' : ''}`}>
                        <div className="step-circle">2</div>
                        <span>Entreprise</span>
                    </div>
                </div>

                <form onSubmit={handleSignup}>
                    <AnimatePresence mode="wait">
                        {step === 1 ? (
                            <Motion.div key="s1" initial={{ x: -10 }} animate={{ x: 0 }} exit={{ x: 10 }}>
                                <div className="input-field">
                                    <label>Nom <span className="req">*</span></label>
                                    <div className="input-wrapper">
                                        <User className="icon" size={18} />
                                        <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="Belkacem" required />
                                    </div>
                                </div>

                                <div className="input-field">
                                    <label>Prénom <span className="req">*</span></label>
                                    <div className="input-wrapper">
                                        <User className="icon" size={18} />
                                        <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="Mouloud" required />
                                    </div>
                                </div>

                                <div className="input-field">
                                    <label>Email professionnel <span className="req">*</span></label>
                                    <div className="input-wrapper">
                                        <Mail className="icon" size={18} />
                                        <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="m.bel@entreprise.dz" required />
                                    </div>
                                </div>

                                <div className="input-field">
                                    <label>Mot de passe <span className="req">*</span></label>
                                    <div className="input-wrapper">
                                        <Lock className="icon" size={18} />
                                        <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} placeholder="8+ caractères" required />
                                        <button type="button" className="eye" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                                    </div>
                                </div>

                                <div className="input-field">
                                    <label>Confirmer le mot de passe <span className="req">*</span></label>
                                    <div className="input-wrapper">
                                        <Lock className="icon" size={18} />
                                        <input type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} required />
                                    </div>
                                    {formData.confirmPassword && formData.password !== formData.confirmPassword &&
                                        <p className="error-text"><AlertCircle size={12} /> Les mots de passe ne correspondent pas</p>}
                                </div>

                                <button type="button" className="main-btn" disabled={!isStep1Valid} onClick={() => setStep(2)}>
                                    Suivant <ArrowRight size={18} />
                                </button>
                            </Motion.div>
                        ) : (
                            <Motion.div key="s2" initial={{ x: 10 }} animate={{ x: 0 }}>
                                <div className="input-field">
                                    <label>Société <span className="req">*</span></label>
                                    <div className="input-wrapper">
                                        <Building2 className="icon" size={18} />
                                        <input type="text" name="companyName" value={formData.companyName} onChange={handleChange} placeholder="Nom officiel" required />
                                    </div>
                                </div>

                                <div className="input-field">
                                    <label>N° Registre Commerce <span className="req">*</span></label>
                                    <div className="input-wrapper">
                                        <FileText className="icon" size={18} />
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

                                <div className="btn-row">
                                    <button type="button" className="sec-btn" onClick={() => setStep(1)}><ArrowLeft size={18} /> Retour</button>
                                    <button type="submit" className="main-btn" disabled={!isStep2Valid || isLoading}>
                                        {isLoading ? "Envoi..." : "Créer mon compte"}
                                    </button>
                                </div>
                            </Motion.div>
                        )}
                    </AnimatePresence>
                </form>
            </Motion.div>
        </div>
    );
}

export default Signup;
