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

    const fetchTasks = useCallback(async () => {
        try {
            const response = await axiosInstance.get('manager/tasks/');
            setTasks(response.data);
        } catch (error) {
            console.error("Erreur chargement tâches:", error);
            setError(error.response?.data?.detail || "Erreur lors du chargement des tâches.");
        }
    }, []);

    useEffect(() => {
        const fetchCollaborators = async () => {
            try {
                const response = await axiosInstance.get('manager/team/');
                setCollaborators(response.data.members || []);
            } catch (err) {
                console.error("Erreur chargement collaborateurs", err);
            }
        };

        fetchCollaborators();
        fetchTasks();
    }, [fetchTasks]);

    const deleteTask = async (taskId) => {
        if (window.confirm("Êtes-vous sûr de vouloir supprimer cette tâche ?")) {
            try {
                await axiosInstance.delete(`manager/tasks/${taskId}/`);
                fetchTasks();
            } catch (error) {
                setError("Impossible de supprimer la tâche.");
            }
        }
    };

    const handleReassign = async (taskId, newMemberId) => {
        try {
            await axiosInstance.patch(`manager/tasks/${taskId}/`, { assigned_to: newMemberId });
            fetchTasks();
        } catch (error) {
            setError("Erreur lors de la réassignation.");
        }
    };

    const updateTask = async (taskId, payload) => {
        try {
            await axiosInstance.patch(`manager/tasks/${taskId}/`, payload);
            closeModal();
            fetchTasks();
        } catch (error) {
            console.error("Erreur mise à jour tâche:", error);
            setError(error.response?.data?.detail || "Mise à jour impossible.");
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

    return (
        <motion.div
            className="task-container"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
        >
            <div className="task-header">
                <div>
                    <h1>Suivi du Travail</h1>
                    <p>Supervisez l'avancement des mises en conformité.</p>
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
                            {tasks.length === 0 && !error ? (
                                <tr>
                                    <td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>
                                        <ClipboardList size={40} style={{ opacity: 0.3, marginBottom: '10px' }} />
                                        <p>Aucune tâche pour le moment.</p>
                                    </td>
                                </tr>
                            ) : (
                                tasks.map(task => {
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
                                                    <select
                                                        className="table-select"
                                                        value={task.assigned_to || ""}
                                                        onChange={(e) => handleReassign(task.id, e.target.value)}
                                                    >
                                                        <option value="" disabled>{task.assigned_to_name || "Assigner..."}</option>
                                                        {collaborators.map(user => (
                                                            <option key={user.id} value={user.id}>{user.full_name || user.email}</option>
                                                        ))}
                                                    </select>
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
                                                    {task.status === "completed" && (
                                                        <button onClick={() => setSelectedTask(task)} title="Revoir le rapport" className="btn-icon-check">
                                                            <ClipboardList size={18} />
                                                        </button>
                                                    )}
                                                    <button onClick={() => deleteTask(task.id)} className="text-red" title="Supprimer">
                                                        <Trash2 size={18} />
                                                    </button>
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
                                    <h3>Validation de Conformité</h3>
                                </div>
                                <button className="close-x" onClick={closeModal}><X size={20} /></button>
                            </div>

                            <div className="modal-body">
                                <div className="task-summary">
                                    <p>Article : <strong>{selectedTask.title}</strong></p>
                                    <p>Responsable : <strong>{selectedTask.assigned_to_name || selectedTask.assigned_to_email}</strong></p>
                                </div>

                                <div className="report-box">
                                    <label><MessageSquare size={14} /> Rapport de l'employé :</label>
                                    <p>"{selectedTask.report || "Aucun rapport soumis."}"</p>
                                </div>

                                {showFeedbackField && (
                                    <motion.div className="feedback-area">
                                        <label>Commentaire de correction :</label>
                                        <textarea
                                            placeholder="Indiquez les points à corriger..."
                                            value={feedbackText}
                                            onChange={(e) => setFeedbackText(e.target.value)}
                                        />
                                    </motion.div>
                                )}
                            </div>

                            <div className="modal-footer">
                                <button className="btn-secondary" onClick={closeModal}>Annuler</button>
                                {!showFeedbackField ? (
                                    <div className="action-btns">
                                        <button className="btn-warn" onClick={() => setShowFeedbackField(true)}>Correction</button>
                                        <button className="btn-primary" onClick={() => updateTask(selectedTask.id, { status: "validated" })}>Valider</button>
                                    </div>
                                ) : (
                                    <button className="btn-danger" onClick={() => updateTask(selectedTask.id, { status: "rejected", manager_feedback: feedbackText })}>
                                        <Send size={16} /> Envoyer
                                    </button>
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