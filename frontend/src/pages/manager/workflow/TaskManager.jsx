import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, AlertCircle, CheckCircle2, ClipboardList, MessageSquare, Send, X } from 'lucide-react';
import axiosInstance from '../../../api/axiosConfig';
import './TaskManager.css';

const TaskManager = () => {
    const [selectedTask, setSelectedTask] = useState(null);
    const [showFeedbackField, setShowFeedbackField] = useState(false);
    const [feedbackText, setFeedbackText] = useState("");
    const [error, setError] = useState("");

    const [tasks, setTasks] = useState([]);

    const statusLabel = {
        pending: "En attente",
        in_progress: "En cours",
        completed: "À valider",
        validated: "Terminé",
        rejected: "Correction demandée",
    };

    const fetchTasks = async () => {
        try {
            const response = await axiosInstance.get('manager/tasks/');
            setTasks(response.data);
        } catch (error) {
            console.error("Erreur chargement tâches:", error);
            setError(error.response?.data?.detail || "Erreur lors du chargement des tâches.");
        }
    };

    useEffect(() => {
        fetchTasks();
    }, []);

    const today = new Date().toISOString().split('T')[0];
    const closeModal = () => {
        setSelectedTask(null);
        setShowFeedbackField(false);
        setFeedbackText("");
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

            <div className="task-list">
                {error && <p className="task-error">{error}</p>}
                {tasks.length === 0 && !error && (
                    <div className="task-row">
                        <div className="task-main">
                            <h4>Aucune tâche pour le moment</h4>
                            <div className="task-meta">
                                <span className="task-user">Les assignations créées depuis un texte juridique apparaîtront ici.</span>
                            </div>
                        </div>
                    </div>
                )}
                {tasks.map(task => {
                    const deadline = task.due_date ? task.due_date.split('T')[0] : "";
                    const isOverdue = task.is_late || (deadline && deadline < today && task.status !== "validated");
                    const isToValidate = task.status === "completed";
                    const displayStatus = statusLabel[task.status] || task.status;
                    
                    return (
                        <motion.div 
                            key={task.id} 
                            className={`task-row ${isOverdue ? 'overdue' : ''}`}
                            whileHover={{ scale: 1.01 }}
                        >
                            <div className="task-main">
                                <span className="task-law-tag">{task.legal_text_title || "Texte réglementaire"}</span>
                                <h4>{task.title}</h4>
                                <div className="task-meta">
                                    <span className="task-user">👤 {task.assigned_to_name || task.assigned_to_email}</span>
                                </div>
                            </div>

                            <div className="task-center">
                                <span className={`deadline-badge ${isOverdue ? 'danger' : ''}`}>
                                    <Calendar size={14} />
                                    {deadline || "-"}
                                    {isOverdue && <span className="alert-text">RETARD</span>}
                                </span>
                            </div>

                            <div className="task-right">
                                {isToValidate ? (
                                    <button className="btn-review" onClick={() => setSelectedTask(task)}>
                                        <ClipboardList size={16} /> Revoir Rapport
                                    </button>
                                ) : (
                                    <div className="action-btns">
                                        <span className={`status-text ${task.status.replace(/\s+/g, '-').toLowerCase()}`}>
                                            {displayStatus}
                                        </span>
                                        {task.status === "pending" && (
                                            <button className="btn-review" onClick={() => updateTask(task.id, { status: "in_progress" })}>
                                                Démarrer
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    );
                })}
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
                                    <p>"{selectedTask.report}"</p>
                                </div>

                                {showFeedbackField && (
                                    <motion.div 
                                        className="feedback-area"
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                    >
                                        <label>Commentaire de correction :</label>
                                        <textarea 
                                            placeholder="Ex: Précisez la date de fin des tests..."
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
                                        <button className="btn-warn" onClick={() => setShowFeedbackField(true)}>
                                            Demander correction
                                        </button>
                                        <button
                                            className="btn-primary"
                                            onClick={() => updateTask(selectedTask.id, { status: "validated" })}
                                        >
                                            Valider & Clôturer
                                        </button>
                                    </div>
                                ) : (
                                    <button 
                                        className="btn-danger"
                                        onClick={() => updateTask(selectedTask.id, { status: "rejected", manager_feedback: feedbackText })}
                                    >
                                        <Send size={16} /> Envoyer la demande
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
