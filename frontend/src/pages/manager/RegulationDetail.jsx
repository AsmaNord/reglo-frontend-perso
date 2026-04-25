import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Search, AlertTriangle, UserPlus, Calendar, CheckCircle2, ShieldCheck } from 'lucide-react';
import './RegulationDetail.css';

const RegulationDetail = () => {
    const [searchTerm, setSearchTerm] = useState("");
    const [filterCritique, setFilterCritique] = useState(false);

    const [sections, setSections] = useState([
        { id: 101, title: "Article 1 - Objet", content: "Le présent décret fixe les conditions de sécurité des installations électriques.", isAssigned: false },
        { id: 102, title: "Article 2 - Sanctions", content: "Toute infraction sera punie d'une amende de 50 000 DA.", isAssigned: false },
        { id: 103, title: "Article 3 - Délais", content: "Les entreprises disposent d'un délai de 6 mois pour se mettre en conformité.", isAssigned: false },
        { id: 104, title: "Article 4 - Maintenance", content: "Un contrôle annuel est obligatoire pour tous les équipements.", isAssigned: false }
    ]);

    const isCritical = (text) => {
        const keywords = ['amende', 'sanction', 'délai', 'prison', 'interdiction', 'obligatoire'];
        return keywords.some(word => text.toLowerCase().includes(word));
    };

    const filteredSections = sections.filter(s => {
        const matchSearch = s.content.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            s.title.toLowerCase().includes(searchTerm.toLowerCase());
        const matchCritique = filterCritique ? isCritical(s.content) : true;
        return matchSearch && matchCritique;
    });

    return (
        <motion.div 
            className="detail-container"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
        >
            {/* Top Navigation */}
            <div className="detail-nav">
                <button className="back-btn" onClick={() => window.history.back()}>
                    <ArrowLeft size={18} /> Retour au flux
                </button>
                <div className="doc-badge">
                    <ShieldCheck size={16} /> Document Vérifié par REGLO
                </div>
            </div>

            <header className="detail-header">
                <div className="header-info">
                    <h1>Loi n° 24-05 : Sécurité Électrique</h1>
                    <p>Journal Officiel n° 42 • Publié le 10 Avril 2026</p>
                </div>
                <div className="header-stats">
                    <div className="stat-pill">{sections.length} Articles analysés</div>
                </div>
            </header>

            {/* Toolbar */}
            <div className="analysis-toolbar">
                <div className="search-box">
                    <Search size={18} />
                    <input 
                        type="text" 
                        placeholder="Rechercher un mot-clé dans les articles..." 
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                
                <button 
                    className={`filter-crit-btn ${filterCritique ? 'active' : ''}`}
                    onClick={() => setFilterCritique(!filterCritique)}
                >
                    <AlertTriangle size={18} />
                    {filterCritique ? "Alertes Critiques Uniquement" : "Toutes les sections"}
                </button>
            </div>

            {/* Sections Grid */}
            <div className="sections-list">
                <AnimatePresence>
                    {filteredSections.map((section) => (
                        <motion.div 
                            key={section.id}
                            className={`section-card ${isCritical(section.content) ? 'critical' : ''}`}
                            layout
                        >
                            <div className="section-card-header">
                                <h3>{section.title}</h3>
                                {isCritical(section.content) && (
                                    <span className="crit-label"><AlertTriangle size={14} /> CRITIQUE</span>
                                )}
                            </div>

                            <div className="section-body">
                                <p>{section.content}</p>
                            </div>

                            <div className="assign-footer">
                                <div className="assign-field">
                                    <label><UserPlus size={14} /> Responsable</label>
                                    <select>
                                        <option>Assigner à...</option>
                                        <option>Ahmed (Dpt Technique)</option>
                                        <option>Sara (Compliance)</option>
                                    </select>
                                </div>

                                <div className="assign-field">
                                    <label><Calendar size={14} /> Échéance</label>
                                    <input type="date" />
                                </div>

                                <button className="confirm-btn">
                                    <CheckCircle2 size={18} /> Confirmer
                                </button>
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </motion.div>
    );
};

export default RegulationDetail;