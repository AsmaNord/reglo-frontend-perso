import React, { useState } from 'react';

const AdminScraper = () => {
    // Simulation des données récupérées par ton scraper
    const [scrapedTexts] = useState([
        { id: 1, title: "Nouvelle réforme fiscale 2026", source: "Journal ADP", date: "15/04/2026", category: "Fiscal", status: "Classifié" },
        { id: 2, title: "Décret sur le télétravail", source: "Journal ADP", date: "14/04/2026", category: "Social", status: "Classifié" },
        { id: 3, title: "Normes environnementales BTP", source: "Source externe B2B", date: "12/04/2026", category: "Environnement", status: "En attente" },
    ]);

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h2 style={{ color: '#2c3e50', margin: 0 }}>Veille & Scraping</h2>
                <button style={btnActionStyle}>Lancer le Scraper Manuellement</button>
            </div>

            {/* Section Sources */}
            <div style={{ marginBottom: '40px' }}>
                <h4 style={{ color: '#7f8c8d', marginBottom: '15px' }}>Sources de données</h4>
                <div style={{ display: 'flex', gap: '15px' }}>
                    <div style={sourceBadgeStyle}>
                        <span>🌐 Journal ADP</span>
                        <span style={statusOnlineStyle}>Actif</span>
                    </div>
                    <div style={sourceBadgeStyle}>
                        <span>🌐 Autre Source (Anticipation)</span>
                        <span style={{ ...statusOnlineStyle, backgroundColor: '#bdc3c7' }}>Inactif</span>
                    </div>
                </div>
            </div>

            {/* Tableau des derniers textes */}
            <div style={tableContainerStyle}>
                <h4 style={{ padding: '20px', margin: 0, borderBottom: '1px solid #eee' }}>Dernières publications récupérées</h4>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ backgroundColor: '#fcfcfc', textAlign: 'left', color: '#7f8c8d', fontSize: '13px' }}>
                            <th style={thStyle}>TITRE</th>
                            <th style={thStyle}>SOURCE</th>
                            <th style={thStyle}>DOMAINE</th>
                            <th style={thStyle}>DATE</th>
                            <th style={thStyle}>STATUT</th>
                        </tr>
                    </thead>
                    <tbody>
                        {scrapedTexts.map(text => (
                            <tr key={text.id} style={{ borderBottom: '1px solid #f1f1f1' }}>
                                <td style={tdStyle}>{text.title}</td>
                                <td style={tdStyle}><span style={tagStyle}>{text.source}</span></td>
                                <td style={tdStyle}>
                                    <select style={selectStyle} defaultValue={text.category}>
                                        <option value="Fiscal">Fiscal</option>
                                        <option value="Social">Social</option>
                                        <option value="Environnement">Environnement</option>
                                    </select>
                                </td>
                                <td style={tdStyle}>{text.date}</td>
                                <td style={tdStyle}>
                                    <span style={{ 
                                        color: text.status === 'Classifié' ? '#27ae60' : '#f39c12',
                                        fontSize: '12px', fontWeight: 'bold' 
                                    }}>● {text.status}</span>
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
const btnActionStyle = {
    padding: '10px 20px', backgroundColor: '#3498db', color: 'white',
    border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold'
};
const sourceBadgeStyle = {
    backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px',
    display: 'flex', gap: '15px', alignItems: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
};
const statusOnlineStyle = {
    fontSize: '10px', backgroundColor: '#2ecc71', color: 'white',
    padding: '2px 8px', borderRadius: '10px', fontWeight: 'bold'
};
const tableContainerStyle = { backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflow: 'hidden' };
const thStyle = { padding: '15px 20px', fontWeight: '600' };
const tdStyle = { padding: '15px 20px', fontSize: '14px', color: '#2c3e50' };
const tagStyle = { backgroundColor: '#f0f2f5', padding: '4px 8px', borderRadius: '4px', fontSize: '12px' };
const selectStyle = { border: '1px solid #ddd', borderRadius: '4px', padding: '4px' };

export default AdminScraper;