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
                                        <tr key={task.id}>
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
                        <motion.div className="modal-content" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
                            <div className="modal-header">
                                <div className="modal-title">
                                    <CheckCircle2 size={24} className="icon-green" />
                                    <h3>{userRole === 'MANAGER' ? "Validation" : "Détails de la mission"}</h3>
                                </div>
                                <button className="close-x" onClick={closeModal}><X size={20} /></button>
                            </div>
                            <div className="modal-body">
                                <p>Article : <strong>{selectedTask.title}</strong></p>
                                <div className="report-box">
                                    <label>Rapport :</label>
                                    <p>{selectedTask.report || "Aucun rapport."}</p>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button className="btn-secondary" onClick={closeModal}>Fermer</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default TaskManager;