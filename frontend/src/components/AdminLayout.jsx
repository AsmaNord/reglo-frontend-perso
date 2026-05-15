import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
    Building2,
    CheckSquare,
    Gauge,
    LogOut,
    Menu,
    Newspaper,
    User,
    Users,
    X,
} from 'lucide-react';
import axiosInstance from '../api/axiosConfig';
import regloLogo from '../assets/regloLogo.png';

const AdminLayout = ({ children }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const menuRef = useRef(null);
    const [profile, setProfile] = useState(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);

    useEffect(() => {
        axiosInstance.get('core/admin/profile/')
            .then((response) => setProfile(response.data))
            .catch(() => setProfile(null));
    }, []);

    useEffect(() => {
        const closeMenu = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', closeMenu);
        return () => document.removeEventListener('mousedown', closeMenu);
    }, []);

    const confirmLogout = () => {
        localStorage.clear();
        navigate('/login');
    };

    const requestLogout = () => {
        setIsMenuOpen(false);
        setIsDrawerOpen(false);
        setIsLogoutConfirmOpen(true);
    };

    const openProfile = () => {
        setIsMenuOpen(false);
        setIsProfileOpen(true);
    };

    const initials = (profile?.first_name?.[0] || profile?.email?.[0] || 'A').toUpperCase();

    return (
        <div style={shellStyle} className="admin-shell">
            <style>
                {`
                    .admin-nav-item:hover { background: #34495e; color: #ffffff; }
                    .admin-dropdown-item { transition: background-color 0.18s ease, color 0.18s ease; }
                    .admin-dropdown-item:hover { background: #34495e !important; color: #ffffff !important; }
                    .admin-dropdown-logout:hover { background: #f8eeee !important; color: #a94747 !important; }
                    .admin-confirm-cancel:hover, .admin-modal-done:hover { background: #f5f8fb !important; color: #344054 !important; }
                    .admin-confirm-logout:hover { background: #dc2626 !important; }
                    .admin-mobile-menu { display: none; }
                    .admin-mobile-overlay { display: none; }
                    .admin-topbar { position: sticky; top: 0; z-index: 40; justify-content: flex-end !important; }
                    .admin-name { display: none; }
                    .admin-dropdown-separator { height: 1px; background: #edf1f5; margin: 8px 8px; }
                    @media (max-width: 860px) {
                        .admin-mobile-menu { display: inline-grid; place-items: center; }
                        .admin-shell { display: block !important; }
                        .admin-sidebar { position: fixed !important; top: 0 !important; left: 0 !important; z-index: 80 !important; transform: translateX(-105%); transition: transform 0.2s ease; box-shadow: 18px 0 45px rgba(15,23,42,0.22); }
                        .admin-sidebar.open { transform: translateX(0); }
                        .admin-mobile-overlay.open { display: block; position: fixed; inset: 0; background: rgba(15,23,42,0.38); z-index: 70; }
                        .admin-topbar { justify-content: space-between !important; padding: 0 18px !important; }
                        .admin-main { padding: 22px 16px !important; }
                    }
                `}
            </style>

            <button
                type="button"
                className={`admin-mobile-overlay ${isDrawerOpen ? 'open' : ''}`}
                aria-label="Fermer le menu"
                onClick={() => setIsDrawerOpen(false)}
            />

            <aside style={sidebarStyle} className={`admin-sidebar ${isDrawerOpen ? 'open' : ''}`}>
                <Link to="/admin/dashboard" style={brandLinkStyle} onClick={() => setIsDrawerOpen(false)}>
                <div style={brandStyle}>
                    <div style={brandCardStyle}>
                        <span style={brandLogoFrameStyle}>
                            <img src={regloLogo} alt="REGLO" style={brandLogoStyle} />
                        </span>
                        <span style={brandNameStyle}>REGLO</span>
                    </div>
                    <span style={brandAccentStyle}>Administration</span>
                </div>
                </Link>

                <nav style={navStyle}>
                    <SidebarItem to="/admin/dashboard" label="Tableau de bord" icon={Gauge} active={location.pathname === '/admin/dashboard'} onClick={() => setIsDrawerOpen(false)} />
                    <SidebarItem to="/admin/validation" label="Validations" icon={CheckSquare} active={location.pathname === '/admin/validation'} onClick={() => setIsDrawerOpen(false)} />
                    <SidebarItem to="/admin/scraper" label="Veille & Scraping" icon={Newspaper} active={location.pathname === '/admin/scraper'} onClick={() => setIsDrawerOpen(false)} />
                    <SidebarItem to="/admin/companies" label="Entreprises" icon={Building2} active={location.pathname === '/admin/companies'} onClick={() => setIsDrawerOpen(false)} />
                    <SidebarItem to="/admin/users" label="Utilisateurs" icon={Users} active={location.pathname === '/admin/users'} onClick={() => setIsDrawerOpen(false)} />
                </nav>
            </aside>

            <div style={contentShellStyle}>
                <header style={topbarStyle} className="admin-topbar">
                    <button type="button" className="admin-mobile-menu" style={mobileMenuButtonStyle} onClick={() => setIsDrawerOpen(true)} aria-label="Ouvrir le menu">
                        <Menu size={20} />
                    </button>
                    <div ref={menuRef} style={profileWrapStyle}>
                        <button type="button" style={avatarButtonStyle} onClick={() => setIsMenuOpen((value) => !value)}>
                            <span className="admin-name" style={adminNameStyle}>{profile?.full_name || 'Admin Reglo'}</span>
                            <span style={avatarStyle}>{initials}</span>
                        </button>

                        {isMenuOpen && (
                            <div style={dropdownStyle}>
                                <div style={dropdownHeaderStyle}>
                                    <strong>Utilisateur</strong>
                                    <span>{displayRole(profile?.role || 'ADMIN')}</span>
                                </div>
                                <button type="button" className="admin-dropdown-item" style={dropdownItemStyle} onClick={openProfile}>
                                    <User size={16} />
                                    Mon profil
                                </button>
                                <div className="admin-dropdown-separator" />
                                <button type="button" className="admin-dropdown-item admin-dropdown-logout" style={dropdownItemStyle} onClick={requestLogout}>
                                    <LogOut size={16} />
                                    Se déconnecter
                                </button>
                            </div>
                        )}
                    </div>
                </header>

                <main style={mainStyle} className="admin-main">{children}</main>
            </div>

            {isProfileOpen && (
                <div style={modalBackdropStyle}>
                    <div style={profileModalStyle}>
                        <div style={profileModalHeaderStyle}>
                            <h3 style={{ margin: 0 }}>Mon profil admin</h3>
                            <button type="button" style={modalCloseStyle} onClick={() => setIsProfileOpen(false)}>
                                <X size={18} />
                            </button>
                        </div>
                        <div style={profileGridStyle}>
                            <ReadOnlyField label="Prénom" value={profile?.first_name || '-'} />
                            <ReadOnlyField label="Nom" value={profile?.last_name || '-'} />
                            <ReadOnlyField label="Email" value={profile?.email || '-'} />
                            <ReadOnlyField label="Rôle actuel" value={displayRole(profile?.role || 'ADMIN')} />
                            <ReadOnlyField label="Équipe" value={profile?.company_name || 'Reglo Team'} />
                        </div>
                        <div style={profileModalActionsStyle}>
                            <button type="button" className="admin-modal-done" style={modalDoneStyle} onClick={() => setIsProfileOpen(false)}>Fermer</button>
                        </div>
                    </div>
                </div>
            )}

            {isLogoutConfirmOpen && (
                <div style={modalBackdropStyle}>
                    <div style={confirmModalStyle}>
                        <h3 style={confirmTitleStyle}>Voulez-vous vraiment vous déconnecter ?</h3>
                        <div style={confirmActionsStyle}>
                            <button type="button" className="admin-confirm-cancel" style={confirmCancelStyle} onClick={() => setIsLogoutConfirmOpen(false)}>Annuler</button>
                            <button type="button" className="admin-confirm-logout" style={confirmLogoutStyle} onClick={confirmLogout}>Se déconnecter</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const SidebarItem = ({ to, label, icon, active, onClick }) => (
    <Link
        to={to}
        className="admin-nav-item"
        style={{ ...navItemStyle, ...(active ? navItemActiveStyle : {}) }}
        onClick={onClick}
    >
        {React.createElement(icon, { size: 18 })}
        {label}
    </Link>
);

const ReadOnlyField = ({ label, value }) => (
    <label style={readFieldStyle}>
        <span>{label}</span>
        <input value={value} readOnly style={readInputStyle} />
    </label>
);

const displayRole = (role) => {
    if (role === 'ADMIN') return 'Admin';
    if (role === 'MANAGER') return 'Manager';
    if (role === 'ANALYSTE' || role === 'COLLABORATOR') return 'Analyste';
    if (role === 'LECTEUR') return 'Lecteur';
    return role || '-';
};

const shellStyle = { display: 'flex', minHeight: '100vh', backgroundColor: '#f5f7f9' };
const sidebarStyle = { width: '260px', height: '100vh', position: 'sticky', top: 0, backgroundColor: '#263544', color: 'white', display: 'flex', flexDirection: 'column', flexShrink: 0 };
const brandLinkStyle = { color: 'inherit', textDecoration: 'none' };
const brandStyle = { padding: '28px 14px 18px', borderBottom: '1px solid rgba(255,255,255,0.08)' };
const brandCardStyle = { height: '58px', backgroundColor: '#f5fbf8', borderRadius: '10px', display: 'grid', gridTemplateColumns: '48px 1fr 24px', alignItems: 'center', color: '#0b1f18', overflow: 'hidden' };
const brandLogoFrameStyle = { width: '38px', height: '38px', marginLeft: '18px', display: 'grid', placeItems: 'center', overflow: 'hidden' };
const brandLogoStyle = { width: '78px', height: '78px', objectFit: 'contain', display: 'block' };
const brandNameStyle = { justifySelf: 'center', fontSize: '25px', fontWeight: 800, letterSpacing: '0' };
const brandAccentStyle = { display: 'block', color: '#7bb9f1', fontSize: '12px', marginTop: '9px', textAlign: 'center', fontWeight: 700 };
const navStyle = { flex: 1, padding: '18px 12px' };
const navItemStyle = { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', color: '#e7edf3', textDecoration: 'none', borderRadius: '6px', fontSize: '14px', fontWeight: 650, marginBottom: '4px' };
const navItemActiveStyle = { backgroundColor: '#31475c', color: '#ffffff' };
const contentShellStyle = { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 };
const topbarStyle = { height: '68px', backgroundColor: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 34px', borderBottom: '1px solid #e5e9ef' };
const mobileMenuButtonStyle = { width: '42px', height: '42px', border: '1px solid #d8dee6', borderRadius: '8px', backgroundColor: '#fff', color: '#243447', cursor: 'pointer' };
const profileWrapStyle = { position: 'relative' };
const avatarButtonStyle = { border: 'none', backgroundColor: 'transparent', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', padding: '4px' };
const adminNameStyle = { color: '#243447', fontWeight: 700, fontSize: '14px' };
const avatarStyle = { width: '38px', height: '38px', borderRadius: '50%', backgroundColor: '#246fb2', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 };
const dropdownStyle = { position: 'absolute', right: 0, top: '48px', width: '220px', backgroundColor: '#fff', border: '1px solid #dfe5ec', borderRadius: '14px', boxShadow: '0 18px 45px rgba(31, 42, 55, 0.18)', zIndex: 20, overflow: 'hidden', padding: '14px 8px' };
const dropdownHeaderStyle = { padding: '6px 16px 12px', display: 'grid', gap: '3px', color: '#243447', fontSize: '13px' };
const dropdownItemStyle = { width: '100%', border: 'none', backgroundColor: '#fff', display: 'flex', alignItems: 'center', gap: '10px', padding: '11px 16px', cursor: 'pointer', color: '#243447', fontWeight: 650, textAlign: 'left', borderRadius: '10px' };
const mainStyle = { padding: '32px 36px', overflowY: 'auto' };
const modalBackdropStyle = { position: 'fixed', inset: 0, backgroundColor: 'rgba(36, 52, 71, 0.42)', backdropFilter: 'blur(3px)', display: 'grid', placeItems: 'center', zIndex: 60, padding: '24px' };
const profileModalStyle = { width: 'min(720px, 100%)', backgroundColor: '#fff', borderRadius: '18px', boxShadow: '0 24px 80px rgba(0,0,0,0.22)', padding: '28px 32px' };
const profileModalHeaderStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e9eef4', paddingBottom: '18px', color: '#243447' };
const modalCloseStyle = { border: 'none', backgroundColor: 'transparent', cursor: 'pointer', color: '#4d5b65' };
const profileGridStyle = { display: 'grid', gap: '18px', paddingTop: '28px' };
const readFieldStyle = { display: 'grid', gap: '7px', color: '#246fb2', fontWeight: 750, fontSize: '11px', textTransform: 'uppercase' };
const readInputStyle = { height: '40px', border: '1px solid #dfe8f2', borderRadius: '10px', backgroundColor: '#f5f9fd', padding: '0 14px', color: '#0b1f14' };
const profileModalActionsStyle = { display: 'flex', justifyContent: 'flex-end', marginTop: '28px' };
const modalDoneStyle = { border: 'none', backgroundColor: 'transparent', color: '#52616f', cursor: 'pointer', fontWeight: 750, padding: '8px 12px' };
const confirmModalStyle = { width: 'min(420px, 100%)', backgroundColor: '#fff', borderRadius: '16px', boxShadow: '0 24px 70px rgba(15,23,42,0.28)', padding: '28px 24px' };
const confirmTitleStyle = { margin: '0 0 24px', color: '#111827', fontSize: '18px', lineHeight: 1.35, fontWeight: 800 };
const confirmActionsStyle = { display: 'grid', gap: '12px' };
const confirmCancelStyle = { border: 'none', backgroundColor: 'transparent', color: '#66706b', borderRadius: '8px', padding: '10px 14px', cursor: 'pointer', fontWeight: 800, minHeight: '42px', width: '100%' };
const confirmLogoutStyle = { border: 'none', backgroundColor: '#ef4444', color: '#fff', borderRadius: '6px', padding: '12px 14px', cursor: 'pointer', fontWeight: 800, minHeight: '42px', width: '100%' };

export default AdminLayout;
