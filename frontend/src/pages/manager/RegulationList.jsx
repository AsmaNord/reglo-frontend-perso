import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Eye, Archive, Calendar, Tag, Search } from 'lucide-react';
import axiosInstance from '../../api/axiosConfig'; 
import './RegulationList.css';

const RegulationList = () => {
    const [regulations, setRegulations] = useState([]);
    const [domainFilters, setDomainFilters] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [domainFilter, setDomainFilter] = useState('ALL');
    const [searchParams, setSearchParams] = useSearchParams();
    const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
    const [error, setError] = useState('');
    const highlightedIds = useMemo(() => new Set(
        (searchParams.get('highlight') || '')
            .split(',')
            .map((value) => Number(value))
            .filter(Boolean)
    ), [searchParams]);
    
    const navigate = useNavigate();

    const statusFilters = [
        { key: 'ALL', label: 'Tous' },
        { key: 'NEW', label: 'Nouveau' },
        { key: 'READ', label: 'Lu' },
        { key: 'ARCHIVED', label: 'Archivé' },
    ];

    // L'appel API écoute maintenant searchParams (mis à jour au 'Entrée') au lieu de searchTerm
    useEffect(() => {
        const fetchRegs = async () => {
            try {
                setLoading(true);
                setError('');
                const queryFromUrl = searchParams.get('q') || '';
                const params = { status: statusFilter };
                
                if (domainFilter !== 'ALL') params.company_domain = domainFilter;
                if (queryFromUrl.trim()) params.search = queryFromUrl.trim();
                
                const response = await axiosInstance.get('manager/legal-texts/', { params });
                setRegulations(response.data.results || []);
                setDomainFilters(response.data.filters || []);
            } catch (error) {
                console.error("Erreur lors de la récupération des textes:", error);
                setError(error.response?.data?.detail || "Erreur lors du chargement du flux réglementaire.");
            } finally {
                setLoading(false);
            }
        };
        fetchRegs();
    }, [statusFilter, domainFilter, searchParams]); // Changement ici : searchParams au lieu de searchTerm

    useEffect(() => {
        setSearchTerm(searchParams.get('q') || '');
    }, [searchParams]);

    const formatLabel = (value) => {
        if (typeof value === 'object' && value !== null) return value.label || value.key || "Non classé";
        if (!value) return "Non classé";
        return value
            .toLowerCase()
            .replaceAll('_', ' ')
            .replace(/\b\w/g, letter => letter.toUpperCase());
    };

    const handleArchive = async (matchId) => {
        if (!window.confirm("Archiver ce texte pour votre entreprise ?")) return;
        try {
            await axiosInstance.patch(`manager/legal-text-matches/${matchId}/archive/`);
            setRegulations(prev => statusFilter === 'ARCHIVED'
                ? prev.map(reg => reg.id === matchId ? { ...reg, status: 'ARCHIVED' } : reg)
                : prev.filter(reg => reg.id !== matchId)
            );
        } catch (error) {
            console.error("Erreur archivage texte:", error);
            setError(error.response?.data?.detail || "Archivage impossible.");
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        if (searchTerm.trim()) {
            setSearchParams({ q: searchTerm.trim() });
        } else {
            setSearchParams({});
        }
    };

    if (loading && regulations.length === 0) {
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
                    <div className="status-tabs">
                        {statusFilters.map(s => (
                            <button 
                                key={s.key} 
                                className={`tab ${statusFilter === s.key ? 'active' : ''}`}
                                onClick={() => setStatusFilter(s.key)}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>

                    <div className="search-and-select">
                        <select 
                            className="domain-select"
                            value={domainFilter}
                            onChange={(e) => setDomainFilter(e.target.value)}
                        >
                            <option value="ALL">Tous domaines</option>
                            {domainFilters.map(domain => (
                                <option key={domain.key} value={domain.key}>{domain.label}</option>
                            ))}
                        </select>

                        <form className="search-wrapper" onSubmit={handleSearchSubmit}>
                            <Search size={16} className="search-icon" />
                            <input 
                                type="search" 
                                placeholder="Chercher dans cette liste..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </form>
                    </div>
                </div>
            </div>

            {error && <p className="error-message">{error}</p>}

            <div className={`reg-table-wrapper ${loading ? 'is-loading' : ''}`}>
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
                            {regulations.map((reg) => (
                                <motion.tr
                                    key={reg.id}
                                    className={highlightedIds.has(reg.legal_text_id) || highlightedIds.has(reg.match_id) ? 'reg-row-highlight' : ''}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    layout
                                >
                                    <td>
                                        <span className={`status-badge ${reg.status.toLowerCase()}`}>
                                            {reg.status === 'NEW' ? 'Nouveau' : reg.status === 'READ' ? 'Lu' : 'Archivé'}
                                        </span>
                                    </td>
                                    <td className="title-cell">
                                        <div className="doc-info">
                                            <FileText className="doc-icon" />
                                            <div className="text-wrapper">
                                                <h3 className="doc-type">Décret exécutif</h3>
                                                <p className="doc-content">
                                                    {(reg.title || reg.normalized_title || "").replace(/^Décret exécutif /i, '')}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="tag-sector">
                                            <Tag size={12} /> {formatLabel(reg.sector || (reg.matched_domains || [])[0])}
                                        </div>
                                    </td>
                                    <td>
                                        <div className="date-cell">
                                            <Calendar size={14} /> {reg.publication_date || reg.text_date || "-"}
                                        </div>
                                    </td>
                                    <td className="text-right">
                                        <div className="action-btns">
                                            <button
                                                className="btn-icon view"
                                                title="Ouvrir"
                                                onClick={() => navigate(`/regulations/${reg.id}`)}
                                            >
                                                <Eye size={18} />
                                            </button>
                                            <button
                                                className="btn-icon archive"
                                                title="Archiver"
                                                onClick={() => handleArchive(reg.id)}
                                            >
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