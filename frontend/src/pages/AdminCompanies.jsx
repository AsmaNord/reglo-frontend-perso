import React, { useEffect, useState } from 'react';
import { Building2, Edit3, Plus, UserRound, X } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';

const emptyForm = {
    name: '',
    registration_number: '',
    verification_status: 'PENDING',
    subscription_status: 'INACTIVE',
    sector_ids: [],
    company_domain_ids: [],
};

const AdminCompanies = () => {
    const [companies, setCompanies] = useState([]);
    const [sectors, setSectors] = useState([]);
    const [companyDomains, setCompanyDomains] = useState([]);
    const [selectedCompany, setSelectedCompany] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const loadData = async () => {
        setLoading(true);
        setError('');
        try {
            const [companiesResponse, sectorsResponse, companyDomainsResponse] = await Promise.all([
                axiosInstance.get('core/admin/companies/'),
                axiosInstance.get('core/sectors/'),
                axiosInstance.get('core/company-domains/'),
            ]);
            setCompanies(companiesResponse.data || []);
            setSectors(sectorsResponse.data || []);
            setCompanyDomains(companyDomainsResponse.data || []);
        } catch (err) {
            setError(err.response?.data?.detail || 'Chargement des entreprises impossible.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const openForm = (company = null) => {
        setSelectedCompany(company || { id: null });
        setForm(company ? {
            name: company.name || '',
            registration_number: company.registration_number || '',
            verification_status: company.verification_status || 'PENDING',
            subscription_status: company.subscription_status || 'INACTIVE',
            sector_ids: (company.sectors || []).map((item) => item.id),
            company_domain_ids: (company.company_domains || []).map((item) => item.id),
        } : emptyForm);
    };

    const saveCompany = async (event) => {
        event.preventDefault();
        const payload = {
            ...form,
            sector_ids: form.sector_ids.map(Number),
            company_domain_ids: form.company_domain_ids.map(Number),
        };
        try {
            if (selectedCompany.id) {
                await axiosInstance.patch(`core/admin/companies/${selectedCompany.id}/`, payload);
            } else {
                await axiosInstance.post('core/admin/companies/', payload);
            }
            setSelectedCompany(null);
            await loadData();
        } catch (err) {
            setError(err.response?.data?.detail || 'Enregistrement impossible.');
        }
    };

    return (
        <div>
            <div style={headerStyle}>
                <h2 style={titleStyle}>Entreprises</h2>
                <button type="button" style={primaryButtonStyle} onClick={() => openForm()}>
                    <Plus size={16} /> Ajouter une entreprise
                </button>
            </div>

            {error && <p style={errorStyle}>{error}</p>}
            {loading ? (
                <p style={stateStyle}>Chargement des entreprises...</p>
            ) : (
                <div style={tableContainerStyle}>
                    <table style={tableStyle}>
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
                            {companies.length === 0 ? (
                                <tr><td colSpan="7" style={emptyCellStyle}>Aucune entreprise enregistrée.</td></tr>
                            ) : companies.map((company) => (
                                <tr key={company.id}>
                                    <td style={tdStyle}><Building2 size={16} /> {company.name}</td>
                                    <td style={tdStyle}>{(company.sectors || []).map((sector) => sector.name).join(', ') || '-'}</td>
                                    <td style={tdStyle}>{company.manager?.name || '-'}</td>
                                    <td style={tdStyle}>{company.active_collaborator_count}</td>
                                    <td style={tdStyle}>{company.payment_plan}</td>
                                    <td style={tdStyle}><span style={statusBadgeStyle(company.verification_status)}>{verificationLabel(company.verification_status)}</span></td>
                                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                                        <button type="button" style={ghostButtonStyle} onClick={() => openForm(company)}>
                                            <Edit3 size={14} /> Voir détails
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
                            <h3 style={{ margin: 0 }}>{selectedCompany.id ? 'Détails entreprise' : 'Nouvelle entreprise'}</h3>
                            <button type="button" style={iconButtonStyle} onClick={() => setSelectedCompany(null)}><X size={18} /></button>
                        </div>
                        <form onSubmit={saveCompany} style={formStyle}>
                            <label style={fieldStyle}>
                                <span>Nom de l'entreprise</span>
                                <input style={inputStyle} required value={form.name} placeholder="Nom de l'entreprise" onChange={(e) => setForm({ ...form, name: e.target.value })} />
                            </label>
                            <label style={fieldStyle}>
                                <span>Registre / identifiant</span>
                                <input style={inputStyle} value={form.registration_number} placeholder="Registre / identifiant" onChange={(e) => setForm({ ...form, registration_number: e.target.value })} />
                            </label>
                            <label style={fieldStyle}>
                                <span>Statut de vérification</span>
                                <select style={inputStyle} value={form.verification_status} onChange={(e) => setForm({ ...form, verification_status: e.target.value })}>
                                    <option value="PENDING">À vérifier</option>
                                    <option value="VERIFIED">Vérifiée</option>
                                    <option value="REJECTED">Refusée</option>
                                </select>
                            </label>
                            <label style={fieldStyle}>
                                <span>Plan</span>
                                <select style={inputStyle} value={form.subscription_status} onChange={(e) => setForm({ ...form, subscription_status: e.target.value })}>
                                    <option value="INACTIVE">Aucun plan actif</option>
                                    <option value="PENDING_PAYMENT">Paiement en attente</option>
                                    <option value="ACTIVE">Plan actif</option>
                                    <option value="SUSPENDED">Plan suspendu</option>
                                </select>
                            </label>
                            <MultiSelect label="Secteurs" options={sectors} value={form.sector_ids} onChange={(value) => setForm({ ...form, sector_ids: value })} />
                            <MultiSelect label="Domaines de veille de l'entreprise" options={companyDomains} labelKey="label" value={form.company_domain_ids} onChange={(value) => setForm({ ...form, company_domain_ids: value })} />
                            {selectedCompany.id && (
                                <section style={usersPanelStyle}>
                                    <h4 style={usersTitleStyle}>Utilisateurs de cette entreprise</h4>
                                    {(selectedCompany.users || []).length === 0 ? (
                                        <p style={usersEmptyStyle}>Aucun utilisateur rattaché.</p>
                                    ) : (
                                        <div style={usersListStyle}>
                                            {selectedCompany.users.map((user) => (
                                                <div key={user.id} style={userItemStyle}>
                                                    <UserRound size={16} style={userIconStyle} />
                                                    <div style={userNameCellStyle}>
                                                        <strong style={userNameStyle}>{user.name}</strong>
                                                        <span style={userEmailStyle}>{user.email}</span>
                                                    </div>
                                                    <span style={userRoleStyle}>{displayRole(user.role)}</span>
                                                    <span style={userStatusStyle(user.status)}>{user.status}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            )}
                            <div style={modalActionsStyle}>
                                <button type="button" style={secondaryButtonStyle} onClick={() => setSelectedCompany(null)}>Annuler</button>
                                <button type="submit" style={primaryButtonStyle}>Enregistrer</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const MultiSelect = ({ label, options, value, onChange, labelKey = 'name' }) => (
    <label style={multiSelectStyle}>
        {label}
        <select multiple style={multiInputStyle} value={value.map(String)} onChange={(event) => onChange(Array.from(event.target.selectedOptions).map((option) => option.value))}>
            {options.map((option) => <option key={option.id} value={option.id}>{option[labelKey]}</option>)}
        </select>
    </label>
);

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
}[status] || status);
const statusBadgeStyle = (status) => {
    const colors = status === 'VERIFIED' ? ['#eaf7ef', '#1f7a4d'] : status === 'REJECTED' ? ['#fff1f0', '#b42318'] : ['#fff4e5', '#b76e00'];
    return { backgroundColor: colors[0], color: colors[1], padding: '4px 8px', borderRadius: '6px', fontWeight: 800, fontSize: '12px' };
};
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px' };
const titleStyle = { margin: 0, color: '#243447' };
const tableContainerStyle = { backgroundColor: '#fff', border: '1px solid #e5e9ef', borderRadius: '8px', overflow: 'hidden' };
const tableStyle = { width: '100%', borderCollapse: 'collapse' };
const headerRowStyle = { backgroundColor: '#f8fafc', textAlign: 'left' };
const thStyle = { padding: '13px 14px', fontSize: '12px', color: '#667085', textTransform: 'uppercase' };
const tdStyle = { padding: '14px', borderTop: '1px solid #edf1f5', color: '#243447', fontSize: '14px' };
const emptyCellStyle = { padding: '32px', textAlign: 'center', color: '#667085' };
const primaryButtonStyle = { display: 'inline-flex', alignItems: 'center', gap: '8px', border: 'none', backgroundColor: '#246fb2', color: '#fff', borderRadius: '6px', padding: '10px 14px', cursor: 'pointer', fontWeight: 800 };
const ghostButtonStyle = { display: 'inline-flex', alignItems: 'center', gap: '6px', border: '1px solid #246fb2', color: '#246fb2', backgroundColor: '#fff', borderRadius: '6px', padding: '7px 10px', cursor: 'pointer', fontWeight: 700 };
const stateStyle = { color: '#667085' };
const errorStyle = { color: '#b42318', backgroundColor: '#fff1f0', padding: '10px 12px', borderRadius: '6px' };
const modalBackdropStyle = { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.42)', display: 'grid', placeItems: 'center', zIndex: 50, padding: '20px' };
const modalStyle = { width: 'min(720px, 100%)', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 24px 70px rgba(15,23,42,0.28)' };
const modalHeaderStyle = { padding: '18px 20px', borderBottom: '1px solid #edf1f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const iconButtonStyle = { border: 'none', backgroundColor: 'transparent', cursor: 'pointer' };
const formStyle = { padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' };
const inputStyle = { height: '40px', border: '1px solid #d8dee6', borderRadius: '6px', padding: '0 10px' };
const fieldStyle = { display: 'grid', gap: '6px', color: '#344054', fontWeight: 700, fontSize: '12px' };
const multiSelectStyle = { ...fieldStyle, gridColumn: '1 / -1' };
const multiInputStyle = { minHeight: '96px', border: '1px solid #d8dee6', borderRadius: '6px', padding: '8px' };
const usersPanelStyle = { gridColumn: '1 / -1', border: '1px solid #e8f1ec', borderRadius: '8px', padding: '14px', backgroundColor: '#fbfefc' };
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
const modalActionsStyle = { gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' };
const secondaryButtonStyle = { border: '1px solid #d0d5dd', backgroundColor: '#fff', color: '#344054', borderRadius: '6px', padding: '9px 14px', cursor: 'pointer', fontWeight: 700 };

export default AdminCompanies;
