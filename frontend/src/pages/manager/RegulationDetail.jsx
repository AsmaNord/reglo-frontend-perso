import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Search, HelpCircle, AlertTriangle, UserPlus, Calendar, CheckCircle2, ShieldCheck, Share2, Printer, FileDown, X } from 'lucide-react';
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
    const [assigningSection, setAssigningSection] = useState(null);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (message || error) {
            const timer = setTimeout(() => {
                setMessage('');
                setError('');
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [message, error]);

    const fetchDetail = async ({ keepLoading = false } = {}) => {
        try {
            if (!keepLoading) setLoading(true);
            const response = await axiosInstance.get(`manager/legal-texts/${id}/`);
            setLegalText(response.data);
            setCollaborators(response.data.collaborators || []);
        } catch (error) {
            console.error("Erreur chargement détail texte:", error);
            setError("Chargement du détail impossible.");
        } finally {
            if (!keepLoading) setLoading(false);
        }
    };

    useEffect(() => {
        fetchDetail();
    }, [id]);

    const taskForSection = (section) => {
        const assignmentsBySection = legalText?.assignments_by_section || {};
        if (section.isDbSection) {
            return assignmentsBySection[String(section.id)] || null;
        }
        return assignmentsBySection.__record__ || null;
    };

    const assignmentLabel = (task) => {
        if (!task) return 'Non assigné';
        if (task.status === 'validated') return 'Validé / clôturé';
        if (task.status === 'completed') return 'Terminé';
        if (task.status === 'in_progress') return 'En cours';
        return `Assigné à: ${task.assigned_to_name || task.assigned_to_email || '-'}`;
    };

    const assignmentStateClass = (task) => {
        if (!task) return 'unassigned';
        if (task.status === 'validated') return 'validated';
        if (task.status === 'completed') return 'completed';
        if (task.status === 'in_progress') return 'in-progress';
        return 'assigned';
    };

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
            setAssigningSection(section.id);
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

            const response = await axiosInstance.post(`manager/legal-texts/${id}/assign/`, payload);

            handleAssignmentChange(section.id, "done", true);
            setLegalText(prev => {
                if (!prev) return prev;
                const key = section.isDbSection ? String(section.id) : "__record__";
                return {
                    ...prev,
                    tasks: [...(prev.tasks || []), response.data],
                    assigned_section_ids: section.isDbSection
                        ? [...(prev.assigned_section_ids || []), section.id]
                        : (prev.assigned_section_ids || []),
                    assignments_by_section: {
                        ...(prev.assignments_by_section || {}),
                        [key]: response.data,
                    },
                    assignment_summary: {
                        state: 'ASSIGNED',
                        label: `Assigné à: ${response.data.assigned_to_name || response.data.assigned_to_email || '-'}`,
                        assignees: [],
                    },
                };
            });
            setMessage("Tâche assignée avec succès.");
        } catch (error) {
            console.error("Erreur assignation tâche:", error);
            setError(error.response?.data?.detail || error.response?.data?.due_date || "Assignation impossible.");
        } finally {
            setAssigningSection(null);
        }
    };

    if (loading) {
        return <div className="detail-container"><p>Chargement du texte réglementaire...</p></div>;
    }

    if (!legalText) {
        return <div className="detail-container"><p>Texte réglementaire introuvable.</p></div>;
    }

    return (
        <Motion.div
            className="detail-container"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
        >
            <AnimatePresence>
                {message && (
                    <Motion.div 
                        className="toast-message success"
                        initial={{ opacity: 0, y: 50, x: '-50%' }}
                        animate={{ opacity: 1, y: 0, x: '-50%' }}
                        exit={{ opacity: 0, scale: 0.95, x: '-50%' }}
                    >
                        <CheckCircle2 size={18} />
                        <span>{message}</span>
                        <button onClick={() => setMessage('')}><X size={14} /></button>
                    </Motion.div>
                )}
                {error && (
                    <Motion.div 
                        className="toast-message error"
                        initial={{ opacity: 0, y: 50, x: '-50%' }}
                        animate={{ opacity: 1, y: 0, x: '-50%' }}
                        exit={{ opacity: 0, scale: 0.95, x: '-50%' }}
                    >
                        <AlertTriangle size={18} />
                        <span>{error}</span>
                        <button onClick={() => setError('')}><X size={14} /></button>
                    </Motion.div>
                )}
            </AnimatePresence>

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
                    <div className={`assignment-summary state-${(legalText.assignment_summary?.state || 'UNASSIGNED').toLowerCase()}`}>
                        <span>{legalText.assignment_summary?.label || 'Non assigné'}</span>
                        {legalText.assignment_summary?.auto_archive_message && (
                            <strong>{legalText.assignment_summary.auto_archive_message}</strong>
                        )}
                    </div>
                </div>

                <div className="header-quick-actions">
                    <button onClick={() => window.print()} title="Imprimer">
                        <Printer size={18} />
                        <span>Imprimer</span>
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

            <div className="analysis-section-container">
                <h3 className="analysis-title">Analyser les sections</h3>
                <div className="analysis-toolbar unified">
                    
                    {/* Structure de recherche modifiée avec Tooltip */}
                    <div className="search-box" style={{ position: 'relative' }}>
                        <Search size={18} />
                        <input
                            type="text"
                            placeholder="Rechercher dans les articles..."
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{ paddingRight: '40px' }}
                        />
                        
                        {/* Tooltip pour la recherche d'articles */}
                        <div className="article-search-tooltip-container" style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', zIndex: 99 }}>
                            <HelpCircle size={16} className="article-tooltip-icon" style={{ color: '#9ca3af', cursor: 'pointer' }} />
                            <div className="article-tooltip-text">
                                Filtre et recherche des termes ou mots-clés spécifiques au sein de chaque article de ce décret exécutif.
                            </div>
                        </div>
                    </div>

                    <div className="segmented-control">
                        <button 
                            className={`segment-btn ${!filterCritique ? 'active all' : ''}`}
                            onClick={() => setFilterCritique(false)}
                        >
                            Toutes
                        </button>
                        <button 
                            className={`segment-btn ${filterCritique ? 'active critical' : ''}`}
                            onClick={() => setFilterCritique(true)}
                        >
                            <AlertTriangle size={14} /> Critiques
                        </button>
                    </div>
                </div>
            </div>

            <div className="sections-list">
                <AnimatePresence>
                    {filteredSections.map((section) => {
                        const assignedTask = taskForSection(section);
                        const isAlreadyAssigned = Boolean(assignedTask) || legalText.assigned_section_ids?.includes(section.id) || (assignments[section.id] || {}).done;
                        const canAssign = collaborators.filter(c => c.role === 'ANALYSTE').length > 0;

                        return (
                            <Motion.div
                                key={section.id}
                                className={`section-card ${isCritical(section.content) ? 'critical' : ''}`}
                                layout
                            >
                                <div className="section-card-header">
                                    <h3>{section.title}</h3>
                                    <div className="section-badges">
                                        <span className={`assignment-chip ${assignmentStateClass(assignedTask)}`}>
                                            {assignmentLabel(assignedTask)}
                                        </span>
                                        {isCritical(section.content) && (
                                            <span className="crit-label"><AlertTriangle size={14} /> CRITIQUE</span>
                                        )}
                                    </div>
                                </div>

                                <div className="section-body">
                                    <p>{section.content}</p>
                                </div>

                                {userRole === 'MANAGER' && (
                                    <div className="assign-footer">
                                        {isAlreadyAssigned ? (
                                            <div className="assigned-badge">
                                                <CheckCircle2 size={20} />
                                                {assignmentLabel(assignedTask)}
                                            </div>
                                        ) : canAssign ? (
                                            <>
                                                <div className="assign-field">
                                                    <label>Responsable</label>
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
                                                    <label>Échéance</label>
                                                    <input
                                                        type="date"
                                                        value={(assignments[section.id] || {}).due_date || ""}
                                                        onChange={(e) => handleAssignmentChange(section.id, "due_date", e.target.value)}
                                                    />
                                                </div>

                                                <button className="confirm-btn" onClick={() => handleAssign(section)} disabled={assigningSection === section.id}>
                                                    <CheckCircle2 size={18} /> {assigningSection === section.id ? 'Assignation...' : 'Confirmer'}
                                                </button>
                                            </>
                                        ) : (
                                            <div className="no-analyst-warning">
                                                <AlertTriangle size={18} />
                                                <span>{legalText.assignment_domain_message || "Aucun analyste ne couvre ce domaine. Modifiez les domaines de votre équipe avant d'assigner cette tâche."}</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </Motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </Motion.div>
    );
};

export default RegulationDetail;