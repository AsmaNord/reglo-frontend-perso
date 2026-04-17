import React from 'react';
import { useNavigate, Link } from 'react-router-dom';

const AdminLayout = ({ children }) => {
    const navigate = useNavigate();
    const userRole = localStorage.getItem('user_role');

    const handleLogout = () => {
        localStorage.clear();
        navigate('/login');
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8f9fa' }}>
            {/* Sidebar */}
            <div style={{ width: '260px', backgroundColor: '#2c3e50', color: 'white', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '30px 20px', fontSize: '24px', fontWeight: 'bold', borderBottom: '1px solid #34495e' }}>
                    Reglo <span style={{ color: '#3498db', fontSize: '14px' }}>Admin</span>
                </div>
                
                <nav style={{ flex: 1, padding: '20px 0' }}>
                    <SidebarItem to="/admin/dashboard" label="Tableau de bord" icon="📊" />
                    <SidebarItem to="/admin/validation" label="Validations" icon="✔️" />
                    <SidebarItem to="/admin/scraper" label="Veille & Scraping" icon="🕵️" />
                    <SidebarItem to="/admin/companies" label="Entreprises" icon="🏢" />
                    <SidebarItem to="/admin/users" label="Utilisateurs" icon="👥" />
                </nav>

                <div style={{ padding: '20px', borderTop: '1px solid #34495e' }}>
                    <button onClick={handleLogout} style={logoutStyle}>Déconnexion</button>
                </div>
            </div>

            {/* Main Content Area */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                {/* Topbar */}
                <header style={{ height: '70px', backgroundColor: 'white', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 40px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <span style={{ fontWeight: '500' }}>Admin Reglo</span>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#3498db', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>A</div>
                    </div>
                </header>

                {/* Page Content */}
                <main style={{ padding: '40px', overflowY: 'auto' }}>
                    {children}
                </main>
            </div>
        </div>
    );
};

const SidebarItem = ({ to, label, icon }) => (
    <Link to={to} style={{ 
        display: 'flex', 
        alignItems: 'center', 
        padding: '12px 25px', 
        color: '#ecf0f1', 
        textDecoration: 'none',
        transition: 'background 0.3s'
    }} 
    onMouseEnter={(e) => e.target.style.backgroundColor = '#34495e'}
    onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}>
        <span style={{ marginRight: '15px' }}>{icon}</span>
        {label}
    </Link>
);

const logoutStyle = {
    width: '100%',
    padding: '10px',
    backgroundColor: '#e74c3c',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 'bold'
};

export default AdminLayout;