import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import axiosInstance from '../api/axiosConfig';

const refusalReasons = [
    'Informations incomplètes',
    'Informations incorrectes',
    'Identité ou entreprise non vérifiable',
    'Documents ou justificatifs insuffisants',
    'Demande non conforme aux critères REGLO',
    'Autre',
];

const AdminValidation = () => {
    const [pendingUsers, setPendingUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRefusal, setSelectedRefusal] = useState(null);
    const [reason, setReason] = useState(refusalReasons[0]);
    const [customReason, setCustomReason] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const userRole = localStorage.getItem('user_role');
        if (userRole !== 'ADMIN') {
            navigate('/');
            return;
        }
        axiosInstance.get('core/pending-users/')
            .then((response) => setPendingUsers(response.data))
            .catch((err) => console.error("Erreur:", err))
            .finally(() => setLoading(false));
    }, [navigate]);

    const removeUser = (userId) => {
        setPendingUsers((users) => users.filter(user => user.id !== userId));
    };

    const handleApprove = async (userId) => {
        setSubmitting(true);
        try {
            await axiosInstance.post(`core/approve-user/${userId}/`, {});
            removeUser(userId);
        } catch (err) {
            console.error("Erreur lors de la validation:", err.response?.data);
            setError("Erreur lors de la validation de l'utilisateur.");
        } finally {
            setSubmitting(false);
        }
    };

    const openRefusal = (user) => {
        setSelectedRefusal(user);
        setReason(refusalReasons[0]);
        setCustomReason('');
        setError('');
    };

    const confirmRefusal = async () => {
        if (!selectedRefusal) return;
        if (reason === 'Autre' && !customReason.trim()) {
            setError('Veuillez préciser la raison du refus.');
            return;
        }
        setSubmitting(true);
        setError('');
        try {
            await axiosInstance.post(`core/reject-user/${selectedRefusal.id}/`, {
                reason,
                custom_reason: customReason,
            });
            removeUser(selectedRefusal.id);
            setSelectedRefusal(null);
        } catch (err) {
            const data = err.response?.data || {};
            setError(data.custom_reason || data.reason || data.detail || "Erreur lors du refus de la demande.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <div style={{ padding: '20px' }}>Chargement...</div>;

    return (
        <div>
            <style>{validationCss}</style>
            <h2 style={{ color: '#243447', marginBottom: '10px' }}>Validations en attente</h2>
            {error && !selectedRefusal && <p style={errorStyle}>{error}</p>}

            <div style={containerStyle} className="validation-table-wrap">
                <table style={{ width: '100%', borderCollapse: 'collapse' }} className="validation-table">
                    <thead>
                        <tr style={headerRowStyle}>
                            <th style={thStyle}>Utilisateur</th>
                            <th style={thStyle}>Email</th>
                            <th style={thStyle}>Entreprise</th>
                            <th style={{ ...thStyle, textAlign: 'right', paddingRight: '30px' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pendingUsers.length === 0 ? (
                            <tr>
                                <td colSpan="4" style={{ padding: '40px', textAlign: 'center', color: '#bdc3c7' }}>
                                    Tous les comptes sont à jour. Aucune demande en attente.
                                </td>
                            </tr>
                        ) : (
                            pendingUsers.map(user => (
                                <tr key={user.id} style={rowStyle}>
                                    <td style={tdStyle} data-label="Utilisateur">
                                        <div style={{ fontWeight: '600', color: '#243447' }}>{user.first_name} {user.last_name}</div>
                                    </td>
                                    <td style={{ ...tdStyle, color: '#7f8c8d' }} data-label="Email">{user.email}</td>
                                    <td style={tdStyle} data-label="Entreprise">
                                        <span style={companyBadgeStyle}>{user.company_name || "Individuel"}</span>
                                    </td>
                                    <td style={{ ...tdStyle, textAlign: 'right', paddingRight: '30px' }} data-label="Action">
                                        <div style={actionsCellStyle}>
                                            <button type="button" onClick={() => handleApprove(user.id)} className="validation-btn validation-btn-primary" disabled={submitting}>
                                                Valider
                                            </button>
                                            <button type="button" onClick={() => openRefusal(user)} className="validation-btn validation-btn-danger" disabled={submitting}>
                                                Refuser
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {selectedRefusal && (
                <div style={modalBackdropStyle}>
                    <div style={modalStyle}>
                        <div style={modalHeaderStyle}>
                            <h3 style={{ margin: 0 }}>Refuser la demande</h3>
                            <button type="button" className="validation-icon-btn" onClick={() => setSelectedRefusal(null)} aria-label="Fermer">
                                <X size={18} />
                            </button>
                        </div>
                        <p style={modalIntroStyle}>
                            Sélectionnez la raison à communiquer à {selectedRefusal.email}.
                        </p>
                        <div style={reasonListStyle}>
                            {refusalReasons.map((item) => (
                                <label key={item} style={reasonItemStyle}>
                                    <input
                                        type="radio"
                                        name="refusal-reason"
                                        checked={reason === item}
                                        onChange={() => {
                                            setReason(item);
                                            setError('');
                                        }}
                                    />
                                    <span>{item}</span>
                                </label>
                            ))}
                        </div>
                        {reason === 'Autre' && (
                            <label style={customReasonStyle}>
                                Raison personnalisée
                                <textarea
                                    value={customReason}
                                    onChange={(event) => setCustomReason(event.target.value)}
                                    placeholder="Expliquez brièvement la raison du refus"
                                    rows={4}
                                    style={textareaStyle}
                                />
                            </label>
                        )}
                        {error && <p style={errorStyle}>{error}</p>}
                        <div style={modalActionsStyle}>
                            <button type="button" className="validation-btn validation-btn-neutral" onClick={() => setSelectedRefusal(null)} disabled={submitting}>Annuler</button>
                            <button type="button" className="validation-btn validation-btn-danger" onClick={confirmRefusal} disabled={submitting}>
                                Confirmer le refus
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const validationCss = `
.validation-btn {
    min-height: 38px;
    border-radius: 6px;
    padding: 8px 16px;
    cursor: pointer;
    font-weight: 800;
    font-size: 13px;
    border: 1px solid transparent;
    transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}
.validation-btn:disabled {
    opacity: 0.65;
    cursor: not-allowed;
}
.validation-btn-primary {
    background: #27ae60;
    color: white;
    box-shadow: 0 2px 4px rgba(39, 174, 96, 0.2);
}
.validation-btn-primary:not(:disabled):hover { background: #1f9250; }
.validation-btn-danger {
    background: #b65b5b;
    color: white;
}
.validation-btn-danger:not(:disabled):hover { background: #9f3f3f; }
.validation-btn-neutral {
    background: white;
    color: #344054;
    border-color: #d0d5dd;
}
.validation-btn-neutral:not(:disabled):hover {
    background: #f8fafc;
    border-color: #b8c1cc;
}
.validation-icon-btn {
    width: 38px;
    height: 38px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #52616f;
    cursor: pointer;
    display: grid;
    place-items: center;
}
.validation-icon-btn:hover { background: #f1f5f9; color: #243447; }
@media (max-width: 720px) {
    .validation-table-wrap { border: none !important; box-shadow: none !important; background: transparent !important; overflow: visible !important; }
    .validation-table, .validation-table tbody, .validation-table tr, .validation-table td { display: block !important; width: 100% !important; }
    .validation-table thead { display: none !important; }
    .validation-table tr { background: #fff; border: 1px solid #e5e9ef; border-radius: 10px; margin-bottom: 12px; overflow: hidden; }
    .validation-table td { border-bottom: 1px solid #f0f3f6 !important; text-align: left !important; padding: 12px 14px !important; }
    .validation-table td:last-child { border-bottom: 0 !important; }
    .validation-table td::before { content: attr(data-label); display: block; margin-bottom: 5px; color: #667085; font-size: 11px; font-weight: 800; text-transform: uppercase; }
}
@media (min-width: 721px) and (max-width: 1100px) {
    .validation-table th,
    .validation-table td { padding: 12px 14px !important; }
    .validation-table th:nth-child(2),
    .validation-table td:nth-child(2) { display: none; }
}
`;

const containerStyle = {
    backgroundColor: 'white',
    borderRadius: '12px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
    overflow: 'hidden'
};
const headerRowStyle = { backgroundColor: '#fcfcfc', borderBottom: '1px solid #eee', textAlign: 'left' };
const thStyle = { padding: '15px 20px', fontSize: '12px', color: '#95a5a6', textTransform: 'uppercase', letterSpacing: '1px' };
const tdStyle = { padding: '20px', fontSize: '14px', borderBottom: '1px solid #f9f9f9' };
const rowStyle = { transition: 'background 0.2s' };
const companyBadgeStyle = { backgroundColor: '#e8f4fd', color: '#3498db', padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600' };
const actionsCellStyle = { display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' };
const errorStyle = { color: '#b42318', backgroundColor: '#fff1f0', padding: '10px 12px', borderRadius: '6px', fontWeight: 700 };
const modalBackdropStyle = { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.42)', display: 'grid', placeItems: 'center', zIndex: 70, padding: '20px' };
const modalStyle = { width: 'min(560px, 100%)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', backgroundColor: '#fff', borderRadius: '10px', boxShadow: '0 24px 70px rgba(15,23,42,0.28)', padding: '22px' };
const modalHeaderStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', color: '#243447' };
const modalIntroStyle = { color: '#667085', margin: '0 0 16px', lineHeight: 1.5 };
const reasonListStyle = { display: 'grid', gap: '9px' };
const reasonItemStyle = { display: 'flex', gap: '10px', alignItems: 'center', color: '#243447', fontWeight: 650, fontSize: '14px' };
const customReasonStyle = { display: 'grid', gap: '8px', marginTop: '16px', color: '#344054', fontWeight: 700, fontSize: '13px' };
const textareaStyle = { border: '1px solid #d0d5dd', borderRadius: '8px', padding: '10px', resize: 'vertical', minHeight: '96px', color: '#243447' };
const modalActionsStyle = { display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap', marginTop: '20px' };

export default AdminValidation;
