import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, AlertCircle, CheckCircle2, ClipboardList, MessageSquare, Send, X } from 'lucide-react';
import './TaskManager.css';

const TaskManager = () => {
    const [selectedTask, setSelectedTask] = useState(null);
    const [showFeedbackField, setShowFeedbackField] = useState(false);
    const [feedbackText, setFeedbackText] = useState("");

    const [tasks, setTasks] = useState([
        { id: 1, sectionTitle: "Article 2 - Sanctions", assignedTo: "Ahmed", deadline: "2026-04-15", status: "En cours", law: "Loi n° 24-05", report: "" },
        { id: 2, sectionTitle: "Article 5 - Maintenance", assignedTo: "Sara", deadline: "2026-04-20", status: "À valider", law: "Loi n° 24-05", report: "L'installation est conforme aux nouvelles normes de sécurité incendie. Tous les capteurs ont été vérifiés." },
        { id: 3, sectionTitle: "Annexe A - Normes", assignedTo: "Ahmed", deadline: "2026-05-10", status: "En cours", law: "Décret 22-10", report: "" },
    ]);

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

            <div className="task-list">
                {tasks.map(task => {
                    const isOverdue = task.deadline < today && task.status !== "Terminé";
                    const isToValidate = task.status === "À valider";
                    
                    return (
                        <motion.div 
                            key={task.id} 
                            className={`task-row ${isOverdue ? 'overdue' : ''}`}
                            whileHover={{ scale: 1.01 }}
                        >
                            <div className="task-main">
                                <span className="task-law-tag">{task.law}</span>
                                <h4>{task.sectionTitle}</h4>
                                <div className="task-meta">
                                    <span className="task-user">👤 {task.assignedTo}</span>
                                </div>
                            </div>

                            <div className="task-center">
                                <span className={`deadline-badge ${isOverdue ? 'danger' : ''}`}>
                                    <Calendar size={14} />
                                    {task.deadline}
                                    {isOverdue && <span className="alert-text">RETARD</span>}
                                </span>
                            </div>

                            <div className="task-right">
                                {isToValidate ? (
                                    <button className="btn-review" onClick={() => setSelectedTask(task)}>
                                        <ClipboardList size={16} /> Revoir Rapport
                                    </button>
                                ) : (
                                    <span className={`status-text ${task.status.replace(/\s+/g, '-').toLowerCase()}`}>
                                        {task.status}
                                    </span>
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
                                    <p>Article : <strong>{selectedTask.sectionTitle}</strong></p>
                                    <p>Responsable : <strong>{selectedTask.assignedTo}</strong></p>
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
                                        <button className="btn-primary">
                                            Valider & Clôturer
                                        </button>
                                    </div>
                                ) : (
                                    <button 
                                        className="btn-danger"
                                        onClick={() => { console.log("Refus envoyé :", feedbackText); closeModal(); }}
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