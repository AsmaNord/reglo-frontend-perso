import React, { useEffect, useState } from 'react';
import { Eye, Search, X } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';

const AdminUsers = () => {
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        axiosInstance.get('core/admin/users/')
            .then((response) => setUsers(response.data || []))
            .catch((err) => setError(err.response?.data?.detail || 'Chargement des utilisateurs impossible.'))
            .finally(() => setLoading(false));
    }, []);

    const filteredUsers = users.filter((user) => {
        const query = searchTerm.toLowerCase();
        return [
            user.first_name,
            user.last_name,
            user.full_name,
            user.email,
            user.company_name,
            displayRole(user.role),
            user.status || statusFromUser(user),
        ]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query));
    });

    return (
        <div>
            <style>{responsiveTableCss}</style>
            <div style={headerStyle}>
                <h2 style={titleStyle}>Utilisateurs</h2>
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
                <p style={stateStyle}>Chargement des utilisateurs...</p>
            ) : (
                <div style={tableContainerStyle} className="admin-table-wrap">
                    <table style={tableStyle} className="admin-responsive-table">
                        <thead>
                            <tr style={headerRowStyle}>
                                <th style={thStyle}>Nom</th>
                                <th style={thStyle}>Email</th>
                                <th style={thStyle}>Rôle</th>
                                <th style={thStyle}>Entreprise</th>
                                <th style={thStyle}>Statut</th>
                                <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredUsers.length === 0 ? (
                                <tr><td colSpan="6" style={emptyCellStyle}>Aucun utilisateur trouvé.</td></tr>
                            ) : filteredUsers.map((user) => (
                                <tr key={user.id}>
                                    <td style={tdStyle} data-label="Nom">{user.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || '-'}</td>
                                    <td style={tdStyle} data-label="Email">{user.email}</td>
                                    <td style={tdStyle} data-label="Rôle"><span style={roleBadgeStyle(user.role)}>{displayRole(user.role)}</span></td>
                                    <td style={tdStyle} data-label="Entreprise">{user.role === 'ADMIN' ? 'Reglo Team' : (user.company_name || '-')}</td>
                                    <td style={tdStyle} data-label="Statut"><span style={statusStyle(user.status)}>{user.status || statusFromUser(user)}</span></td>
                                    <td style={{ ...tdStyle, textAlign: 'right' }} data-label="Actions">
                                        <button type="button" className="admin-user-details-btn" style={actionButtonStyle} onClick={() => setSelectedUser(user)}>
                                            <Eye size={14} /> Voir détails
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {selectedUser && (
                <div style={modalBackdropStyle}>
                    <div style={modalStyle}>
                        <div style={modalHeaderStyle}>
                            <h3 style={{ margin: 0 }}>Détails utilisateur</h3>
                            <button type="button" className="admin-user-icon-btn" style={iconButtonStyle} onClick={() => setSelectedUser(null)} aria-label="Fermer"><X size={18} /></button>
                        </div>
                        <div style={detailsGridStyle}>
                            <ReadOnlyDetail label="Nom" value={selectedUser.last_name || '-'} />
                            <ReadOnlyDetail label="Prénom" value={selectedUser.first_name || '-'} />
                            <ReadOnlyDetail label="Email" value={selectedUser.email || '-'} />
                            <ReadOnlyDetail label="Rôle" value={displayRole(selectedUser.role)} />
                            <ReadOnlyDetail label="Entreprise" value={selectedUser.role === 'ADMIN' ? 'Reglo Team' : (selectedUser.company_name || '-')} />
                            <ReadOnlyDetail label="Statut" value={selectedUser.status || statusFromUser(selectedUser)} />
                            {isAnalystRole(selectedUser.role) && (
                                <ReadOnlyDetail
                                    label="Domaines assignés"
                                    value={formatAssignedDomains(selectedUser)}
                                    wide
                                />
                            )}
                        </div>
                        <div style={modalActionsStyle}>
                            <button type="button" className="admin-user-secondary" style={secondaryButtonStyle} onClick={() => setSelectedUser(null)}>Fermer</button>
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
        <div style={readOnlyValueStyle}>{value}</div>
    </div>
);

const displayRole = (role) => role === 'COLLABORATOR' ? 'ANALYSTE' : (role || '-');
const isAnalystRole = (role) => role === 'ANALYSTE' || role === 'COLLABORATOR';
const formatAssignedDomains = (user) => {
    const companyDomains = (user.assigned_company_domains || [])
        .map((domain) => domain.label || domain.name)
        .filter(Boolean);
    const legacyDomains = (user.assigned_domains || [])
        .map((domain) => domain.name || domain.label)
        .filter(Boolean);
    const domains = [...new Set([...companyDomains, ...legacyDomains])];
    return domains.length ? domains.join(', ') : 'Aucun domaine assigné';
};
const statusFromUser = (user) => {
    if (user.is_active && !user.is_pending) return 'Actif';
    if (user.is_pending) return 'En attente';
    return 'Bloqué';
};
const roleBadgeStyle = (role) => {
    const colors = {
        ADMIN: { bg: '#e8f2ff', text: '#246fb2' },
        MANAGER: { bg: '#fff4e5', text: '#b76e00' },
        ANALYSTE: { bg: '#eaf7ef', text: '#1f7a4d' },
        LECTEUR: { bg: '#f1f5f9', text: '#475569' },
    };
    const color = colors[role === 'COLLABORATOR' ? 'ANALYSTE' : role] || { bg: '#eef2f6', text: '#52616f' };
    return { backgroundColor: color.bg, color: color.text, padding: '4px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 800 };
};
const statusStyle = (status) => {
    const normalized = status || 'Bloqué';
    const colors = {
        Actif: { bg: '#eaf7ef', text: '#1f7a4d' },
        'En attente': { bg: '#fff7e6', text: '#b76e00' },
        Bloqué: { bg: '#fff1f0', text: '#b42318' },
    };
    const color = colors[normalized] || colors.Bloqué;
    return { backgroundColor: color.bg, color: color.text, padding: '4px 9px', borderRadius: '999px', fontWeight: 800, fontSize: '12px' };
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
    .admin-responsive-table td[data-label="Email"] { display: none !important; }
}
@media (min-width: 761px) and (max-width: 1100px) {
    .admin-responsive-table th,
    .admin-responsive-table td { padding: 12px !important; }
    .admin-responsive-table th:nth-child(2),
    .admin-responsive-table td:nth-child(2),
    .admin-responsive-table th:nth-child(5),
    .admin-responsive-table td:nth-child(5) { display: none; }
}
@media (min-width: 1101px) and (max-width: 1320px) {
    .admin-responsive-table th:nth-child(2),
    .admin-responsive-table td:nth-child(2) { display: none; }
}
@media (max-width: 560px) {
    .admin-page-header { align-items: stretch !important; }
}
.admin-user-details-btn { transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease; }
.admin-user-details-btn:hover { background-color: #eef6ff !important; border-color: #1d5d95 !important; color: #1d5d95 !important; }
.admin-user-icon-btn:hover { background: #f1f5f9 !important; color: #243447 !important; }
.admin-user-secondary:hover { background: #f8fafc !important; border-color: #b8c1cc !important; color: #246fb2 !important; }
`;
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '22px' };
const titleStyle = { margin: 0, color: '#243447' };
const searchStyle = { minHeight: '42px', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#fff', border: '1px solid #d8dee6', borderRadius: '8px', padding: '0 12px', flex: '1 1 260px', maxWidth: '340px' };
const searchInputStyle = { border: 'none', outline: 'none', width: '100%', minWidth: 0 };
const tableContainerStyle = { backgroundColor: '#fff', border: '1px solid #e5e9ef', borderRadius: '8px', overflowX: 'auto' };
const tableStyle = { width: '100%', borderCollapse: 'collapse' };
const headerRowStyle = { backgroundColor: '#f8fafc', textAlign: 'left' };
const thStyle = { padding: '13px 16px', fontSize: '12px', color: '#667085', textTransform: 'uppercase', whiteSpace: 'nowrap' };
const tdStyle = { padding: '14px 16px', borderTop: '1px solid #edf1f5', color: '#243447', fontSize: '14px', verticalAlign: 'middle' };
const emptyCellStyle = { padding: '32px', textAlign: 'center', color: '#667085' };
const actionButtonStyle = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', border: '1px solid #246fb2', color: '#246fb2', backgroundColor: '#fff', borderRadius: '6px', padding: '9px 11px', cursor: 'pointer', fontWeight: 700, minHeight: '38px' };
const stateStyle = { color: '#667085' };
const errorStyle = { color: '#b42318', backgroundColor: '#fff1f0', padding: '10px 12px', borderRadius: '6px' };
const modalBackdropStyle = { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.42)', display: 'grid', placeItems: 'center', zIndex: 50, padding: '20px' };
const modalStyle = { width: 'min(680px, 100%)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 24px 70px rgba(15,23,42,0.28)' };
const modalHeaderStyle = { padding: '18px 20px', borderBottom: '1px solid #edf1f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#243447' };
const iconButtonStyle = { border: 'none', backgroundColor: 'transparent', cursor: 'pointer', minWidth: '38px', minHeight: '38px', display: 'grid', placeItems: 'center', borderRadius: '8px' };
const detailsGridStyle = { padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' };
const fieldStyle = { display: 'grid', gap: '6px', color: '#344054', fontWeight: 700, fontSize: '12px' };
const fullWidthFieldStyle = { ...fieldStyle, gridColumn: '1 / -1' };
const readOnlyValueStyle = { minHeight: '40px', border: '1px solid #d8dee6', borderRadius: '6px', padding: '10px', backgroundColor: '#f8fafc', color: '#243447', fontSize: '14px', fontWeight: 650, lineHeight: 1.45 };
const modalActionsStyle = { display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '0 20px 20px' };
const secondaryButtonStyle = { border: '1px solid #d0d5dd', backgroundColor: '#fff', color: '#344054', borderRadius: '6px', padding: '10px 14px', cursor: 'pointer', fontWeight: 700, minHeight: '40px' };

export default AdminUsers;
