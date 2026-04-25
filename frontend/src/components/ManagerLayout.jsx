import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, FileText, CheckSquare, Users, LineChart, LogOut, Search, Bell } from 'lucide-react';
import './ManagerLayout.css';
import regloLogo from "../assets/regloLogo.png"

const ManagerLayout = ({ children }) => {
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = () => {
        localStorage.clear();
        navigate('/login');
    };

    const menuItems = [
        { path: '/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
        { path: '/manager/regulations', icon: <FileText size={20} />, label: 'Veille Réglementaire' },
        { path: '/manager/tasks', icon: <CheckSquare size={20} />, label: "Tâches d'équipe" },
        { path: '/manager/team', icon: <Users size={20} />, label: 'Mon Équipe' },
        { path: '/manager/performance', icon: <LineChart size={20} />, label: 'Performances' },
    ];

    return (
        <div className="manager-container">
            {/* Sidebar */}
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
                            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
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

            {/* Main Content */}
            < div className="main-wrapper" >
                <header className="main-header">
                    <div className="search-bar">
                        <Search size={18} />
                        <input type="text" placeholder="Recherche globale (lois, décrets...)" />
                    </div>
                    <div className="header-actions">
                        <button className="icon-btn"><Bell size={20} /></button>
                        <div className="user-profile">
                            <div className="avatar">A</div>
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