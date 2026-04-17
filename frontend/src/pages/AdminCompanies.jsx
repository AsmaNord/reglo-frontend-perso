import React, { useState } from 'react';

const AdminCompanies = () => {
    // Simulation des entreprises clientes
    const [companies] = useState([
        { id: 1, name: "Alma Produits", sector: "Industrie", manager: "Ahmed Z.", employees: 5, status: "Premium" },
        { id: 2, name: "BTP Oran Nord", sector: "Construction", manager: "Sonia M.", employees: 12, status: "Standard" },
        { id: 3, name: "TechSolutions", sector: "Services Numériques", manager: "Karim B.", employees: 2, status: "Essai" },
    ]);

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h2 style={{ color: '#2c3e50', margin: 0 }}>Gestion des Entreprises</h2>
                <button style={btnPrimaryStyle}>+ Ajouter une Entreprise</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                {companies.map(company => (
                    <div key={company.id} style={companyCardStyle}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <h3 style={{ margin: '0 0 10px 0', color: '#2c3e50' }}>{company.name}</h3>
                            <span style={statusBadge(company.status)}>{company.status}</span>
                        </div>
                        
                        <p style={infoTextStyle}><strong>Secteur :</strong> {company.sector}</p>
                        <p style={infoTextStyle}><strong>Manager :</strong> {company.manager}</p>
                        
                        <div style={dividerStyle}></div>
                        
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '13px', color: '#7f8c8d' }}>👥 {company.employees} Collaborateurs</span>
                            <button style={btnGhostStyle}>Voir détails</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

// --- STYLES ---
const btnPrimaryStyle = {
    padding: '10px 20px', backgroundColor: '#2ecc71', color: 'white',
    border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold'
};
const companyCardStyle = {
    backgroundColor: 'white', padding: '20px', borderRadius: '12px',
    boxShadow: '0 4px 6px rgba(0,0,0,0.05)', border: '1px solid #eee'
};
const infoTextStyle = { margin: '5px 0', fontSize: '14px', color: '#34495e' };
const dividerStyle = { height: '1px', backgroundColor: '#eee', margin: '15px 0' };
const btnGhostStyle = {
    backgroundColor: 'transparent', color: '#3498db', border: '1px solid #3498db',
    padding: '5px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px'
};
const statusBadge = (status) => ({
    fontSize: '10px', fontWeight: 'bold', padding: '3px 8px', borderRadius: '10px',
    backgroundColor: status === 'Premium' ? '#f1c40f' : '#ecf0f1',
    color: status === 'Premium' ? '#fff' : '#7f8c8d'
});

export default AdminCompanies;