import React, { useEffect, useState } from 'react';
import { Building2, Eye, Search, UserRound, X } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';

const AdminCompanies = () => {
    const [companies, setCompanies] = useState([]);
    const [selectedCompany, setSelectedCompany] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        axiosInstance.get('core/admin/companies/')
            .then((response) => setCompanies(response.data || []))
            .catch((err) => setError(err.response?.data?.detail || 'Chargement des entreprises impossible.'))
            .finally(() => setLoading(false));
    }, []);

    const filteredCompanies = companies.filter((company) => {
        const query = searchTerm.toLowerCase();
        return [
            company.name,
            company.registration_number,
            company.manager?.name,
            company.manager?.email,
            company.payment_plan,
            verificationLabel(company.verification_status),
            ...(company.sectors || []).map((sector) => sector.name),
            ...(company.company_domains || []).map((domain) => domain.label),
        ]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query));
    });

    return (
        <div>
            <style>{responsiveTableCss}</style>
            <div style={headerStyle}>
                <h2 style={titleStyle}>Entreprises</h2>
                <label style={searchStyle}>
                    <Search size={16} />
                    <input
                        type="search"
                        value={searchTerm}
                        placeholder="Recherche"
                        onChange={(event) => setSearchTerm(event.target.value)}
                        style={searchInputStyle}
                    />
                </label>
            </div>

            {error && <p style={errorStyle}>{error}</p>}
            {loading ? (
                <p style={stateStyle}>Chargement des entreprises...</p>
            ) : (
                <div style={tableContainerStyle} className="admin-table-wrap">
                    <table style={tableStyle} className="admin-responsive-table">
                        <thead>
                            <tr style={headerRowStyle}>
                                <th style={thStyle}>Entreprise</th>
                                <th style={thStyle}>Secteurs</th>
                                <th style={thStyle}>Manager</th>
                                <th style={thStyle}>Collaborateurs actifs</th>
                                <th style={thStyle}>Plan</th>
                                <th style={thStyle}>Statut</th>
                                <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCompanies.length === 0 ? (
                                <tr><td colSpan="7" style={emptyCellStyle}>Aucune entreprise trouvée.</td></tr>
                            ) : filteredCompanies.map((company) => (
                                <tr key={company.id}>
                                    <td style={tdStyle} data-label="Entreprise"><span style={companyNameStyle}><Building2 size={16} /> {company.name}</span></td>
                                    <td style={tdStyle} data-label="Secteurs">{listNames(company.sectors, 'name')}</td>
                                    <td style={tdStyle} data-label="Manager">{company.manager?.name || '-'}</td>
                                    <td style={tdStyle} data-label="Collaborateurs actifs">{company.active_collaborator_count}</td>
                                    <td style={tdStyle} data-label="Plan">{company.payment_plan}</td>
                                    <td style={tdStyle} data-label="Statut"><span style={statusBadgeStyle(company.verification_status)}>{verificationLabel(company.verification_status)}</span></td>
                                    <td style={{ ...tdStyle, textAlign: 'right' }} data-label="Actions">
                                        <button type="button" className="admin-company-details-btn" style={ghostButtonStyle} onClick={() => setSelectedCompany(company)}>
                                            <Eye size={14} /> Voir détails
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {selectedCompany && (
                <div style={modalBackdropStyle}>
                    <div style={modalStyle}>
                        <div style={modalHeaderStyle}>
                            <h3 style={{ margin: 0 }}>Détails entreprise</h3>
                            <button type="button" className="admin-company-icon-btn" style={iconButtonStyle} onClick={() => setSelectedCompany(null)} aria-label="Fermer"><X size={18} /></button>
                        </div>
                        <div style={detailsGridStyle}>
                            <ReadOnlyDetail label="Nom de l'entreprise" value={selectedCompany.name || '-'} />
                            <ReadOnlyDetail label="Registre / identifiant" value={selectedCompany.registration_number || '-'} />
                            <ReadOnlyDetail label="Statut de vérification" value={verificationLabel(selectedCompany.verification_status)} />
                            <ReadOnlyDetail label="Plan" value={selectedCompany.payment_plan || '-'} />
                            <ReadOnlyDetail label="Secteurs" value={listNames(selectedCompany.sectors, 'name')} wide />
                            <ReadOnlyDetail label="Domaines de veille" value={listNames(selectedCompany.company_domains, 'label')} wide />
                        </div>

                        <section style={usersPanelStyle}>
                            <h4 style={usersTitleStyle}>Utilisateurs de cette entreprise</h4>
                            {(selectedCompany.users || []).length === 0 ? (
                                <p style={usersEmptyStyle}>Aucun utilisateur rattaché.</p>
                            ) : (
                                <div style={usersListStyle}>
                                    {selectedCompany.users.map((user) => (
                                        <div key={user.id} style={userItemStyle} className="company-user-row">
                                            <UserRound size={16} style={userIconStyle} className="company-user-icon" />
                                            <span className="company-user-initials">{userInitials(user)}</span>
                                            <div style={userNameCellStyle} className="company-user-identity">
                                                <strong style={userNameStyle}>{user.name || user.email || '-'}</strong>
                                                <span style={userEmailStyle}>{user.email}</span>
                                            </div>
                                            <span style={userRoleStyle} className="company-user-role">{displayRole(user.role)}</span>
                                            <span style={userStatusStyle(user.status)} className="company-user-status">{user.status}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <div style={modalActionsStyle}>
                            <button type="button" className="admin-company-secondary" style={secondaryButtonStyle} onClick={() => setSelectedCompany(null)}>Fermer</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const ReadOnlyDetail = ({ label, value, wide = false }) => (
    <div style={wide ? fullWidthFieldStyle : fieldStyle}>
        <span>{label}</span>
        <div style={readOnlyValueStyle}>{value || '-'}</div>
    </div>
);

const listNames = (items, key) => (items || []).map((item) => item[key]).filter(Boolean).join(', ') || '-';
const userInitials = (user) => {
    const first = user.first_name || user.name?.split(' ')[0] || user.email || '';
    const last = user.last_name || user.name?.split(' ').slice(1).join(' ') || '';
    return `${first[0] || ''}${last[0] || ''}`.toUpperCase() || '?';
};
const displayRole = (role) => {
    if (role === 'MANAGER') return 'Manager';
    if (role === 'ANALYSTE' || role === 'COLLABORATOR') return 'Analyste';
    if (role === 'LECTEUR') return 'Lecteur';
    if (role === 'ADMIN') return 'Admin';
    return role || '-';
};
const verificationLabel = (status) => ({
    VERIFIED: 'Vérifiée',
    REJECTED: 'Refusée',
    PENDING: 'À vérifier',
}[status] || status || '-');
const statusBadgeStyle = (status) => {
    const colors = status === 'VERIFIED' ? ['#eaf7ef', '#1f7a4d'] : status === 'REJECTED' ? ['#fff1f0', '#b42318'] : ['#fff4e5', '#b76e00'];
    return { backgroundColor: colors[0], color: colors[1], padding: '4px 8px', borderRadius: '6px', fontWeight: 800, fontSize: '12px' };
};
const responsiveTableCss = `
@media (max-width: 760px) {
    .admin-table-wrap { border: none !important; background: transparent !important; overflow: visible !important; }
    .admin-responsive-table, .admin-responsive-table tbody, .admin-responsive-table tr, .admin-responsive-table td { display: block !important; width: 100% !important; }
    .admin-responsive-table thead { display: none !important; }
    .admin-responsive-table tr { background: #fff; border: 1px solid #e5e9ef; border-radius: 8px; margin-bottom: 12px; overflow: hidden; }
    .admin-responsive-table td { border-top: 1px solid #edf1f5 !important; text-align: left !important; padding: 12px 14px !important; }
    .admin-responsive-table td:first-child { border-top: 0 !important; }
    .admin-responsive-table td::before { content: attr(data-label); display: block; margin-bottom: 5px; color: #667085; font-size: 11px; font-weight: 800; text-transform: uppercase; }
    .admin-responsive-table td[data-label="Secteurs"],
    .admin-responsive-table td[data-label="Collaborateurs actifs"] { display: none !important; }
}
@media (min-width: 761px) and (max-width: 1100px) {
    .admin-responsive-table th,
    .admin-responsive-table td { padding: 12px !important; }
    .admin-responsive-table th:nth-child(2),
    .admin-responsive-table td:nth-child(2),
    .admin-responsive-table th:nth-child(4),
    .admin-responsive-table td:nth-child(4),
    .admin-responsive-table th:nth-child(5),
    .admin-responsive-table td:nth-child(5) { display: none; }
}
@media (min-width: 1101px) and (max-width: 1470px) {
    .admin-responsive-table th:nth-child(4),
    .admin-responsive-table td:nth-child(4) { display: none; }
}
.admin-company-details-btn { transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease; }
.admin-company-details-btn:hover { background-color: #eef6ff !important; border-color: #1d5d95 !important; color: #1d5d95 !important; }
.admin-company-icon-btn:hover { background: #f1f5f9 !important; color: #243447 !important; }
.admin-company-secondary:hover { background: #f8fafc !important; border-color: #b8c1cc !important; color: #246fb2 !important; }
.company-user-initials { display: none; }
@media (max-width: 500px) {
    .company-user-row {
        grid-template-columns: 34px minmax(0, 1fr) !important;
        gap: 10px !important;
        align-items: center !important;
    }
    .company-user-icon,
    .company-user-identity,
    .company-user-status {
        display: none !important;
    }
    .company-user-initials {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: #eef5fc;
        color: #246fb2;
        font-weight: 900;
        font-size: 12px;
    }
    .company-user-role {
        justify-self: start;
    }
}
`;
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '22px' };
const titleStyle = { margin: 0, color: '#243447' };
const searchStyle = { minHeight: '42px', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#fff', border: '1px solid #d8dee6', borderRadius: '8px', padding: '0 12px', flex: '1 1 300px', maxWidth: '460px' };
const searchInputStyle = { border: 'none', outline: 'none', width: '100%', minWidth: 0 };
const tableContainerStyle = { backgroundColor: '#fff', border: '1px solid #e5e9ef', borderRadius: '8px', overflowX: 'auto' };
const tableStyle = { width: '100%', borderCollapse: 'collapse' };
const headerRowStyle = { backgroundColor: '#f8fafc', textAlign: 'left' };
const thStyle = { padding: '13px 14px', fontSize: '12px', color: '#667085', textTransform: 'uppercase', whiteSpace: 'nowrap' };
const tdStyle = { padding: '14px', borderTop: '1px solid #edf1f5', color: '#243447', fontSize: '14px', verticalAlign: 'middle' };
const companyNameStyle = { display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 750 };
const emptyCellStyle = { padding: '32px', textAlign: 'center', color: '#667085' };
const ghostButtonStyle = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', border: '1px solid #246fb2', color: '#246fb2', backgroundColor: '#fff', borderRadius: '6px', padding: '9px 11px', cursor: 'pointer', fontWeight: 700, minHeight: '38px' };
const stateStyle = { color: '#667085' };
const errorStyle = { color: '#b42318', backgroundColor: '#fff1f0', padding: '10px 12px', borderRadius: '6px' };
const modalBackdropStyle = { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.42)', display: 'grid', placeItems: 'center', zIndex: 50, padding: '20px' };
const modalStyle = { width: 'min(760px, 100%)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 24px 70px rgba(15,23,42,0.28)' };
const modalHeaderStyle = { padding: '18px 20px', borderBottom: '1px solid #edf1f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#243447' };
const iconButtonStyle = { border: 'none', backgroundColor: 'transparent', cursor: 'pointer', minWidth: '38px', minHeight: '38px', display: 'grid', placeItems: 'center', borderRadius: '8px' };
const detailsGridStyle = { padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' };
const fieldStyle = { display: 'grid', gap: '6px', color: '#344054', fontWeight: 700, fontSize: '12px' };
const fullWidthFieldStyle = { ...fieldStyle, gridColumn: '1 / -1' };
const readOnlyValueStyle = { minHeight: '40px', border: '1px solid #d8dee6', borderRadius: '6px', padding: '10px', backgroundColor: '#f8fafc', color: '#243447', fontSize: '14px', fontWeight: 650, lineHeight: 1.45 };
const usersPanelStyle = { margin: '0 20px 20px', border: '1px solid #e8f1ec', borderRadius: '8px', padding: '14px', backgroundColor: '#fbfefc' };
const usersTitleStyle = { margin: '0 0 10px', color: '#063b22', fontSize: '14px' };
const usersEmptyStyle = { margin: 0, color: '#667085' };
const usersListStyle = { display: 'grid', gap: '8px' };
const userItemStyle = { display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto auto', alignItems: 'center', gap: '10px', color: '#243447', fontSize: '13px', padding: '8px 10px', border: '1px solid #edf1f5', borderRadius: '8px', backgroundColor: '#fff' };
const userIconStyle = { color: '#52616f', flexShrink: 0 };
const userNameCellStyle = { minWidth: 0, display: 'grid', gap: '2px' };
const userNameStyle = { color: '#243447', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const userEmailStyle = { color: '#667085', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const userRoleStyle = { backgroundColor: '#eef5fc', color: '#246fb2', borderRadius: '999px', padding: '4px 8px', fontWeight: 800, fontSize: '12px', whiteSpace: 'nowrap' };
const userStatusStyle = (status) => {
    const colors = status === 'Actif'
        ? { bg: '#eaf7ef', text: '#1f7a4d' }
        : status === 'En attente'
            ? { bg: '#fff7e6', text: '#b76e00' }
            : { bg: '#fff1f0', text: '#b42318' };
    return { backgroundColor: colors.bg, color: colors.text, borderRadius: '999px', padding: '4px 8px', fontWeight: 800, fontSize: '12px', whiteSpace: 'nowrap' };
};
const modalActionsStyle = { display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '0 20px 20px' };
const secondaryButtonStyle = { border: '1px solid #d0d5dd', backgroundColor: '#fff', color: '#344054', borderRadius: '6px', padding: '10px 14px', cursor: 'pointer', fontWeight: 700, minHeight: '40px' };

export default AdminCompanies;
