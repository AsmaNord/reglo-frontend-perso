import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Alert, 
  ActivityIndicator 
} from 'react-native';
import { 
  CheckSquare, 
  User, 
  Clock, 
  Send, 
  ThumbsUp, 
  ThumbsDown, 
  FileText,
  MessageSquare
} from 'lucide-react-native';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function TaskDetailScreen({ route, navigation }) {
  // Récupération sécurisée des paramètres
  const { task: initialTask, taskId } = route.params || {};
  const { user } = useAuth();
  const userRole = user?.role || 'ANALYSTE';

  const [task, setTask] = useState(initialTask);
  const [report, setReport] = useState(initialTask?.report || '');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  const isAnalyste = userRole === 'ANALYSTE';
  const isManager = userRole === 'MANAGER';

  // Logique d'affichage des boutons
  const canStart = isAnalyste && task?.status === 'pending';
  const canSubmitReport = isAnalyste && (task?.status === 'in_progress' || task?.status === 'rejected');
  const canValidate = isManager && task?.status === 'completed';

  const handleStatusChange = async (newStatus) => {
    setLoading(true);
    try {
      const body = { status: newStatus };
      
      // Ajout des données selon le contexte
      if (newStatus === 'completed') body.report = report.trim();
      if (newStatus === 'validated' || newStatus === 'rejected') {
        body.manager_feedback = feedback.trim();
      }

      // Utilisation de la route universelle alerts/tasks/
      const idToUse = task?.id || taskId;
      const response = await api.patch(`/alerts/tasks/${idToUse}/`, body);
      
      // Mise à jour locale de l'état
      setTask(response.data);
      
      Alert.alert('Succès', 'La mission a été mise à jour.');
      
      // Retour à la liste si l'action est finale
      if (['completed', 'validated', 'rejected'].includes(newStatus)) {
        navigation.goBack();
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Erreur', 'Impossible de mettre à jour la tâche.');
    } finally {
      setLoading(false);
    }
  };

  const statusColors = {
    pending: { bg: '#f1f5f9', text: '#475569', label: 'En attente' },
    in_progress: { bg: '#fff3cd', text: '#856404', label: 'En cours' },
    completed: { bg: '#d4f5e2', text: '#2da464', label: 'À valider' },
    validated: { bg: '#d1e7ff', text: '#0056b3', label: 'Validée' },
    rejected: { bg: '#fde8e8', text: '#e53935', label: 'À corriger' },
  };

  const sc = statusColors[task?.status] || statusColors.pending;

  if (!task) {
    return (
      <View style={styles.centered}><ActivityIndicator size="large" color="#2da464" /></View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Carte d'en-tête */}
      <View style={styles.headerCard}>
        <View style={styles.titleRow}>
          <CheckSquare size={22} color={sc.text} />
          <Text style={styles.title}>{task.title}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
          <Text style={[styles.statusText, { color: sc.text }]}>{sc.label}</Text>
        </View>
        <Text style={styles.desc}>{task.legal_text_title || "Aucune description juridique fournie."}</Text>
        
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <User size={14} color="#94a39b" />
            <Text style={styles.metaText}>{task.assigned_to_name || "Non assigné"}</Text>
          </View>
          <View style={styles.metaItem}>
            <Clock size={14} color="#94a39b" />
            <Text style={styles.metaText}>{task.due_date || "Sans échéance"}</Text>
          </View>
        </View>
      </View>

      {/* Affichage du Rapport existant (si disponible) */}
      {task.report && !canSubmitReport && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <FileText size={18} color="#001a0d" />
            <Text style={styles.sectionTitle}>Rapport d'analyse</Text>
          </View>
          <Text style={styles.reportText}>{task.report}</Text>
        </View>
      )}

      {/* Affichage du Feedback existant */}
      {task.manager_feedback && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MessageSquare size={18} color="#e53935" />
            <Text style={[styles.sectionTitle, {color: '#e53935'}]}>Instructions du Manager</Text>
          </View>
          <Text style={styles.feedbackText}>{task.manager_feedback}</Text>
        </View>
      )}

      {/* ACTIONS ANALYSTE : Commencer */}
      {canStart && (
        <TouchableOpacity style={styles.actionBtn} onPress={() => handleStatusChange('in_progress')} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionBtnText}>Commencer la mission</Text>}
        </TouchableOpacity>
      )}

      {/* ACTIONS ANALYSTE : Rédiger et Soumettre */}
      {canSubmitReport && (
        <View style={styles.actionSection}>
          <Text style={styles.labelInput}>Votre rapport d'expertise :</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Décrivez votre analyse ici..."
            value={report}
            onChangeText={setReport}
            multiline
          />
          <TouchableOpacity
            style={[styles.actionBtn, !report.trim() && styles.btnDisabled]}
            onPress={() => handleStatusChange('completed')}
            disabled={loading || !report.trim()}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <><Send size={18} color="#fff" /><Text style={styles.actionBtnText}>Soumettre au Manager</Text></>}
          </TouchableOpacity>
        </View>
      )}

      {/* ACTIONS MANAGER : Valider ou Rejeter */}
      {canValidate && (
        <View style={styles.actionSection}>
          <Text style={styles.labelInput}>Votre feedback à l'analyste :</Text>
          <TextInput
            style={[styles.input, { minHeight: 80 }]}
            placeholder="Commentaires (ex: Précisez l'article 4...)"
            value={feedback}
            onChangeText={setFeedback}
            multiline
          />
          <View style={styles.validateRow}>
            <TouchableOpacity style={[styles.validateBtn, styles.validateReject]} onPress={() => handleStatusChange('rejected')} disabled={loading}>
              <ThumbsDown size={18} color="#fff" />
              <Text style={styles.actionBtnText}>Corriger</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.validateBtn, styles.validateApprove]} onPress={() => handleStatusChange('validated')} disabled={loading}>
              <ThumbsUp size={18} color="#fff" />
              <Text style={styles.actionBtnText}>Valider</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, paddingBottom: 40 },
  headerCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#001a0d', flex: 1 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, marginTop: 12 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  desc: { fontSize: 14, color: '#66706b', marginTop: 12, lineHeight: 22 },
  metaRow: { flexDirection: 'row', gap: 15, marginTop: 15, borderTopWidth: 1, borderTopColor: '#f8faf9', paddingTop: 15 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 12, color: '#94a39b' },
  section: { marginBottom: 25 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#001a0d' },
  reportText: { fontSize: 14, color: '#334155', lineHeight: 24, backgroundColor: '#f8faf9', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  feedbackText: { fontSize: 14, color: '#e53935', lineHeight: 22, backgroundColor: '#fff5f5', borderRadius: 14, padding: 16, borderLeftWidth: 4, borderLeftColor: '#e53935' },
  actionSection: { gap: 10 },
  labelInput: { fontSize: 14, fontWeight: '600', color: '#64748b', marginLeft: 4 },
  input: { backgroundColor: '#fff', borderRadius: 14, padding: 16, fontSize: 14, color: '#001a0d', borderWidth: 1, borderColor: '#e2e8f0', textAlignVertical: 'top' },
  textArea: { minHeight: 150 },
  actionBtn: { backgroundColor: '#001a0d', padding: 18, borderRadius: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 10 },
  btnDisabled: { opacity: 0.5 },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  validateRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  validateBtn: { flex: 1, padding: 18, borderRadius: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  validateApprove: { backgroundColor: '#2da464' },
  validateReject: { backgroundColor: '#e53935' },
});