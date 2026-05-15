import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Play, WifiOff, X, XCircle } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';

const currentYear = new Date().getFullYear();
const toastDurationMs = 6000;

const suggestedOcrMode = (year) => {
    const numericYear = Number(year);
    if (numericYear >= 1964 && numericYear <= 2002) {
        return 'auto';
    }
    return 'off';
};

const buildToastMessage = (result) => {
    const issueCode = result.issue_code || `${result.language?.toUpperCase() || 'FR'}${result.year}`;
    const count = result.parsed_record_count || 0;
    const metadata = result.metadata || {};
    const fetchStatus = metadata.fetch?.issue_status;
    const discoveryStatus = metadata.discovery?.status;
    const networkStatuses = ['ssl_error', 'timeout', 'network_error', 'server_error', 'unknown'];

    if (result.result === 'already_exists') {
        return `Journal ${issueCode} déjà présent, aucun doublon créé.`;
    }

    if (result.result === 'downloaded' && result.status === 'success') {
        return `Journal ${issueCode} importé avec succès, ${count} textes analysés.`;
    }

    if (result.result === 'downloaded' && result.status === 'partial') {
        return `Journal ${issueCode} importé partiellement, ${count} textes analysés.`;
    }

    if (result.result === 'missing') {
        return `Le journal ${issueCode} est introuvable.`;
    }

    if (networkStatuses.includes(fetchStatus) || networkStatuses.includes(discoveryStatus) || result.status === 'unknown') {
        return `Impossible de vérifier ou télécharger ${issueCode} à cause d'une erreur réseau ou SSL.`;
    }

    return result.error_message || `L'import du journal ${issueCode} a échoué.`;
};

