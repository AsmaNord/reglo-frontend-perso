import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { FileText, Eye, Archive, Calendar, Tag, Search, HelpCircle, Send, X } from 'lucide-react';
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
    const [noDomains, setNoDomains] = useState(null);
    const [domainRequestOpen, setDomainRequestOpen] = useState(false);
    const [requestDomainIds, setRequestDomainIds] = useState([]);
    const [requestMessage, setRequestMessage] = useState('');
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
                setNoDomains(response.data.no_assigned_domains ? response.data : null);
            } catch (error) {
                console.error("Erreur lors de la récupération des textes:", error);
                setError(error.response?.data?.detail || "Erreur lors du chargement du flux réglementaire.");
            } finally {
                setLoading(false);
            }
        };
        fetchRegs();
    }, [statusFilter, domainFilter, searchParams]);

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

    const displayTitle = (reg) => reg.title || reg.normalized_title || reg.nature || 'Texte réglementaire';
    const displaySubtitle = (reg) => {
        const title = displayTitle(reg);
        return [reg.nature, reg.text_reference, reg.institution]
            .filter(Boolean)
            .filter(item => item !== title)
            .join(' • ');
    };

    const toggleRequestDomain = (domainId) => {
        setRequestDomainIds(prev => prev.includes(domainId)
            ? prev.filter(id => id !== domainId)
            : [...prev, domainId]
        );
    };

    const submitDomainRequest = async () => {
        try {
            const response = await axiosInstance.post('manager/domain-requests/', { company_domain_ids: requestDomainIds });
            const detail = response.data?.detail || "Votre demande a été envoyée. Veuillez attendre l'approbation de votre manager.";
            setRequestMessage('');
            setNoDomains(prev => prev ? {
                ...prev,
                message: detail,
                domain_request_status: response.data?.domain_request_status || 'PENDING',
                domain_request_attempts: response.data?.domain_request_attempts || prev.domain_request_attempts || 1,
                can_request_domains: false,
            } : prev);
            setDomainRequestOpen(false);
            setRequestDomainIds([]);
        } catch (err) {
            setRequestMessage(err.response?.data?.detail || err.response?.data?.company_domain_ids || "La demande n'a pas pu être envoyée.");
        }
    };

    const canRequestDomains = noDomains?.can_request_domains !== false
        && noDomains?.domain_request_status !== 'PENDING'
        && (noDomains?.domain_request_attempts || 0) < 2;
    const noDomainsStatus = noDomains?.domain_request_status || 'NONE';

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
        <Motion.div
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

                        <form className="search-wrapper" onSubmit={handleSearchSubmit} style={{ position: 'relative' }}>
                            <Search size={16} className="search-icon" />
                            <input 
                                type="search" 
                                placeholder="Rechercher pertinente" 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ paddingRight: '40px' }}
                            />
                            
                            {/* Structure Tooltip pour la page Liste */}
                            <div className="list-search-tooltip-container" style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', zIndex: 99 }}>
                                <HelpCircle size={16} className="list-tooltip-icon" style={{ color: '#9ca3af', cursor: 'pointer' }} />
                                <div className="list-tooltip-text">
                                    Filtre les décrets pertinents par rapport aux domaines d'activité de votre entreprise.
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            {error && <p className="error-message">{error}</p>}
            {requestMessage && <p className="success-message">{requestMessage}</p>}

            {noDomains && (
                <div className={`no-domain-panel status-${noDomainsStatus.toLowerCase()}`}>
                    <p>{noDomains.message || "Aucun domaine ne vous est assigné. Contactez votre manager pour accéder à votre veille réglementaire."}</p>
                    {noDomainsStatus === 'REFUSED' && (noDomains.domain_request_attempts || 0) >= 2 && (
                        <a className="admin-contact-link" href="mailto:reglo.org@gmail.com">
                            Contacter l'administration REGLO
                        </a>
                    )}
                    {canRequestDomains && (
                        <button type="button" className="btn-request-domains" onClick={() => setDomainRequestOpen(true)}>
                            <Send size={16} /> {noDomainsStatus === 'REFUSED' ? 'Envoyer une nouvelle demande' : 'Demander des domaines'}
                        </button>
                    )}
                </div>
            )}

            {!noDomains && <div className={`reg-table-wrapper ${loading ? 'is-loading' : ''}`}>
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
                                <Motion.tr
                                    key={reg.id}
                                    className={highlightedIds.has(reg.legal_text_id) || highlightedIds.has(reg.match_id) ? 'reg-row-highlight' : ''}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    layout
                                >
                                    <td data-label="Statut">
                                        <span className={`status-badge ${reg.status.toLowerCase()}`}>
                                            {reg.status === 'NEW' ? 'Nouveau' : reg.status === 'READ' ? 'Lu' : 'Archivé'}
                                        </span>
                                    </td>
                                    <td className="title-cell" data-label="Titre">
                                        <div className="doc-info">
                                            <FileText className="doc-icon" />
                                            <div className="text-wrapper">
                                                <h3 className="doc-type">{displayTitle(reg)}</h3>
                                                <p className="doc-content">
                                                    {displaySubtitle(reg)}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td data-label="Domaine">
                                        <div className="tag-sector">
                                            <Tag size={12} /> {formatLabel(reg.sector || (reg.matched_domains || [])[0])}
                                        </div>
                                    </td>
                                    <td data-label="Date">
                                        <div className="date-cell">
                                            <Calendar size={14} /> {reg.publication_date || reg.text_date || "-"}
                                        </div>
                                    </td>
                                    <td className="text-right" data-label="Actions">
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
                                </Motion.tr>
                            ))}
                        </AnimatePresence>
                    </tbody>
                </table>
            </div>}

            {domainRequestOpen && (
                <div className="domain-request-backdrop">
                    <div className="domain-request-modal">
                        <button type="button" className="modal-close-btn" onClick={() => setDomainRequestOpen(false)}>
                            <X size={18} />
                        </button>
                        <h3>Demander des domaines</h3>
                        <p>Sélectionnez les domaines nécessaires pour votre veille réglementaire.</p>
                        <div className="request-domain-grid">
                            {(noDomains?.available_company_domains || []).map(domain => (
                                <button
                                    type="button"
                                    key={domain.id}
                                    className={`request-domain-chip ${requestDomainIds.includes(domain.id) ? 'active' : ''}`}
                                    onClick={() => toggleRequestDomain(domain.id)}
                                >
                                    {domain.label}
                                </button>
                            ))}
                        </div>
                        <div className="request-actions">
                            <button type="button" className="btn-cancel-request" onClick={() => setDomainRequestOpen(false)}>Annuler</button>
                            <button type="button" className="btn-request-domains" disabled={requestDomainIds.length === 0} onClick={submitDomainRequest}>
                                Envoyer la demande
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </Motion.div>
    );
};

export default RegulationList;