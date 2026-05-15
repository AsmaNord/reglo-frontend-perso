import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, FileText, CheckSquare, Users, LineChart, LogOut, Search, Bell, Settings, Menu } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import './ManagerLayout.css';
import regloLogo from "../assets/regloLogo.png"
import notificationService from '../api/notificationService';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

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
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
    const searchRef = useRef(null);

    const confirmLogout = () => {
        localStorage.clear();
        navigate('/login');
    };

    const requestLogout = () => {
        setIsProfileOpen(false);
        setIsLogoutConfirmOpen(true);
    };

    // ... useEffect s de recherche restent identiques ...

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
            } catch {
                setSearchResults([]);
            } finally {
                setSearchLoading(false);
            }
        }, 250);
        return () => clearTimeout(timeout);
    }, [searchQuery]);

    const notifRef = useRef(null);

    useEffect(() => {
        const handleClick = (event) => {
            // Ferme la recherche si on clique ailleurs
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setSearchOpen(false);
            }
            // Ferme les notifications si on clique ailleurs
            if (notifRef.current && !notifRef.current.contains(event.target)) {
                setIsNotifOpen(false);
            }
            if (profileRef.current && !profileRef.current.contains(event.target)) {
                setIsProfileOpen(false);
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
        navigate(`/regulations?q=${encodeURIComponent(query)}`);
    };

    // --- MODIFICATION : Menu dynamique ---
    const allMenuItems = [
        { path: '/dashboard', icon: <LayoutDashboard size={20} />, label: 'Tableau de bord', roles: ['MANAGER', 'ANALYSTE', 'LECTEUR'] },
        { path: '/regulations', icon: <FileText size={20} />, label: 'Veille Réglementaire', roles: ['MANAGER', 'ANALYSTE', 'LECTEUR'] },
        {
            path: '/tasks',
            icon: <CheckSquare size={20} />,
            label: userRole === 'MANAGER' ? "Tâches d'équipe" : "Mes Missions",
            roles: ['MANAGER', 'ANALYSTE']
        },
        { path: '/team', icon: <Users size={20} />, label: 'Mon Équipe', roles: ['MANAGER'] },
        { path: '/manager/performance', icon: <LineChart size={20} />, label: 'Performances', roles: ['MANAGER'] },
        { path: '/manager/settings', icon: <Settings size={20} />, label: 'Paramètres', roles: ['MANAGER'] },
    ];

    // On filtre pour ne garder que ce qui correspond au rôle de l'utilisateur
    const menuItems = allMenuItems.filter(item => item.roles.includes(userRole));

    const [unreadCount, setUnreadCount] = useState(0);
    useEffect(() => {
        const fetchUnreadCount = async () => {
            console.log("Tentative de récupération des notifications...");
            try {
                const response = await notificationService.getUnreadCount();
                console.log("Réponse reçue du serveur :", response.data);
                setUnreadCount(response.data.unread_count);
            } catch (error) {
                console.error("Erreur API détaillée :", error.response || error);
            }
        };

        fetchUnreadCount();
    }, []);

    // 1. On déclare les états pour stocker les données et l'affichage
    const [notifications, setNotifications] = useState([]);
    const [isNotifOpen, setIsNotifOpen] = useState(false);

    // 2. On prépare la fonction qui va ouvrir/fermer le menu
    const toggleNotifications = async () => {
        // Inverse l'état (ouvert -> fermé / fermé -> ouvert)
        const nextState = !isNotifOpen;
        setIsNotifOpen(nextState);

        // Si on est en train d'ouvrir le menu, on charge les données
        if (nextState) {
            try {
                console.log("Chargement de la liste des notifications...");
                const response = await notificationService.getNotifications();
                setNotifications(response.data);
                console.log("Données reçues :", response.data);
            } catch (error) {
                console.error("Erreur lors du chargement des notifications :", error);
            }
        }
    };
    const markAsRead = async (id) => {
        console.log("Clic détecté sur la notification ID :", id);
        try {
            await notificationService.markAsRead(id);

            // Mise à jour locale de la liste pour enlever le style "unread" immédiatement
            setNotifications(notifications.map(n =>
                n.id === id ? { ...n, is_read: true } : n
            ));

            // On décrémente le compteur global
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Erreur lors du marquage comme lu", error);
        }
    };
    const handleNotificationClick = async (notif) => {
        // 1. Si elle n'est pas lue, on informe le serveur
        if (!notif.is_read) {
            await markAsRead(notif.id);
        }

        // 2. Dans tous les cas (lue ou non), on redirige l'utilisateur
        const metadata = notif.metadata || {};
        const highlightIds = metadata.highlight_legal_text_ids || metadata.highlight_match_ids || [];
        if (notif.notification_type === 'NEW_JOURNAL') {
            const params = new URLSearchParams();
            if (metadata.issue_code) params.set('journal', metadata.issue_code);
            if (highlightIds.length) params.set('highlight', highlightIds.join(','));
            setIsNotifOpen(false);
            navigate(`/regulations?${params.toString()}`);
        } else if (notif.task) {
            setIsNotifOpen(false); // On ferme le menu après le clic
            navigate(`/tasks?highlight=${notif.task}`);
        } else if (notif.notification_type === 'DOMAIN_REQUEST') {
            setIsNotifOpen(false);
            navigate(`/team?demandeDomaines=${notif.id}`);
        } else if (['DOMAIN_REQUEST_APPROVED', 'DOMAIN_REQUEST_REFUSED'].includes(notif.notification_type)) {
            setIsNotifOpen(false);
            navigate('/regulations');
        }
    };

    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const profileRef = useRef(null); // Pour fermer le menu si on clique ailleurs

    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const dashboardPath = userRole === 'ADMIN' ? '/admin/dashboard' : '/dashboard';

    const [formData, setFormData] = useState({
        first_name: user?.first_name || '',
        last_name: user?.last_name || '',
        email: user?.email || ''
    });

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
        try {
            const response = await axiosInstance.put('core/me/update/', {
                first_name: formData.first_name,
                last_name: formData.last_name
            });

            if (response.status === 200) {
                // On met à jour le localStorage avec la réponse du serveur
                localStorage.setItem('user', JSON.stringify(response.data));

                setTimeout(() => {
                    setIsProfileModalOpen(false);
                }, 2000);
            }
        } catch (error) {
            console.error("Erreur lors de la mise à jour :", error.response?.data);
        }
    };

    // On vérifie si les champs actuels sont différents de ce qu'il y a dans le localStorage
    const isDirty =
        formData.first_name !== (user?.first_name || '') ||
        formData.last_name !== (user?.last_name || '');

    
    useEffect(() => {
        const fetchProfileData = async () => {
            if (isProfileModalOpen) {
                // 1. Récupération des données locales pour un affichage immédiat
                const currentUser = JSON.parse(localStorage.getItem('user')) || {};

                setFormData({
                    first_name: currentUser.first_name || '',
                    last_name: currentUser.last_name || '',
                    email: currentUser.email || '',
                    company_name: 'Chargement...' // État temporaire pendant l'appel API
                });

                try {
                    // 2. Appel API sur un endpoint accessible à TOUS (Manager, Analyste, etc.)
                    const response = await axiosInstance.get('core/me/');

                    // 3. Mise à jour avec le vrai nom de l'entreprise renvoyé par le backend
                    setFormData(prev => ({
                        ...prev,
                        company_name: response.data.company_name || response.data.company?.name || 'Reglo'
                    }));
                } catch {
                    console.error("Erreur de récupération du profil");
                    // Fallback si l'API échoue
                    setFormData(prev => ({
                        ...prev,
                        company_name: currentUser.company_name || 'Reglo'
                    }));
                }
            }
        };

        fetchProfileData();
    }, [isProfileModalOpen]);
    return (
        <div className="manager-container">
            <button
                type="button"
                className={`mobile-sidebar-overlay ${isSidebarOpen ? 'open' : ''}`}
                aria-label="Fermer le menu"
                onClick={() => setIsSidebarOpen(false)}
            />
            <aside className={`manager-sidebar ${isSidebarOpen ? 'open' : ''}`}>
                <Link to={dashboardPath} onClick={() => setIsSidebarOpen(false)}>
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
                            onClick={() => setIsSidebarOpen(false)}
                        >
                            {item.icon}
                            <span>{item.label}</span>
                        </Link>
                    ))}
                </nav>

                <p className='copyRights'>REGLO v1.0.0</p>
                <p className='copyRights'> © 2026 Univ. Oran 1</p>
            </aside >

            < div className="main-wrapper" >
                <header className="main-header">
                    <button type="button" className="mobile-menu-btn" onClick={() => setIsSidebarOpen(true)} aria-label="Ouvrir le menu">
                        <Menu size={20} />
                    </button>
                    <form className="search-bar" onSubmit={submitSearch} ref={searchRef}>
                        <Search size={18} />
                        <input
                            type="text"
                            placeholder="Recherche"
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
                    <div className="header-actions" ref={notifRef}>
                        <button className="icon-btn" onClick={toggleNotifications}>
                            <Bell size={20} />
                            {unreadCount > 0 && (
                                <span className="notification-badge">{unreadCount}</span>
                            )}
                        </button>
                        {isNotifOpen && (
                            <div className="notifications-dropdown">
                                <h4>Notifications</h4>
                                {notifications.length === 0 ? (
                                    <div className="notif-empty">Aucune notification pour le moment</div>
                                ) : (
                                    <ul className="notif-list">
                                        {notifications.map((notif) => (
                                            <li
                                                key={notif.id}
                                                className={`notif-item ${!notif.is_read ? 'unread' : ''}`}
                                                onClick={() => handleNotificationClick(notif)}
                                            >
                                                <div className="notif-content">
                                                    {/* On affiche le message envoyé par Django */}
                                                    <p className="notif-message">{notif.message}</p>

                                                    <div className="notif-meta">
                                                        {/* Temps relatif : "il y a 20 minutes" */}
                                                        <span className="notif-date">
                                                            {formatDistanceToNow(new Date(notif.created_at), {
                                                                addSuffix: true,
                                                                locale: fr
                                                            })}
                                                        </span>
                                                        <span className="notif-task-tag">{notif.task_title}</span>
                                                    </div>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                        <div className="user-profile" ref={profileRef}>
                            <button className="avatar-btn" onClick={() => setIsProfileOpen(!isProfileOpen)}>
                                <div className="avatar">
                                    {user?.full_name?.charAt(0) || user?.email?.charAt(0) || 'U'}
                                </div>
                            </button>

                            {isProfileOpen && (
                                <div className="profile-dropdown">
                                    <div className="dropdown-header">
                                        <strong>{user?.full_name || 'Utilisateur'}</strong>
                                        <span>{userRole.toLowerCase()}</span>
                                    </div>
                                    <button className="dropdown-item" onClick={() => {
                                        setIsProfileOpen(false); // Ferme le dropdown
                                        setIsProfileModalOpen(true); // Ouvre la modale
                                    }}>
                                        Mon profil
                                    </button>
                                    <hr />
                                    <button className="dropdown-item logout" onClick={requestLogout}>
                                        <LogOut size={16} />
                                        Se déconnecter
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <main className="content-area">
                    {children}
                </main>
            </div >
            {/* Modale de Profil */}
            {isProfileModalOpen && (
                <div className="modal-overlay" onClick={() => setIsProfileModalOpen(false)}>
                    {/* Ajout de la vérification motion pour éviter l'erreur si Framer Motion n'est pas importé dans ce fichier */}
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Mon profil personnel</h3>
                            <button className="close-modal" onClick={() => setIsProfileModalOpen(false)}>×</button>
                        </div>

                        <div className="modal-body">
                            <div className="profile-info-grid">
                                <div className="info-group">
                                    <label className="reglo-label">Prénom</label>
                                    <input
                                        type="text"
                                        name="first_name"
                                        className="reglo-input"
                                        value={formData.first_name}
                                        onChange={handleInputChange}
                                    />
                                </div>

                                <div className="info-group">
                                    <label className="reglo-label">Nom</label>
                                    <input
                                        type="text"
                                        name="last_name"
                                        className="reglo-input"
                                        value={formData.last_name}
                                        onChange={handleInputChange}
                                    />
                                </div>

                                {/* Entreprise : Utilise la donnée récupérée dynamiquement */}
                                <div className="info-group full-width">
                                    <label className="reglo-label">Entreprise</label>
                                    <input
                                        type="text"
                                        className="reglo-input disabled-input"
                                        value={formData.company_name || ''}
                                        disabled
                                    />
                                </div>

                                <div className="info-group">
                                    <label className="reglo-label muted">Email (Identifiant)</label>
                                    <input
                                        type="email"
                                        className="reglo-input disabled-input"
                                        value={formData.email}
                                        disabled
                                    />
                                </div>

                                <div className="info-group">
                                    <label className="reglo-label">Rôle actuel</label>
                                    <div className="role-container">
                                        <span className="role-badge-modern">{userRole}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="modal-actions">
                                <button className="btn-secondary" onClick={() => setIsProfileModalOpen(false)}>
                                    {isDirty ? 'Annuler' : 'Fermer'}
                                </button>

                                {isDirty && (
                                    <button className="btn-primary-reglo" onClick={handleSave}>
                                        Enregistrer les changements
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {isLogoutConfirmOpen && (
                <div className="modal-overlay">
                    <div className="logout-confirm-modal">
                        <h3>Voulez-vous vraiment vous déconnecter ?</h3>
                        <div className="modal-actions">
                            <button className="btn-secondary" onClick={() => setIsLogoutConfirmOpen(false)}>Annuler</button>
                            <button className="btn-danger" onClick={confirmLogout}>Se déconnecter</button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

export default ManagerLayout;
