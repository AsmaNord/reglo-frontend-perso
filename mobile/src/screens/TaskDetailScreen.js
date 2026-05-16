import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Alert, 
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard
} from 'react-native';
import { 
  CheckSquare, 
  User, 
  Clock, 
  Send, 
  CheckCircle2, 
  XCircle, 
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
  const [feedback, setFeedback] = useState(initialTask?.manager_feedback || '');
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
      const body = {
        status: newStatus,
        ...(userRole === 'ANALYSTE' && { report: report.trim() }),
        ...(userRole === 'MANAGER' && { manager_feedback: feedback.trim() })
      };

      const idToUse = task?.id || taskId;
      const response = await api.patch(`/alerts/tasks/${idToUse}/`, body);
      
      setTask(response.data);
      Alert.alert('Succès', 'La mission a été mise à jour.');
      
      if (['completed', 'validated', 'rejected'].includes(newStatus)) {
        navigation.goBack();
      }
    } catch (err) {
      console.error(err);
      if (err.response?.status === 401) {
        Alert.alert('Session expirée', 'Votre session a expiré. Veuillez vous reconnecter.');
      } else {
        Alert.alert('Erreur', 'Impossible de mettre à jour la tâche.');
      }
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
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          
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

          {/* HISTORIQUE DE COLLABORATION (Aligné sur le style épuré du Web) */}
          <View style={styles.historyContainer}>
            
            {/* Affichage du Rapport existant */}
            {task.report && !canSubmitReport && (
              <View style={styles.historyBlock}>
                <View style={styles.historyHeaderRow}>
                  <FileText size={16} color="#64748b" />
                  <Text style={styles.historyBadgeAnalyst}>Analyste</Text>
                </View>
                <Text style={styles.historyContentText}>{task.report}</Text>
              </View>
            )}

            {/* Affichage du Feedback du Manager */}
            {task.manager_feedback && !canValidate && (
              <View style={styles.historyBlock}>
                <View style={styles.historyHeaderRow}>
                  <MessageSquare size={16} color="#64748b" />
                  <Text style={styles.historyBadgeManager}>Manager</Text>
                </View>
                <Text style={styles.historyContentText}>{task.manager_feedback}</Text>
              </View>
            )}
          </View>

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

          {/* ACTIONS MANAGER : Valider ou Rejeter (Style REGLO Pro & Epuré) */}
          {canValidate && (
            <View style={styles.actionSection}>
              <Text style={styles.labelInput}>Votre feedback à l'analyste :</Text>
              <TextInput
                style={[styles.input, { minHeight: 90 }]}
                placeholder="Notez vos remarques ici (ex: Précisez l'article 4...)"
                value={feedback}
                onChangeText={setFeedback}
                multiline
              />
              <View style={styles.validateRow}>
                {/* Bouton Corriger en style Contour (Outline) moins agressif */}
                <TouchableOpacity style={styles.validateRejectBtn} onPress={() => handleStatusChange('rejected')} disabled={loading}>
                  <XCircle size={18} color="#ef4444" />
                  <Text style={styles.validateRejectText}>Demander correction</Text>
                </TouchableOpacity>
                
                {/* Bouton Valider principal en Vert Plein */}
                <TouchableOpacity style={styles.validateApproveBtn} onPress={() => handleStatusChange('validated')} disabled={loading}>
                  <CheckCircle2 size={18} color="#fff" />
                  <Text style={styles.validateApproveText}>Valider l'analyse</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, paddingBottom: 40 },
  headerCard: { backgroundColor: '#fff', borderRadius: 14, padding: 20, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 18, fontWeight: '700', color: '#001a0d', flex: 1 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6, marginTop: 12 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  desc: { fontSize: 14, color: '#66706b', marginTop: 12, lineHeight: 22 },
  metaRow: { flexDirection: 'row', gap: 15, marginTop: 15, borderTopWidth: 1, borderTopColor: '#f8faf9', paddingTop: 15 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 12, color: '#94a39b' },
  
  // Style Historique Épuré (vibe Web)
  historyContainer: { marginBottom: 20, gap: 14 },
  historyBlock: { backgroundColor: '#fff', borderLeftWidth: 3, borderLeftColor: '#cbd5e1', paddingLeft: 14, paddingVertical: 4 },
  historyHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  historyBadgeAnalyst: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  historyBadgeManager: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  historyContentText: { fontSize: 14, color: '#334155', lineHeight: 22 },
  
  actionSection: { gap: 10, marginTop: 10 },
  labelInput: { fontSize: 14, fontWeight: '600', color: '#64748b', marginLeft: 4 },
  input: { backgroundColor: '#fff', borderRadius: 10, padding: 16, fontSize: 14, color: '#001a0d', borderWidth: 1, borderColor: '#e2e8f0', textAlignVertical: 'top' },
  textArea: { minHeight: 150 },
  actionBtn: { backgroundColor: '#001a0d', padding: 16, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 10 },
  btnDisabled: { opacity: 0.5 },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  
  // Design Boutons Manager mis à jour
  validateRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  validateApproveBtn: { flex: 1, backgroundColor: '#2da464', padding: 16, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  validateApproveText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  validateRejectBtn: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ef4444', padding: 16, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  validateRejectText: { color: '#ef4444', fontWeight: '700', fontSize: 15 },
});