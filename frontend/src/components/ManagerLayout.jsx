import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, FileText, CheckSquare, Users, LineChart, LogOut, Search, Bell, Settings } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './ManagerLayout.css';
import regloLogo from "../assets/regloLogo.png"

const ManagerLayout = ({ children }) => {
    const navigate = useNavigate();
    const location = useLocation();
    
    // ---  Récupération des données utilisateur ---
    // On récupère l'objet complet pour l'avatar ET le rôle pour le menu
    const user = JSON.parse(localStorage.getItem('user')) || {};
    const userRole = localStorage.getItem('user_role') || 'LECTEUR';
    
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchLoading, setSearchLoading] = useState(false);
    const searchRef = useRef(null);

    const handleLogout = () => {
        localStorage.clear();
        navigate('/login');
    };

    // ... tes useEffects de recherche restent identiques ...

    useEffect(() => {
        const query = searchQuery.trim();
        if (query.length < 2) {
            setSearchResults([]);
            setSearchLoading(false);
            return undefined;
        }
        setSearchLoading(true);
        const timeout = setTimeout(async () => {
            try {
                const response = await axiosInstance.get('manager/search/', { params: { q: query } });
                setSearchResults(response.data.results || []);
                setSearchOpen(true);
            } catch (error) {
                setSearchResults([]);
            } finally {
                setSearchLoading(false);
            }
        }, 250);
        return () => clearTimeout(timeout);
    }, [searchQuery]);

    useEffect(() => {
        const handleClick = (event) => {
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const submitSearch = (event) => {
        event.preventDefault();
        const query = searchQuery.trim();
        if (!query) return;
        setSearchOpen(false);
        navigate(`/manager/regulations?q=${encodeURIComponent(query)}`);
    };

    // --- MODIFICATION : Menu dynamique ---
    const allMenuItems = [
        { path: '/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard', roles: ['MANAGER', 'ANALYSTE', 'LECTEUR'] },
        { path: '/manager/regulations', icon: <FileText size={20} />, label: 'Veille Réglementaire', roles: ['MANAGER', 'ANALYSTE', 'LECTEUR'] },
        { 
            path: '/manager/tasks', 
            icon: <CheckSquare size={20} />, 
            label: userRole === 'MANAGER' ? "Tâches d'équipe" : "Mes Missions", 
            roles: ['MANAGER', 'ANALYSTE'] 
        },
        { path: '/manager/team', icon: <Users size={20} />, label: 'Mon Équipe', roles: ['MANAGER'] },
        { path: '/manager/performance', icon: <LineChart size={20} />, label: 'Performances', roles: ['MANAGER'] },
        { path: '/manager/settings', icon: <Settings size={20} />, label: 'Paramètres', roles: ['MANAGER', 'ANALYSTE', 'LECTEUR'] },
    ];

    // On filtre pour ne garder que ce qui correspond au rôle de l'utilisateur
    const menuItems = allMenuItems.filter(item => item.roles.includes(userRole));

    return (
        <div className="manager-container">
            <aside className="manager-sidebar">
                <Link to={"/"}>
                    <div className="sidebar-header">
                        <div className='regloLogoContainer'>
                            <img src={regloLogo} alt="REGLO Logo" className='regloLogo' />
                        </div>
                        <span className="brand-name">REGLO</span>
                    </div>
                </Link>
                <nav className="sidebar-nav">
                    {menuItems.map((item) => (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={`nav-item ${location.pathname === item.path || location.pathname.startsWith(`${item.path}/`) ? 'active' : ''}`}
                        >
                            {item.icon}
                            <span>{item.label}</span>
                        </Link>
                    ))}
                </nav>

                <button className="logout-btn" onClick={handleLogout}>
                    <LogOut size={20} />
                    <span>Se déconnecter</span>
                </button>
            </aside >

            < div className="main-wrapper" >
                <header className="main-header">
                    <form className="search-bar" onSubmit={submitSearch} ref={searchRef}>
                        <Search size={18} />
                        <input
                            type="text"
                            placeholder="Recherche globale (lois, décrets...)"
                            value={searchQuery}
                            onFocus={() => searchResults.length && setSearchOpen(true)}
                            onChange={(event) => setSearchQuery(event.target.value)}
                        />
                        {searchOpen && searchQuery.trim().length >= 2 && (
                            <div className="global-search-results">
                                {searchLoading && <div className="global-search-empty">Recherche...</div>}
                                {!searchLoading && searchResults.length === 0 && (
                                    <div className="global-search-empty">Aucun texte trouvé</div>
                                )}
                                {!searchLoading && searchResults.map((result) => (
                                    <button
                                        type="button"
                                        key={result.match_id}
                                        className="global-search-item"
                                        onClick={() => {
                                            setSearchOpen(false);
                                            setSearchQuery('');
                                            navigate(result.url);
                                        }}
                                    >
                                        <strong>{result.title}</strong>
                                        <span>
                                            {[result.nature, result.institution, result.text_reference].filter(Boolean).join(' • ') || 'Texte réglementaire'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </form>
                    <div className="header-actions">
                        <button className="icon-btn"><Bell size={20} /></button>
                        <div className="user-profile">
                            <div className="avatar">
                                {/* Correction ici : on utilise l'objet user récupéré plus haut */}
                                {user?.full_name?.charAt(0) || user?.email?.charAt(0) || 'U'}
                            </div>
                        </div>
                    </div>
                </header>

                <main className="content-area">
                    {children}
                </main>
            </div >
        </div >
    );
};

export default ManagerLayout;