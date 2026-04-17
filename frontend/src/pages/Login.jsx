import { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';

function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const response = await axios.post('http://127.0.0.1:8000/api/core/login/', {
                username: email, // Django attend l'email dans le champ "username"
                password: password
            });

            // On enregistre les tokens dans le localStorage (le stockage du navigateur)
            localStorage.setItem('access_token', response.data.access);
            localStorage.setItem('refresh_token', response.data.refresh);
            localStorage.setItem('user_role', response.data.role);

            alert("Connexion réussie !");
            
            // Redirection selon le rôle
            if (response.data.role === 'MANAGER') {
                navigate('/dashboard'); // On créera cette page juste après
            } else {
                navigate('/');
            }

        } catch (error) {
            console.error("Erreur de connexion", error.response?.data);
            alert("Email ou mot de passe incorrect, ou compte non validé.");
        }
    };

    return (
        <div className="login-container">
            <form onSubmit={handleLogin}>
                <h2>Connexion</h2>
                <input 
                    type="email" 
                    placeholder="Email" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    required 
                />
                <input 
                    type="password" 
                    placeholder="Mot de passe" 
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    required 
                />
                <button type="submit">Se connecter</button>
            </form>
            <p>Pas encore de compte ? <Link to="/signup">S'inscrire</Link></p>
        </div>
    );
}

export default Login;