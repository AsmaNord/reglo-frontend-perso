import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Calendar,
    AlertCircle,
    CheckCircle2,
    ClipboardList,
    MessageSquare,
    Send,
    X,
    Trash2,
    User
} from 'lucide-react';
import axiosInstance from '../../../api/axiosConfig';
import './TaskManager.css';

const TaskManager = () => {
    const queryParams = new URLSearchParams(window.location.search);
    const highlightId = queryParams.get('highlight');
    const highlightedRef = React.useRef(null);
    const [selectedTask, setSelectedTask] = useState(null);
    const [showFeedbackField, setShowFeedbackField] = useState(false);
    const [feedbackText, setFeedbackText] = useState("");
    const [error, setError] = useState("");
    const [tasks, setTasks] = useState([]);
    const [collaborators, setCollaborators] = useState([]);

    // 1. Récupération des infos utilisateur (Email + Rôle)
    const userRole = localStorage.getItem('user_role');
    const userData = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;

    // 2. Fonction pour charger les tâches
    const fetchTasks = useCallback(async () => {
        try {
            // Utilisation de la route neutre /api/alerts/tasks/
            const response = await axiosInstance.get('alerts/tasks/');
            setTasks(response.data);
        } catch (error) {
            console.error("Erreur chargement tâches:", error);
            setError("Erreur lors du chargement des tâches.");
        }
    }, []);

    // 3. Un SEUL useEffect pour tout charger proprement
    useEffect(() => {
        const fetchCollaborators = async () => {
            if (userRole === 'MANAGER') {
                try {
                    const response = await axiosInstance.get('manager/team/');
                    setCollaborators(response.data.members || []);
                } catch (err) {
                    console.error("Erreur collaborateurs", err);
                }
            }
        };

        fetchCollaborators();
        fetchTasks();
    }, [fetchTasks, userRole]);

    useEffect(() => {
        // On vérifie si on a un ID et si la référence à l'élément existe dans le DOM
        if (highlightId && highlightedRef.current) {
            const timer = setTimeout(() => {
                highlightedRef.current.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });
            }, 600); // Un délai un peu plus long pour laisser l'animation de Framer Motion se finir

            return () => clearTimeout(timer);
        }
    }, [highlightId, tasks]); // Se déclenche quand l'ID change ou quand les tâches sont chargées

    // 4. Fonctions d'actions
    const deleteTask = async (taskId) => {
        if (window.confirm("Êtes-vous sûr de vouloir supprimer cette tâche ?")) {
            try {
                await axiosInstance.delete(`alerts/tasks/${taskId}/`);
                fetchTasks();
            } catch (error) {
                setError("Impossible de supprimer la tâche.");
            }
        }
    };

    const handleReassign = async (taskId, newMemberId) => {
        try {
            await axiosInstance.patch(`alerts/tasks/${taskId}/`, { assigned_to: newMemberId });
            fetchTasks();
        } catch (error) {
            setError("Erreur lors de la réassignation.");
        }
    };

    const statusLabel = {
        pending: "En attente",
        in_progress: "En cours",
        completed: "À valider",
        validated: "Terminé",
        rejected: "Correction demandée",
    };

    const today = new Date().toISOString().split('T')[0];

    const closeModal = () => {
        setSelectedTask(null);
        setShowFeedbackField(false);
        setFeedbackText("");
    };

    // 5. FILTRAGE des tâches
    // CORRECTION : On fait confiance au Backend (get_queryset) qui filtre déjà par utilisateur.
    // On s'assure simplement que tasks est bien un tableau.
    const filteredTasks = Array.isArray(tasks) ? tasks : [];

    const handleUpdateTask = async (newStatus) => {
        try {
            const payload = {
                status: newStatus,
                // Si c'est l'analyste, il envoie son rapport
                ...(userRole === 'ANALYSTE' && { report: selectedTask.report }),
                // Si c'est le manager, il envoie son feedback
                ...(userRole === 'MANAGER' && { manager_feedback: feedbackText })
            };

            await axiosInstance.patch(`alerts/tasks/${selectedTask.id}/`, payload);
            fetchTasks(); // Rafraîchir la liste
            closeModal();
        } catch (err) {
            setError("Erreur lors de la mise à jour de la tâche.");
        }
    };

    // Nouvelle fonction pour sauvegarder sans soumettre au manager
    const saveDraft = async () => {
        try {
            const payload = {
                report: selectedTask.report,
                status: 'in_progress' // Reste en cours pour l'analyste
            };
            await axiosInstance.patch(`alerts/tasks/${selectedTask.id}/`, payload);
            alert("Brouillon enregistré !");
            fetchTasks();
        } catch (err) {
            setError("Erreur lors de la sauvegarde du brouillon.");
        }
    };

    // Dans votre modale, avant le textarea de l'analyste :
    const renderHistory = () => {
        // Si on a un feedback, on l'affiche comme un historique
        if (!selectedTask.manager_feedback) return null;

        return (
            <div className="workflow-history">
                <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '10px' }}>
                    <MessageSquare size={14} /> Historique des échanges
                </label>
                <div className="history-item">
                    <span className="history-user">Manager</span>
                    <span className="history-date">{selectedTask.reviewed_at ? new Date(selectedTask.reviewed_at).toLocaleDateString() : "Récemment"}</span>
                    <span className="history-text">"{selectedTask.manager_feedback}"</span>
                </div>
            </div>
        );
    };

    return (
        <motion.div className="task-container" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="task-header">
                <div>
                    <h1>{userRole === 'MANAGER' ? "Suivi du Travail" : "Mes Missions"}</h1>
                    <p>{userRole === 'MANAGER' ? "Supervisez l'avancement." : "Gérez vos tâches de conformité."}</p>
                </div>
            </div>

            {error && <p className="task-error">{error}</p>}

            <div className="task-content">
                <div className="team-table-wrapper">
                    <table className="team-table">
                        <thead>
                            <tr>
                                <th>Tâche / Texte Juridique</th>
                                <th>Assigné à</th>
                                <th>Échéance</th>
                                <th>Statut</th>
                                <th className="text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredTasks.length === 0 && !error ? (
                                <tr>
                                    <td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>
                                        <ClipboardList size={40} style={{ opacity: 0.3, marginBottom: '10px' }} />
                                        <p>Aucune tâche pour le moment.</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredTasks.map(task => {
                                    const deadline = task.due_date ? task.due_date.split('T')[0] : "";
                                    const isOverdue = deadline && deadline < today && task.status !== "validated";

                                    return (
                                        <tr
                                            key={task.id}
                                            className={String(task.id) === highlightId ? 'highlighted-task' : ''}
                                        >
                                            <td>
                                                <div className="td-task-info">
                                                    <strong>{task.title}</strong>
                                                    <small>{task.legal_text_title || "Réglementation"}</small>
                                                </div>
                                            </td>
                                            <td>
                                                <div className="reassign-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <User size={14} />
                                                    {userRole === 'MANAGER' ? (
                                                        <select
                                                            className="table-select"
                                                            value={task.assigned_to || ""}
                                                            onChange={(e) => handleReassign(task.id, e.target.value)}
                                                        >
                                                            <option value="" disabled>{task.assigned_to_name || "Assigner..."}</option>
                                                            {collaborators.map(userItem => (
                                                                <option key={userItem.id} value={userItem.id}>
                                                                    {userItem.full_name || userItem.email}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    ) : (
                                                        <span>{task.assigned_to_name || "Moi"}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <span className={isOverdue ? 'text-red' : ''} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    <Calendar size={14} /> {deadline || "-"}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`status-badge ${task.status}`}>
                                                    {statusLabel[task.status] || task.status}
                                                </span>
                                            </td>
                                            <td className="text-right">
                                                <div className="table-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                                                    {userRole === 'ANALYSTE' && task.status !== 'validated' && (
                                                        <button onClick={() => setSelectedTask(task)} className="btn-icon-work" title="Travailler">
                                                            <Send size={18} />
                                                        </button>
                                                    )}
                                                    {userRole === 'MANAGER' && task.status === "completed" && (
                                                        <button onClick={() => setSelectedTask(task)} title="Revoir" className="btn-icon-check">
                                                            <ClipboardList size={18} />
                                                        </button>
                                                    )}
                                                    {userRole === 'MANAGER' && (
                                                        <button onClick={() => deleteTask(task.id)} className="text-red" title="Supprimer">
                                                            <Trash2 size={18} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal de validation / rapport */}
            <AnimatePresence>
                {selectedTask && (
                    <div className="modal-overlay">
                        <motion.div
                            className="modal-content"
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                        >
                            <div className="modal-header">
                                <div className="modal-title">
                                    <CheckCircle2 size={24} className="icon-green" />
                                    <h3>{userRole === 'MANAGER' ? "Validation" : "Détails de la mission"}</h3>
                                </div>
                                <button className="close-x" onClick={closeModal}><X size={20} /></button>
                            </div>

                            <div className="modal-body">
                                {/* Section Infos */}
                                <div className="task-info-section">
                                    <div className="info-item">
                                        <span className="info-label">Article :</span>
                                        <span className="info-value"><strong>{selectedTask.title}</strong></span>
                                    </div>
                                    <div className="info-item">
                                        <span className="info-label">Référence :</span>
                                        <span className="info-value">{selectedTask.legal_text_title || "Réglementation"}</span>
                                    </div>
                                </div>

                                <hr className="modal-divider" />

                                {/* Section Action */}
                                <div className="work-section">

                                    {/* TITRE ET SAUVEGARDE (Plus ergonomique) */}
                                    {userRole === 'ANALYSTE' && selectedTask.status !== 'validated' && (
                                        <div className="input-header-row">
                                            <label className="main-label">
                                                <ClipboardList size={18} /> Ma Rédaction Actuelle
                                            </label>
                                            <button className="btn-save-draft" onClick={() => handleUpdateTask(selectedTask.status)}>
                                                Sauvegarder Brouillon
                                            </button>
                                        </div>
                                    )}

                                    {/* ZONE DE SAISIE (Uniquement pour celui qui doit travailler) */}
                                    {((userRole === 'ANALYSTE' && selectedTask.status !== 'validated') ||
                                        (userRole === 'MANAGER' && selectedTask.status === 'completed')) && (
                                            <textarea
                                                className="modal-textarea"
                                                value={userRole === 'ANALYSTE' ? (selectedTask.report?.split('---')[0] || "") : feedbackText}
                                                onChange={(e) => userRole === 'ANALYSTE'
                                                    ? setSelectedTask({ ...selectedTask, report: e.target.value })
                                                    : setFeedbackText(e.target.value)
                                                }
                                                placeholder={userRole === 'ANALYSTE' ? "Rédigez votre analyse..." : "Notez vos remarques ici..."}
                                            />
                                        )}

                                    {/* LE FIL D'ARIANE (Fusion des historiques) */}
                                    <div className="collaboration-history">
                                        <h4 className="history-section-title">Historique des échanges</h4>

                                        {/* On affiche le Feedback du Manager s'il existe */}
                                        {selectedTask.manager_feedback && (
                                            <div className="history-block manager-thread">
                                                <span className="history-badge">Manager</span>
                                                <div className="history-content">{selectedTask.manager_feedback}</div>
                                            </div>
                                        )}

                                        {/* On affiche les archives du Rapport juste en dessous */}
                                        {selectedTask.report?.includes('---') && (
                                            <div className="history-block analyst-thread">
                                                <span className="history-badge">Analyste (Archives)</span>
                                                <div className="history-content">
                                                    {selectedTask.report.substring(selectedTask.report.indexOf('---'))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="modal-footer">
                                <button className="btn-secondary" onClick={closeModal}>Fermer</button>

                                {/* Actions Analyste */}
                                {userRole === 'ANALYSTE' && selectedTask.status !== 'validated' && (
                                    <button
                                        className="btn-primary"
                                        onClick={() => handleUpdateTask('completed')}
                                        disabled={!selectedTask.report || selectedTask.report.length < 5}
                                    >
                                        <Send size={16} /> Soumettre au Manager
                                    </button>
                                )}

                                {/* Actions Manager */}
                                {userRole === 'MANAGER' && selectedTask.status === 'completed' && (
                                    <div className="manager-actions" style={{ display: 'flex', gap: '10px' }}>
                                        <button className="btn-outline-red" onClick={() => handleUpdateTask('rejected')}>
                                            <X size={16} /> Demander correction
                                        </button>
                                        <button className="btn-green" onClick={() => handleUpdateTask('validated')}>
                                            <CheckCircle2 size={16} /> Valider l'analyse
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default TaskManager;