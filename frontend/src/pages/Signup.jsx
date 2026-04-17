import axios from 'axios';
import Select from 'react-select';
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import "./Signup.css";
import { useNavigate } from "react-router-dom";

function Signup() {
    const [step, setStep] = useState(1);
    const [sectors, setSectors] = useState([]); // Pour stocker la liste des secteurs

    // Charger les secteurs depuis le backend au chargement de la page
    useEffect(() => {
        const fetchSectors = async () => {
            try {
                const response = await axios.get('http://127.0.0.1:8000/api/core/sectors/');
                setSectors(response.data);
            } catch (error) {
                console.error("Erreur lors du chargement des secteurs :", error);
            }
        };
        fetchSectors();
    }, []);

    // Définition de l'état formData ---
    const [formData, setFormData] = useState({
        fullName: "",
        email: "",
        password: "",
        companyName: "",
        registrationNumber: "",
        sector: []
    });

    // Fonction pour mettre à jour l'état quand on tape ---
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    // Fonction pour passer à l'étape suivante
    const nextStep = (e) => {
        e.preventDefault();
        setStep(2);
    };

    // Fonction pour revenir en arrière
    const prevStep = () => setStep(1);

    const navigate = useNavigate(); // Initialise le hook

    // Fonction Integration Backend-Frontend
    const handleSignup = async (e) => { // Empêche le rechargement de la page
        e.preventDefault();

        // On prépare l'objet avec les noms exacts attendus par le SignupSerializer du backend
        const dataToSend = {
            full_name: formData.fullName,
            email: formData.email,
            password: formData.password,
            company_name: formData.companyName,
            sector_ids: formData.sectors
        };

        try {
            const response = await axios.post('http://127.0.0.1:8000/api/core/signup/', dataToSend);

            alert("Inscription réussie ! Votre compte est en attente de validation.");

            // 3. ICI : On redirige l'utilisateur vers la WaitingRopm
            navigate('/waiting');

        } catch (error) {
            console.error("Erreur :", error.response?.data);
            alert("Erreur lors de l'inscription.");
        }
    };

    // On prépare les options pour le Select (il attend un format {value, label})
    const sectorOptions = sectors.map(s => ({
        value: s.id,
        label: s.name
    }));

    const handleSectorChange = (selectedOptions) => {
        // selectedOptions est un tableau d'objets [{value: 1, label: 'Industrie'}, ...]
        // On extrait juste les IDs pour les envoyer au backend plus tard
        const values = selectedOptions ? selectedOptions.map(option => option.value) : [];
        setFormData({ ...formData, sectors: values });
    };

    return (
        <div className="signup-container">
            <div className="signup-card">
                <h1 className="brand-title">REGLO</h1>
                <p className="subtitle">Créer un compte Manager</p>

                <div className="stepper">
                    <div className={`step ${step === 1 ? "active" : "completed"}`}>1</div>
                    <div className="line"></div>
                    <div className={`step ${step === 2 ? "active" : ""}`}>2</div>
                </div>

                {/* --- MODIFICATION : Ajout de onSubmit ici --- */}
                <form onSubmit={handleSignup}>
                    {step === 1 ? (
                        <div className="fade-in">
                            <h3>Informations personnelles</h3>
                            <div className="input-group">
                                <label>Nom complet</label>
                                {/* --- MODIFICATION : Ajout de name, value et onChange --- */}
                                <input
                                    type="text"
                                    name="fullName"
                                    value={formData.fullName}
                                    onChange={handleChange}
                                    placeholder="Ex: Ahmed Benali"
                                    required
                                />
                            </div>

                            <div className="input-group">
                                <label>Email Professionnel</label>
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="manager@entreprise.dz"
                                    required
                                />
                            </div>

                            <div className="input-group">
                                <label>Mot de passe</label>
                                <input
                                    type="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="8 caractères minimum"
                                    required
                                />
                            </div>

                            <button type="button" className="btn-primary" onClick={nextStep}>
                                Continuer vers l'entreprise
                            </button>
                        </div>
                    ) : (
                        <div className="fade-in">
                            <h3>Détails de l'entreprise</h3>
                            <div className="input-group">
                                <label>Nom de la société</label>
                                <input
                                    type="text"
                                    name="companyName"
                                    value={formData.companyName}
                                    onChange={handleChange}
                                    placeholder="Ex: ABC Industries"
                                    required
                                />
                            </div>

                            <div className="input-group">
                                <label>Numéro de Registre de Commerce</label>
                                <input
                                    type="text"
                                    name="registrationNumber"
                                    value={formData.registrationNumber}
                                    onChange={handleChange}
                                    placeholder="Ex: 21B0123456"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Secteur d'activité</label>
                                <Select
                                    isMulti
                                    name="sectors"
                                    options={sectorOptions}
                                    placeholder="Sélectionnez un ou plusieurs secteurs..."
                                    className="basic-multi-select"
                                    classNamePrefix="select"
                                    onChange={(selectedOptions) => {
                                        // On transforme le tableau d'objets en tableau d'IDs simples
                                        const values = selectedOptions ? selectedOptions.map(opt => opt.value) : [];
                                        setFormData({ ...formData, sectors: values });
                                    }}
                                    // Style optionnel pour que ça ressemble à tes autres inputs
                                    styles={{
                                        control: (base) => ({
                                            ...base,
                                            minHeight: '40px',
                                        })
                                    }}
                                />
                            </div>

                            <div className="btn-group">
                                <button type="button" className="btn-secondary" onClick={prevStep}>
                                    Retour
                                </button>
                                <button type="submit" className="btn-primary">
                                    Finaliser l'inscription
                                </button>
                            </div>
                        </div>
                    )}
                </form>

                <p className="footer-link">
                    Déjà un compte ? <Link to="/login">Se connecter</Link>
                </p>
            </div>
        </div>
    );
}

export default Signup;