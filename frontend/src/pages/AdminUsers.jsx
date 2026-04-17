import React, { useState } from 'react';

const AdminUsers = () => {
    // Simulation de la base de données globale des utilisateurs
    const [users] = useState([
        { id: 1, name: "Asma ELMOKRETAR", email: "asma@univ-oran.dz", role: "ADMIN", company: "Regolo Team", status: "Actif" },
        { id: 2, name: "Ahmed Ziri", email: "ahmed@almaproduits.com", role: "MANAGER", company: "Alma Produits", status: "Actif" },
        { id: 3, name: "Sami Ben", email: "sami@almaproduits.com", role: "COLLABORATEUR", company: "Alma Produits", status: "Actif" },
        { id: 4, name: "Karim Brahimi", email: "karim@btp-oran.dz", role: "MANAGER", company: "BTP Oran Nord", status: "Inactif" },
    ]);

    const [searchTerm, setSearchTerm] = useState("");

    // Logique de recherche simple pour l'ergonomie
    const filteredUsers = users.filter(user => 
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h2 style={{ color: '#2c3e50', margin: 0 }}>Annuaire des Utilisateurs</h2>
                <input 
                    type="text" 
                    placeholder="Rechercher un utilisateur..." 
                    style={searchBarStyle}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            <div style={tableContainerStyle}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={headerRowStyle}>
                            <th style={thStyle}>NOM / EMAIL</th>
                            <th style={thStyle}>RÔLE</th>
                            <th style={thStyle}>ENTREPRISE</th>
                            <th style={thStyle}>STATUT</th>
                            <th style={{ ...thStyle, textAlign: 'right', paddingRight: '20px' }}>ACTIONS</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredUsers.map(user => (
                            <tr key={user.id} style={rowStyle}>
                                <td style={tdStyle}>
                                    <div style={{ fontWeight: '600' }}>{user.name}</div>
                                    <div style={{ fontSize: '12px', color: '#7f8c8d' }}>{user.email}</div>
                                </td>
                                <td style={tdStyle}>
                                    <span style={roleBadgeStyle(user.role)}>{user.role}</span>
                                </td>
                                <td style={tdStyle}>{user.company}</td>
                                <td style={tdStyle}>
                                    <span style={{ color: user.status === 'Actif' ? '#27ae60' : '#e74c3c', fontWeight: 'bold', fontSize: '13px' }}>
                                        ● {user.status}
                                    </span>
                                </td>
                                <td style={{ ...tdStyle, textAlign: 'right', paddingRight: '20px' }}>
                                    <button style={btnActionStyle}>Modifier</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

// --- STYLES ---
const searchBarStyle = {
    padding: '10px 15px', borderRadius: '8px', border: '1px solid #ddd',
    width: '300px', outline: 'none', fontSize: '14px'
};
const tableContainerStyle = { backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflow: 'hidden' };
const headerRowStyle = { backgroundColor: '#fcfcfc', borderBottom: '1px solid #eee', textAlign: 'left' };
const thStyle = { padding: '15px 20px', fontSize: '12px', color: '#95a5a6', textTransform: 'uppercase' };
const tdStyle = { padding: '15px 20px', fontSize: '14px', borderBottom: '1px solid #f9f9f9' };
const rowStyle = { transition: 'background 0.2s' };
const btnActionStyle = { backgroundColor: 'transparent', color: '#3498db', border: '1px solid #3498db', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' };

const roleBadgeStyle = (role) => {
    const colors = {
        'ADMIN': { bg: '#e8f4fd', text: '#3498db' },
        'MANAGER': { bg: '#fff7e6', text: '#ffa940' },
        'COLLABORATEUR': { bg: '#f6ffed', text: '#52c41a' }
    };
    const style = colors[role] || { bg: '#f5f5f5', text: '#8c8c8c' };
    return {
        backgroundColor: style.bg, color: style.text,
        padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold'
    };
};

export default AdminUsers;