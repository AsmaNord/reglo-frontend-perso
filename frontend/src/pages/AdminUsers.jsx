import React, { useEffect, useState } from 'react';
import { Edit3, Search, X } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';

const emptyForm = {
    first_name: '',
    last_name: '',
    email: '',
    role: 'LECTEUR',
    company_id: '',
    status: 'Actif',
    assigned_company_domain_ids: [],
};

const AdminUsers = () => {
    const [users, setUsers] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [companyDomains, setCompanyDomains] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const loadData = async () => {
        setLoading(true);
        setError('');
        try {
            const [usersResponse, companiesResponse, domainsResponse] = await Promise.all([
                axiosInstance.get('core/admin/users/'),
                axiosInstance.get('core/admin/companies/'),
                axiosInstance.get('core/company-domains/'),
            ]);
            setUsers(usersResponse.data || []);
            setCompanies(companiesResponse.data || []);
            setCompanyDomains(domainsResponse.data || []);
        } catch (err) {
            setError(err.response?.data?.detail || 'Chargement des utilisateurs impossible.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const openEditor = (user) => {
        setSelectedUser(user);
        setForm({
            first_name: user.first_name || '',
            last_name: user.last_name || '',
            email: user.email || '',
            role: user.role || 'LECTEUR',
            company_id: user.role === 'ADMIN' ? '' : (user.company_id || ''),
            status: user.status || statusFromUser(user),
            assigned_company_domain_ids: (user.assigned_company_domains || []).map((domain) => domain.id),
        });
    };

    const saveUser = async (event) => {
        event.preventDefault();
        const canAssignDomains = isCollaboratorRole(form.role);
        const statusFlags = flagsFromStatus(form.status);
        const payload = {
            first_name: form.first_name,
            last_name: form.last_name,
            role: form.role,
            company_id: form.role === 'ADMIN' || !form.company_id ? null : Number(form.company_id),
            ...statusFlags,
            assigned_company_domain_ids: canAssignDomains ? form.assigned_company_domain_ids.map(Number) : [],
        };
        try {
            await axiosInstance.patch(`core/admin/users/${selectedUser.id}/`, payload);
            setSelectedUser(null);
            await loadData();
        } catch (err) {
            setError(err.response?.data?.detail || 'Modification impossible.');
        }
    };

    const filteredUsers = users.filter((user) => {
        const query = searchTerm.toLowerCase();
        return [user.full_name, user.email, user.company_name, user.role]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query));
    });

    return (
        <div>
            <div style={headerStyle}>
                <h2 style={titleStyle}>Utilisateurs</h2>
                <label style={searchStyle}>
                    <Search size={16} />
                    <input
                        type="search"
                        value={searchTerm}
                        placeholder="Rechercher"
                        onChange={(event) => setSearchTerm(event.target.value)}
                        style={searchInputStyle}
                    />
                </label>
            </div>

            {error && <p style={errorStyle}>{error}</p>}
            {loading ? (
                <p style={stateStyle}>Chargement des utilisateurs...</p>
            ) : (
                <div style={tableContainerStyle}>
                    <table style={tableStyle}>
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
                                    <td style={tdStyle}>{user.full_name}</td>
                                    <td style={tdStyle}>{user.email}</td>
                                    <td style={tdStyle}><span style={roleBadgeStyle(user.role)}>{displayRole(user.role)}</span></td>
                                    <td style={tdStyle}>{user.role === 'ADMIN' ? 'Reglo Team' : (user.company_name || '-')}</td>
                                    <td style={tdStyle}><span style={statusStyle(user.status)}>{user.status || statusFromUser(user)}</span></td>
                                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                                        <button type="button" style={actionButtonStyle} onClick={() => openEditor(user)}>
                                            <Edit3 size={14} /> Modifier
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
                            <h3 style={{ margin: 0 }}>Modifier l'utilisateur</h3>
                            <button type="button" style={iconButtonStyle} onClick={() => setSelectedUser(null)}><X size={18} /></button>
                        </div>
                        <form onSubmit={saveUser} style={formStyle}>
                            <label style={fieldStyle}>
                                <span>Prénom</span>
                                <input style={inputStyle} value={form.first_name} placeholder="Prénom" onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
                            </label>
                            <label style={fieldStyle}>
                                <span>Nom</span>
                                <input style={inputStyle} value={form.last_name} placeholder="Nom" onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
                            </label>
                            <label style={readOnlyEmailStyle}>
                                <span>Email identifiant</span>
                                <input style={{ ...inputStyle, ...readOnlyInputStyle }} type="email" value={form.email} readOnly />
                            </label>
                            <label style={fieldStyle}>
                                <span>Rôle</span>
                                <select style={inputStyle} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                                    <option value="ADMIN">ADMIN</option>
                                    <option value="MANAGER">MANAGER</option>
                                    <option value="ANALYSTE">ANALYSTE</option>
                                    <option value="LECTEUR">LECTEUR</option>
                                </select>
                            </label>
                            <label style={fieldStyle}>
                                <span>Entreprise</span>
                                <select style={inputStyle} value={form.company_id || ''} disabled={form.role === 'ADMIN'} onChange={(e) => setForm({ ...form, company_id: e.target.value })}>
                                    <option value="">Aucune entreprise</option>
                                    {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
                                </select>
                            </label>
                            <label style={statusFieldStyle}>
                                <span>Statut du compte</span>
                                <select style={inputStyle} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                                    <option value="Actif">Actif</option>
                                    <option value="En attente">En attente</option>
                                    <option value="Bloqué">Bloqué</option>
                                </select>
                            </label>
                            {isCollaboratorRole(form.role) && (
                                <label style={fullWidthFieldStyle}>
                                    <span>Domaines associés</span>
                                    <select
                                        multiple
                                        style={{ ...inputStyle, height: '120px', width: '100%' }}
                                        value={form.assigned_company_domain_ids.map(String)}
                                        onChange={(e) => setForm({ ...form, assigned_company_domain_ids: Array.from(e.target.selectedOptions).map((option) => option.value) })}
                                    >
                                        {companyDomains.map((domain) => <option key={domain.id} value={domain.id}>{domain.label}</option>)}
                                    </select>
                                </label>
                            )}
                            <div style={modalActionsStyle}>
                                <button type="button" style={secondaryButtonStyle} onClick={() => setSelectedUser(null)}>Annuler</button>
                                <button type="submit" style={primaryButtonStyle}>Enregistrer</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const displayRole = (role) => role === 'COLLABORATOR' ? 'ANALYSTE' : role;
const isCollaboratorRole = (role) => role === 'ANALYSTE';
const statusFromUser = (user) => {
    if (user.is_active && !user.is_pending) return 'Actif';
    if (user.is_pending) return 'En attente';
    return 'Bloqué';
};
const flagsFromStatus = (status) => {
    if (status === 'Actif') return { is_active: true, is_pending: false };
    if (status === 'En attente') return { is_active: false, is_pending: true };
    return { is_active: false, is_pending: false };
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
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', marginBottom: '22px' };
const titleStyle = { margin: 0, color: '#243447' };
const searchStyle = { height: '40px', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#fff', border: '1px solid #d8dee6', borderRadius: '8px', padding: '0 12px' };
const searchInputStyle = { border: 'none', outline: 'none', width: '240px' };
const tableContainerStyle = { backgroundColor: '#fff', border: '1px solid #e5e9ef', borderRadius: '8px', overflow: 'hidden' };
const tableStyle = { width: '100%', borderCollapse: 'collapse' };
const headerRowStyle = { backgroundColor: '#f8fafc', textAlign: 'left' };
const thStyle = { padding: '13px 16px', fontSize: '12px', color: '#667085', textTransform: 'uppercase' };
const tdStyle = { padding: '14px 16px', borderTop: '1px solid #edf1f5', color: '#243447', fontSize: '14px' };
const emptyCellStyle = { padding: '32px', textAlign: 'center', color: '#667085' };
const actionButtonStyle = { display: 'inline-flex', alignItems: 'center', gap: '6px', border: '1px solid #246fb2', color: '#246fb2', backgroundColor: '#fff', borderRadius: '6px', padding: '7px 10px', cursor: 'pointer', fontWeight: 700 };
const stateStyle = { color: '#667085' };
const errorStyle = { color: '#b42318', backgroundColor: '#fff1f0', padding: '10px 12px', borderRadius: '6px' };
const modalBackdropStyle = { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.42)', display: 'grid', placeItems: 'center', zIndex: 50, padding: '20px' };
const modalStyle = { width: 'min(680px, 100%)', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 24px 70px rgba(15,23,42,0.28)' };
const modalHeaderStyle = { padding: '18px 20px', borderBottom: '1px solid #edf1f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const iconButtonStyle = { border: 'none', backgroundColor: 'transparent', cursor: 'pointer' };
const formStyle = { padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' };
const inputStyle = { height: '40px', border: '1px solid #d8dee6', borderRadius: '6px', padding: '0 10px' };
const fieldStyle = { display: 'grid', gap: '6px', color: '#344054', fontWeight: 700, fontSize: '12px' };
const fullWidthFieldStyle = { ...fieldStyle, gridColumn: '1 / -1' };
const readOnlyEmailStyle = { display: 'grid', gap: '6px', color: '#52616f', fontWeight: 700, fontSize: '12px' };
const readOnlyInputStyle = { backgroundColor: '#f5f7fa', color: '#52616f', cursor: 'not-allowed' };
const statusFieldStyle = { display: 'grid', gap: '6px', color: '#243447', fontWeight: 700, fontSize: '12px' };
const modalActionsStyle = { gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' };
const secondaryButtonStyle = { border: '1px solid #d0d5dd', backgroundColor: '#fff', color: '#344054', borderRadius: '6px', padding: '9px 14px', cursor: 'pointer', fontWeight: 700 };
const primaryButtonStyle = { border: 'none', backgroundColor: '#246fb2', color: '#fff', borderRadius: '6px', padding: '9px 14px', cursor: 'pointer', fontWeight: 800 };

export default AdminUsers;
