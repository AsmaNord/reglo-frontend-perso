import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Eye, Archive, Filter, Calendar, Tag } from 'lucide-react';
import axiosInstance from '../../api/axiosConfig'; // On utilise ton axiosConfig
import './RegulationList.css';

const RegulationList = () => {
    // 1. On commence avec une liste vide et un état de chargement
    const [regulations, setRegulations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('Tous');
    
    const navigate = useNavigate();
    const sectors = ['Tous', 'Industrie', 'Environnement', 'Santé'];

    // 2. Appeler Django au chargement du composant
    useEffect(() => {
        const fetchRegs = async () => {
            try {
                // On appelle l'URL que ton binôme a préparée dans views.py
                const response = await axiosInstance.get('regulatory/legal-texts/');
                setRegulations(response.data);
            } catch (error) {
                console.error("Erreur lors de la récupération des textes:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchRegs();
    }, []);

    // 3. Filtrage mis à jour pour utiliser 'sector' ou 'sector_key' de Django
    const filteredRegs = filter === 'Tous' 
        ? regulations 
        : regulations.filter(r => r.sector === filter || r.sector_key === filter);

    if (loading) {
        return (
            <div className="loading-container" style={{ padding: '2rem', textAlign: 'center' }}>
                <p>Chargement du flux réglementaire REGLO...</p>
            </div>
        );
    }

    return (
        <motion.div
            className="reg-list-container"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
        >
            <div className="list-header">
                <div>
                    <h2>Flux de Veille</h2>
                    <p>Dernières publications du Journal Officiel</p>
                </div>

                <div className="filter-group">
                    <Filter size={16} className="filter-icon" />
                    {sectors.map(s => (
                        <button
                            key={s}
                            className={`filter-tab ${filter === s ? 'active' : ''}`}
                            onClick={() => setFilter(s)}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </div>

            <div className="reg-table-wrapper">
                <table className="reg-table">
                    <thead>
                        <tr>
                            <th>Statut</th>
                            <th>Document</th>
                            <th>Secteur</th>
                            <th>Date de publication</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        <AnimatePresence>
                            {filteredRegs.map((reg) => (
                                <motion.tr
                                    key={reg.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    layout
                                >
                                    <td>
                                        {/* On utilise review_required pour définir le badge */}
                                        <span className={`status-badge ${reg.review_required ? 'nouveau' : 'lu'}`}>
                                            {reg.review_required ? 'À réviser' : 'Vérifié'}
                                        </span>
                                    </td>
                                    <td className="title-cell">
                                        <div className="doc-info">
                                            <FileText size={18} className="doc-icon" />
                                            {/* On affiche le titre brut ou normalisé venant du backend */}
                                            <span>{reg.title || reg.normalized_title}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="tag-sector">
                                            <Tag size={12} /> {reg.sector || "Non classé"}
                                        </div>
                                    </td>
                                    <td>
                                        <div className="date-cell">
                                            <Calendar size={14} /> {reg.publication_date || reg.text_date}
                                        </div>
                                    </td>
                                    <td className="text-right">
                                        <div className="action-btns">
                                            <button
                                                className="btn-icon view"
                                                title="Ouvrir"
                                                onClick={() => navigate(`/manager/regulations/${reg.id}`)}
                                            >
                                                <Eye size={18} />
                                            </button>
                                            <button className="btn-icon archive" title="Ignorer">
                                                <Archive size={18} />
                                            </button>
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                        </AnimatePresence>
                    </tbody>
                </table>
            </div>
        </motion.div>
    );
};

export default RegulationList;