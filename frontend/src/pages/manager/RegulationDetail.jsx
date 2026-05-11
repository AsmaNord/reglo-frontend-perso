import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
// J'ai ajouté Share2, Printer, et FileDown
import { ArrowLeft, Search, AlertTriangle, UserPlus, Calendar, CheckCircle2, ShieldCheck, Share2, Printer, FileDown } from 'lucide-react';
import axiosInstance from '../../api/axiosConfig';
import './RegulationDetail.css';

import { PDFDownloadLink } from '@react-pdf/renderer';
import RegulationsPDF from '../../components/RegulationsPDF';

const RegulationDetail = () => {
    const { id } = useParams();
    const userRole = localStorage.getItem('user_role');
    const [searchTerm, setSearchTerm] = useState("");
    const [filterCritique, setFilterCritique] = useState(false);
    const [legalText, setLegalText] = useState(null);
    const [collaborators, setCollaborators] = useState([]);
    const [assignments, setAssignments] = useState({});
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchDetail = async () => {
            try {
                const response = await axiosInstance.get(`manager/legal-texts/${id}/`);
                setLegalText(response.data);
                setCollaborators(response.data.collaborators || []);
            } catch (error) {
                console.error("Erreur chargement détail texte:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchDetail();
    }, [id]);

    const buildSections = () => {
        if (!legalText) return [];

        if (legalText.sections && legalText.sections.length > 0) {
            return legalText.sections.map(s => ({
                id: s.id,
                title: s.title,
                content: s.content,
                isDbSection: true
            }));
        }

        const raw = legalText.content || legalText.raw_text || "";
        const chunks = raw
            .split(/\n(?=Art\.|Article|ARTICLE|Art )/g)
            .map(chunk => chunk.trim())
            .filter(Boolean);
        const source = chunks.length ? chunks : [raw || legalText.title || ""];
        return source.map((content, index) => ({
            id: `temp-${index + 1}`,
            title: content.match(/^(.*?)(?:\n|$)/)?.[1]?.slice(0, 90) || `Section ${index + 1}`,
            content,
            isDbSection: false
        }));
    };

    const sections = buildSections();

    const matchedDomainLabels = (legalText?.matched_domains || []).map(domain =>
        typeof domain === 'string' ? domain : domain.label
    ).filter(Boolean);

    const isCritical = (text) => {
        if (!text) return false;
        const keywords = ['amende', 'sanction', 'délai', 'prison', 'interdiction', 'obligatoire'];
        return keywords.some(word => text.toLowerCase().includes(word));
    };

    const filteredSections = sections.filter(s => {
        const matchSearch = s.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.title.toLowerCase().includes(searchTerm.toLowerCase());
        const matchCritique = filterCritique ? isCritical(s.content) : true;
        return matchSearch && matchCritique;
    });

    const handleAssignmentChange = (sectionId, key, value) => {
        setAssignments(prev => ({
            ...prev,
            [sectionId]: {
                ...(prev[sectionId] || {}),
                [key]: value,
            },
        }));
    };

    const handleAssign = async (section) => {
        const assignment = assignments[section.id] || {};
        if (!assignment.assigned_to) {
            setError("Choisissez un collaborateur avant de confirmer.");
            return;
        }
        if (!assignment.due_date) {
            setError("Choisissez une échéance avant de confirmer.");
            return;
        }
        try {
            setError('');
            setMessage('');

            const payload = {
                assigned_to: assignment.assigned_to,
                due_date: assignment.due_date,
                title: section.title,
                description: section.content,
            };

            if (section.isDbSection) {
                payload.section = section.id;
            }

            await axiosInstance.post(`manager/legal-texts/${id}/assign/`, payload);

            handleAssignmentChange(section.id, "done", true);
            setMessage("Tâche assignée avec succès.");
        } catch (error) {
            console.error("Erreur assignation tâche:", error);
            setError(error.response?.data?.detail || error.response?.data?.due_date || "Assignation impossible.");
        }
    };

    if (loading) {
        return <div className="detail-container"><p>Chargement du texte réglementaire...</p></div>;
    }

    if (!legalText) {
        return <div className="detail-container"><p>Texte réglementaire introuvable.</p></div>;
    }

    return (
        <motion.div
            className="detail-container"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
        >
            <div className="detail-nav">
                <button className="back-btn" onClick={() => window.history.back()}>
                    <ArrowLeft size={18} /> Retour au flux
                </button>
                {legalText.is_reglo_verified && (
                    <div className="doc-badge">
                        <ShieldCheck size={16} /> Document vérifié par REGLO
                    </div>
                )}
            </div>

            <header className="detail-header">
                <div className="header-info">
                    <h1>{legalText.title || legalText.normalized_title}</h1>
                    <p>
                        Journal Officiel n° {legalText.journal_number || "-"} / {legalText.journal_year || "-"} • Publié le {legalText.publication_date || legalText.text_date || "-"}
                        <br />
                        {legalText.nature || "Nature non renseignée"} • {legalText.institution || "Institution non renseignée"} • Réf. {legalText.text_reference || "-"}
                        <br />
                        Pages {legalText.page_start || "-"}{legalText.page_end ? `-${legalText.page_end}` : ""}
                    </p>
                    <p><strong>Domaines associés :</strong> {matchedDomainLabels.join(", ") || "-"}</p>
                </div>

                {/* Actions Rapides */}
                <div className="header-quick-actions">
                    <button onClick={() => window.print()} title="Imprimer">
                        <Printer size={18} />
                    </button>
                    <PDFDownloadLink
                        document={<RegulationsPDF data={legalText} sections={sections} />}
                        fileName={`Reglo_${legalText.id || 'document'}.pdf`}
                        className="pdf-download-btn"
                        title="Télécharger en PDF"
                    >
                        {({ loading }) => (
                            <>
                                <FileDown size={18} />
                                <span>{loading ? "..." : "PDF"}</span>
                            </>
                        )}
                    </PDFDownloadLink>
                </div>
            </header>

            {message && <p className="success-message">{message}</p>}
            {error && <p className="error-message">{error}</p>}

            {/* --- AMÉLIORATION 2 : Barre d'analyse unifiée --- */}
            <div className="analysis-section-container">
                <h3 className="analysis-title">Analyser les sections</h3>
                <div className="analysis-toolbar unified"> {/* Ajout de la classe unified */}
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
            </div>
            {/* ----------------------------------------------- */}

            <div className="sections-list">
                <AnimatePresence>
                    {filteredSections.map((section) => {
                        const isAlreadyAssigned = legalText.assigned_section_ids?.includes(section.id) || (assignments[section.id] || {}).done;

                        return (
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

                                {userRole === 'MANAGER' && (
                                    <div className="assign-footer">
                                        {isAlreadyAssigned ? (
                                            <div className="assigned-badge" style={{ color: '#27ae60', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold' }}>
                                                <CheckCircle2 size={20} />
                                                Section déjà assignée à un analyste
                                            </div>
                                        ) : collaborators.filter(c => c.role === 'ANALYSTE').length > 0 ? (
                                            // --- AMÉLIORATION 3 : Champs d'assignation épurés ---
                                            <>
                                                <div className="assign-field">
                                                    <label>Responsable</label> {/* Icône retirée */}
                                                    <select
                                                        value={(assignments[section.id] || {}).assigned_to || ""}
                                                        onChange={(e) => handleAssignmentChange(section.id, "assigned_to", e.target.value)}
                                                    >
                                                        <option value="">Assigner à...</option>
                                                        {collaborators
                                                            .filter(user => user.role === 'ANALYSTE')
                                                            .map(user => (
                                                                <option key={user.id} value={user.id}>
                                                                    {user.full_name || user.email}
                                                                </option>
                                                            ))
                                                        }
                                                    </select>
                                                </div>

                                                <div className="assign-field">
                                                    <label>Échéance</label> {/* Icône retirée */}
                                                    <input
                                                        type="date"
                                                        value={(assignments[section.id] || {}).due_date || ""}
                                                        onChange={(e) => handleAssignmentChange(section.id, "due_date", e.target.value)}
                                                    />
                                                </div>

                                                <button className="confirm-btn" onClick={() => handleAssign(section)}>
                                                    <CheckCircle2 size={18} /> Confirmer
                                                </button>
                                            </>
                                            // ----------------------------------------------------
                                        ) : (
                                            <div className="no-analyst-warning">
                                                <AlertTriangle size={18} />
                                                <span>Aucun analyste disponible.</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </motion.div>
    );
};

export default RegulationDetail;