const AdminScraper = () => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [toast, setToast] = useState(null);
    const [lastRun, setLastRun] = useState(null);
    const [runs, setRuns] = useState([]);
    const [selectedRun, setSelectedRun] = useState(null);
    const [formError, setFormError] = useState('');
    const [filters, setFilters] = useState({ year: '', status: '', result: '', language: '', issue_number: '', mode: 'manual' });
    const [form, setForm] = useState({
        year: currentYear,
        language: 'fr',
        issue_number: '',
        ocr_mode: suggestedOcrMode(currentYear),
    });

    const issuePreview = useMemo(() => {
        const year = String(form.year || '').trim();
        const issueNumber = String(form.issue_number || '').trim();
        if (!/^\d{4}$/.test(year)) {
            return "L'année doit contenir 4 chiffres";
        }
        if (!issueNumber) {
            return 'Le dernier numéro sera détecté automatiquement';
        }
        if (!/^\d{1,3}$/.test(issueNumber) || Number(issueNumber) < 1 || Number(issueNumber) > 200) {
            return 'Numéro invalide : utilisez une valeur de 1 à 200';
        }
        const prefix = form.language === 'fr' ? 'F' : 'A';
        return `${prefix}${year}${String(Number(issueNumber)).padStart(3, '0')}`;
    }, [form]);

    const updateField = (field, value) => {
        setFormError('');
        setForm((previous) => {
            const next = { ...previous, [field]: value };
            if (field === 'year') {
                next.ocr_mode = suggestedOcrMode(value);
            }
            return next;
        });
    };

    const openModal = () => {
        setToast(null);
        setIsModalOpen(true);
    };

    const cancelImportModal = () => {
        if (isSubmitting) {
            setToast({
                status: 'warning',
                icon: 'warning',
                message: "L'import est déjà lancé. La fenêtre restera ouverte jusqu'à la réponse du serveur.",
                auto_dismiss_ms: toastDurationMs,
                progress_ms: toastDurationMs,
                metadata: {},
            });
            window.setTimeout(() => setToast(null), toastDurationMs);
            return;
        }
        setIsModalOpen(false);
    };

    const loadRuns = async (nextFilters = filters) => {
        const params = Object.fromEntries(Object.entries(nextFilters).filter(([, value]) => value !== ''));
        const response = await axiosInstance.get('admin/scraper/runs/', { params });
        setRuns(response.data.results || []);
    };

    useEffect(() => {
        loadRuns().catch(() => setRuns([]));
        // The initial load intentionally runs once; filters call loadRuns through updateFilter.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const updateFilter = (field, value) => {
        const next = { ...filters, [field]: value };
        setFilters(next);
        loadRuns(next).catch(() => setRuns([]));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setIsSubmitting(true);
        setToast(null);
        setFormError('');

        const yearText = String(form.year || '').trim();
        const issueText = String(form.issue_number || '').trim();
        if (!/^\d{4}$/.test(yearText)) {
            setFormError("L'année doit contenir exactement 4 chiffres.");
            setIsSubmitting(false);
            return;
        }
        if (issueText && (!/^\d{1,3}$/.test(issueText) || Number(issueText) < 1 || Number(issueText) > 200)) {
            setFormError("Le numéro du journal doit être compris entre 1 et 200, sans format non autorisé.");
            setIsSubmitting(false);
            return;
        }

        const payload = {
            year: Number(yearText),
            language: form.language,
            issue_number: issueText ? Number(issueText) : null,
            ocr_mode: form.ocr_mode,
        };

        try {
            const response = await axiosInstance.post('admin/scraper/run/', payload);
            setLastRun(response.data);
            await loadRuns();
            setToast(response.data.toast || {
                status: response.data.status === 'success' ? 'success' : response.data.status,
                icon: response.data.status === 'success' ? 'success' : 'warning',
                message: buildToastMessage(response.data),
                auto_dismiss_ms: toastDurationMs,
                progress_ms: toastDurationMs,
                metadata: response.data,
            });
            window.setTimeout(() => setToast(null), response.data.toast?.auto_dismiss_ms || toastDurationMs);
            setIsModalOpen(false);
        } catch (error) {
            const message = error.response?.data?.detail || error.response?.data?.error || "La demande d'import a échoué.";
            setToast({
                status: 'error',
                icon: 'error',
                message,
                auto_dismiss_ms: toastDurationMs,
                progress_ms: toastDurationMs,
                metadata: {},
            });
            window.setTimeout(() => setToast(null), toastDurationMs);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div>
            <style>
                {scraperCss}
            </style>
            {toast && (
                <ImportToast toast={toast} onClose={() => setToast(null)} />
            )}

            <div style={headerStyle}>
                <h2 style={{ color: '#243447', margin: 0 }}>Veille & Scraping</h2>
                <button type="button" className="scraper-btn scraper-btn-primary" style={btnActionStyle} onClick={openModal}>
                    <Play size={16} /> Lancer le scraper
                </button>
            </div>

            <div style={panelStyle}>
                <h4 style={panelTitleStyle}>Derniers imports</h4>
                {lastRun ? (
                    <div style={runGridStyle}>
                        <RunMetric label="Statut" value={lastRun.status} />
                        <RunMetric label="Résultat" value={lastRun.result} />
                        <RunMetric label="Journal" value={lastRun.issue_code || 'latest'} />
                        <RunMetric label="Textes parsés" value={lastRun.parsed_record_count} />
                    </div>
                ) : (
                    <p style={emptyStyle}>Aucun import lancé dans cette session.</p>
                )}
                <div style={filterBarStyle}>
                    <input style={filterInputStyle} placeholder="Année" value={filters.year} onChange={(e) => updateFilter('year', e.target.value)} />
                    <select style={filterInputStyle} value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
                        <option value="">Tous statuts</option>
                        <option value="success">success</option>
                        <option value="partial">partial</option>
                        <option value="failed">failed</option>
                        <option value="unknown">unknown</option>
                    </select>
                    <select style={filterInputStyle} value={filters.result} onChange={(e) => updateFilter('result', e.target.value)}>
                        <option value="">Tous résultats</option>
                        <option value="downloaded">downloaded</option>
                        <option value="already_exists">already_exists</option>
                        <option value="missing">missing</option>
                        <option value="ssl_error">ssl_error</option>
                        <option value="network_error">network_error</option>
                    </select>
                    <select style={filterInputStyle} value={filters.language} onChange={(e) => updateFilter('language', e.target.value)}>
                        <option value="">Toutes langues</option>
                        <option value="fr">fr</option>
                        <option value="ar">ar</option>
                    </select>
                    <input style={filterInputStyle} placeholder="Numéro" value={filters.issue_number} onChange={(e) => updateFilter('issue_number', e.target.value)} />
                </div>
                <div className="scraper-table-wrap">
                    <table style={tableStyle} className="scraper-table">
                    <thead>
                        <tr>
                            <th style={thStyle}>Journal</th>
                            <th style={thStyle}>Langue</th>
                            <th style={thStyle}>Statut</th>
                            <th style={thStyle}>Textes</th>
                            <th style={thStyle}>Téléchargement</th>
                            <th style={thStyle}>Erreur</th>
                            <th style={thStyle}>Démarré</th>
                            <th style={thStyle}>Terminé</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {runs.length === 0 ? (
                            <tr><td colSpan="9" style={emptyCellStyle}>Aucun import ne correspond aux filtres.</td></tr>
                        ) : runs.map((run) => (
                            <tr key={run.id}>
                                <td style={tdStyle} data-label="Journal">{run.journal_year}/{run.journal_number || '-'}</td>
                                <td style={tdStyle} data-label="Langue" className="scraper-secondary">{run.language}</td>
                                <td style={tdStyle} data-label="Statut">{run.status} · {run.result}</td>
                                <td style={tdStyle} data-label="Textes">{run.parsed_record_count ?? '-'}</td>
                                <td style={tdStyle} data-label="Téléchargement" className="scraper-secondary">{run.downloaded ? 'téléchargé' : run.already_exists ? 'déjà présent' : '-'}</td>
                                <td style={tdStyle} data-label="Erreur" className="scraper-secondary">{run.error_type || '-'}</td>
                                <td style={tdStyle} data-label="Démarré">{run.started_at ? new Date(run.started_at).toLocaleString('fr-FR') : '-'}</td>
                                <td style={tdStyle} data-label="Terminé" className="scraper-secondary">{run.finished_at ? new Date(run.finished_at).toLocaleString('fr-FR') : '-'}</td>
                                <td style={{ ...tdStyle, textAlign: 'right' }} data-label="Actions">
                                    <button type="button" className="scraper-btn scraper-btn-info" style={detailsButtonStyle} onClick={() => setSelectedRun(run)}>
                                        <Eye size={14} /> Voir détails
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    </table>
                </div>
            </div>

            {isModalOpen && (
                <div style={modalBackdropStyle} onMouseDown={cancelImportModal}>
                    <div style={modalStyle} onMouseDown={(event) => event.stopPropagation()}>
                        <div style={modalHeaderStyle}>
                            <h3 style={{ margin: 0, color: '#243447' }}>Importer un journal</h3>
                            <button type="button" style={closeButtonStyle} onClick={cancelImportModal}>
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div style={formGridStyle}>
                                <label style={labelStyle}>
                                    Année
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength="4"
                                        value={form.year}
                                        onChange={(event) => updateField('year', event.target.value.replace(/\D/g, '').slice(0, 4))}
                                        style={inputStyle}
                                        required
                                    />
                                </label>

                                <label style={labelStyle}>
                                    Langue
                                    <select
                                        value={form.language}
                                        onChange={(event) => updateField('language', event.target.value)}
                                        style={inputStyle}
                                    >
                                        <option value="fr">fr</option>
                                        <option value="ar">ar</option>
                                    </select>
                                </label>

                                <label style={labelStyle}>
                                    Numéro
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength="3"
                                        value={form.issue_number}
                                        onChange={(event) => updateField('issue_number', event.target.value.replace(/\D/g, '').slice(0, 3))}
                                        placeholder="optionnel"
                                        style={inputStyle}
                                    />
                                </label>

                                <label style={labelStyle}>
                                    OCR
                                    <select
                                        value={form.ocr_mode}
                                        onChange={(event) => updateField('ocr_mode', event.target.value)}
                                        style={inputStyle}
                                    >
                                        <option value="auto">ocr(auto)</option>
                                        <option value="off">ocr(off)</option>
                                    </select>
                                </label>
                            </div>

                            <div style={previewStyle}>{issuePreview}</div>
                            {formError && <div style={formErrorStyle}>{formError}</div>}

                            <div style={actionsStyle}>
                                <button type="button" className="scraper-btn scraper-btn-neutral" style={secondaryButtonStyle} onClick={cancelImportModal}>
                                    Annuler
                                </button>
                                <button type="submit" className="scraper-btn scraper-btn-primary" style={btnActionStyle} disabled={isSubmitting}>
                                    {isSubmitting ? 'Import en cours...' : 'Importer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {selectedRun && (
                <div style={modalBackdropStyle} onMouseDown={() => setSelectedRun(null)}>
                    <div style={modalStyle} onMouseDown={(event) => event.stopPropagation()}>
                        <div style={modalHeaderStyle}>
                            <h3 style={{ margin: 0, color: '#243447' }}>Détails de l'import</h3>
                            <button type="button" style={closeButtonStyle} onClick={() => setSelectedRun(null)}>×</button>
                        </div>
                        <div style={runDetailGridStyle}>
                            <RunMetric label="Journal" value={`${selectedRun.journal_year}/${selectedRun.journal_number || '-'}`} />
                            <RunMetric label="Langue" value={selectedRun.language} />
                            <RunMetric label="Statut" value={`${selectedRun.status} · ${selectedRun.result}`} />
                            <RunMetric label="Textes" value={selectedRun.parsed_record_count ?? '-'} />
                            <RunMetric label="Téléchargement" value={selectedRun.downloaded ? 'Téléchargé' : selectedRun.already_exists ? 'Déjà présent' : '-'} />
                            <RunMetric label="Erreur" value={selectedRun.error_type || selectedRun.error_message || '-'} />
                            <RunMetric label="Démarré" value={selectedRun.started_at ? new Date(selectedRun.started_at).toLocaleString('fr-FR') : '-'} />
                            <RunMetric label="Terminé" value={selectedRun.finished_at ? new Date(selectedRun.finished_at).toLocaleString('fr-FR') : '-'} />
                        </div>
                        <div style={actionsStyle}>
                            <button type="button" className="scraper-btn scraper-btn-neutral" style={secondaryButtonStyle} onClick={() => setSelectedRun(null)}>Fermer</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const ImportToast = ({ toast, onClose }) => {
    const Icon = toast.icon === 'success'
        ? CheckCircle2
        : toast.icon === 'error'
            ? XCircle
            : toast.icon === 'network'
                ? WifiOff
                : AlertTriangle;
    const metadata = toast.metadata || {};

    return (
        <div style={{ ...toastStyle, ...toastVariantStyle(toast.status) }}>
            <div style={toastHeaderStyle}>
                <Icon size={20} />
                <strong style={toastMessageStyle}>{toast.message}</strong>
                <button type="button" style={toastCloseStyle} onClick={onClose} aria-label="Fermer la notification">
                    <X size={16} />
                </button>
            </div>
            <div style={toastMetaStyle}>
                <span>Année : {metadata.year || '-'}</span>
                <span>Numéro : {metadata.issue_number || '-'}</span>
                <span>Langue : {metadata.language || '-'}</span>
                <span>Statut : {metadata.status || '-'}</span>
                <span>Textes : {metadata.parsed_record_count ?? 0}</span>
            </div>
            {metadata.error_message && <div style={toastErrorStyle}>{metadata.error_message}</div>}
            <div style={toastProgressTrackStyle}>
                <div
                    style={{
                        ...toastProgressBarStyle,
                        animationDuration: `${toast.progress_ms || toastDurationMs}ms`,
                    }}
                />
            </div>
        </div>
    );
};

const RunMetric = ({ label, value }) => (
    <div style={metricStyle}>
        <span style={metricLabelStyle}>{label}</span>
        <strong style={metricValueStyle}>{value}</strong>
    </div>
);

const toastVariantStyle = (type) => {
    if (type === 'success') {
        return { backgroundColor: '#eaf7ef', borderColor: '#2eaf62', color: '#17643a' };
    }
    if (type === 'network') {
        return { backgroundColor: '#eef4ff', borderColor: '#6172f3', color: '#3538cd' };
    }
    if (type === 'warning' || type === 'unknown' || type === 'partial') {
        return { backgroundColor: '#fff7e6', borderColor: '#e6a23c', color: '#8a5a00' };
    }
    return { backgroundColor: '#fdecea', borderColor: '#d93025', color: '#8c1d18' };
};

const scraperCss = `
@keyframes regloToastShrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.scraper-btn {
    transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}
.scraper-btn:disabled { opacity: 0.7; cursor: not-allowed !important; }
.scraper-btn-primary:not(:disabled):hover { background-color: #1d5d95 !important; }
.scraper-btn-info:not(:disabled):hover { background-color: #eef6ff !important; border-color: #1d5d95 !important; color: #1d5d95 !important; }
.scraper-btn-neutral:not(:disabled):hover { background-color: #e9edf3 !important; border-color: #b8c1cc !important; }
@media (max-width: 760px) {
    .scraper-table-wrap { background: transparent; overflow: visible; }
    .scraper-table, .scraper-table tbody, .scraper-table tr, .scraper-table td { display: block !important; width: 100% !important; }
    .scraper-table thead { display: none !important; }
    .scraper-table tr { background: #fff; border: 1px solid #e5e9ef; border-radius: 8px; margin-bottom: 12px; overflow: hidden; }
    .scraper-table td { border-top: 1px solid #edf1f5 !important; text-align: left !important; padding: 12px 14px !important; }
    .scraper-table td:first-child { border-top: 0 !important; }
    .scraper-table td::before { content: attr(data-label); display: block; margin-bottom: 5px; color: #667085; font-size: 11px; font-weight: 800; text-transform: uppercase; }
    .scraper-table .scraper-secondary { display: none !important; }
}
@media (min-width: 761px) and (max-width: 1100px) {
    .scraper-table th,
    .scraper-table td { padding: 12px 10px !important; }
    .scraper-table th:nth-child(4),
    .scraper-table td:nth-child(4),
    .scraper-table th:nth-child(5),
    .scraper-table td:nth-child(5),
    .scraper-table th:nth-child(6),
    .scraper-table td:nth-child(6),
    .scraper-table th:nth-child(8),
    .scraper-table td:nth-child(8) { display: none; }
}
@media (min-width: 1101px) and (max-width: 1400px) {
    .scraper-table th:nth-child(4),
    .scraper-table td:nth-child(4),
    .scraper-table th:nth-child(5),
    .scraper-table td:nth-child(5),
    .scraper-table th:nth-child(6),
    .scraper-table td:nth-child(6),
    .scraper-table th:nth-child(8),
    .scraper-table td:nth-child(8) { display: none; }
}
`;

const headerStyle = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '14px',
    marginBottom: '30px',
};

const btnActionStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 18px',
    backgroundColor: '#246fb2',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: '700',
};

const panelStyle = {
    backgroundColor: 'white',
    borderRadius: '8px',
    boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
    overflow: 'hidden',
};
const panelTitleStyle = { padding: '18px 20px', margin: 0, borderBottom: '1px solid #eee' };
const emptyStyle = { padding: '20px', margin: 0, color: '#667085' };
const runGridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '1px',
    backgroundColor: '#eef2f6',
};
const filterBarStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
    gap: '10px',
    padding: '16px 20px',
    borderTop: '1px solid #edf1f5',
};
const filterInputStyle = {
    height: '38px',
    border: '1px solid #d8dee6',
    borderRadius: '6px',
    padding: '0 10px',
};
const tableStyle = { width: '100%', borderCollapse: 'collapse' };
const thStyle = { padding: '12px 14px', backgroundColor: '#f8fafc', color: '#667085', fontSize: '12px', textAlign: 'left', textTransform: 'uppercase' };
const tdStyle = { padding: '13px 14px', borderTop: '1px solid #edf1f5', color: '#243447', fontSize: '13px' };
const emptyCellStyle = { padding: '28px', color: '#667085', textAlign: 'center', borderTop: '1px solid #edf1f5' };
const metricStyle = { backgroundColor: 'white', padding: '18px 20px' };
const metricLabelStyle = { display: 'block', color: '#667085', fontSize: '12px', marginBottom: '6px' };
const metricValueStyle = { color: '#243447', fontSize: '16px' };
const toastStyle = {
    position: 'fixed',
    top: '22px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'min(460px, calc(100vw - 44px))',
    border: '1px solid',
    borderRadius: '6px',
    padding: '12px 14px 10px',
    boxShadow: '0 18px 40px rgba(15, 23, 42, 0.18)',
    zIndex: 1200,
    overflow: 'hidden',
};
const toastHeaderStyle = {
    display: 'grid',
    gridTemplateColumns: '20px 1fr 24px',
    gap: '10px',
    alignItems: 'start',
};
const toastMessageStyle = {
    fontSize: '14px',
    lineHeight: 1.35,
};
const toastCloseStyle = {
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
    padding: '2px',
};
const toastMetaStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '4px 12px',
    marginTop: '10px',
    fontSize: '12px',
    opacity: 0.9,
};
const toastErrorStyle = {
    marginTop: '8px',
    fontSize: '12px',
    fontWeight: 700,
};
const toastProgressTrackStyle = {
    height: '3px',
    backgroundColor: 'rgba(0,0,0,0.12)',
    borderRadius: '999px',
    marginTop: '10px',
    overflow: 'hidden',
};
const toastProgressBarStyle = {
    height: '100%',
    width: '100%',
    backgroundColor: 'currentColor',
    transformOrigin: 'left center',
    animationName: 'regloToastShrink',
    animationTimingFunction: 'linear',
    animationFillMode: 'forwards',
};
const modalBackdropStyle = {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '20px',
};
const modalStyle = {
    width: 'min(560px, 100%)',
    backgroundColor: 'white',
    borderRadius: '8px',
    boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
    padding: '22px',
};
const modalHeaderStyle = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '18px',
};
const closeButtonStyle = {
    border: 'none',
    backgroundColor: 'transparent',
    fontSize: '28px',
    lineHeight: 1,
    cursor: 'pointer',
    color: '#667085',
};
const formGridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '14px',
};
const labelStyle = {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    color: '#344054',
    fontWeight: '700',
    fontSize: '13px',
};
const inputStyle = {
    height: '40px',
    border: '1px solid #d0d5dd',
    borderRadius: '6px',
    padding: '0 10px',
    color: '#1d2939',
};
const previewStyle = {
    marginTop: '16px',
    padding: '10px 12px',
    backgroundColor: '#f6f8fb',
    borderRadius: '6px',
    color: '#475467',
    fontSize: '13px',
};
const formErrorStyle = {
    marginTop: '10px',
    padding: '10px 12px',
    backgroundColor: '#fff1f0',
    border: '1px solid #ffd2cc',
    color: '#b42318',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: '700',
};
const actionsStyle = {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '20px',
};
const secondaryButtonStyle = {
    padding: '10px 16px',
    backgroundColor: '#f2f4f7',
    color: '#344054',
    border: '1px solid #d0d5dd',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: '700',
};
const detailsButtonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    border: '1px solid #246fb2',
    color: '#246fb2',
    backgroundColor: '#fff',
    borderRadius: '6px',
    padding: '8px 10px',
    cursor: 'pointer',
    fontWeight: 700,
    minHeight: '36px',
};
const runDetailGridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1px', backgroundColor: '#eef2f6', borderRadius: '8px', overflow: 'hidden' };

export default AdminScraper;
