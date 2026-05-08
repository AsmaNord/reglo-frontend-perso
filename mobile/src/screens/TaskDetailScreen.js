import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { CheckSquare, User, Clock, Send, ThumbsUp, ThumbsDown, FileText } from 'lucide-react-native';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function TaskDetailScreen({ route, navigation }) {
  const { task: initialTask } = route.params;
  const { userRole } = useAuth();
  const [task, setTask] = useState(initialTask);
  const [report, setReport] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  const isAnalyste = userRole === 'ANALYSTE';
  const isManager = userRole === 'MANAGER';

  const canSubmitReport = isAnalyste && task.status === 'in_progress';
  const canValidate = isManager && task.status === 'completed' && task.report;
  const canStart = isAnalyste && task.status === 'pending';

  const handleStatusChange = async (newStatus) => {
    setLoading(true);
    try {
      const body = { status: newStatus };
      if (newStatus === 'completed' && report.trim()) body.report = report.trim();
      if ((newStatus === 'validated' || newStatus === 'rejected') && feedback.trim()) body.manager_feedback = feedback.trim();
      await api.patch(`/manager/tasks/${task.id}/`, body);
      setTask({ ...task, status: newStatus, report: newStatus === 'completed' ? (report || task.report) : task.report });
      Alert.alert('Succès', `Tâche ${newStatus === 'validated' ? 'validée' : newStatus === 'rejected' ? 'rejetée' : newStatus === 'in_progress' ? 'démarrée' : newStatus === 'completed' ? 'soumise' : ''}`);
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally { setLoading(false); }
  };

  const statusColors = {
    pending: { bg: '#f8faf9', text: '#66706b', label: 'En attente' },
    in_progress: { bg: '#fff3cd', text: '#856404', label: 'En cours' },
    completed: { bg: '#d4f5e2', text: '#2da464', label: 'Soumise' },
    validated: { bg: '#d4f5e2', text: '#2da464', label: 'Validée' },
    rejected: { bg: '#fde8e8', text: '#e53935', label: 'Rejetée' },
  };
  const sc = statusColors[task.status] || statusColors.pending;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <View style={styles.titleRow}>
          <CheckSquare size={22} color={sc.text} />
          <Text style={styles.title}>{task.title}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
          <Text style={[styles.statusText, { color: sc.text }]}>{sc.label}</Text>
        </View>
        {task.description && <Text style={styles.desc}>{task.description}</Text>}
        <View style={styles.metaRow}>
          {task.assigned_to_email && <View style={styles.metaItem}><User size={14} color="#94a39b" /><Text style={styles.metaText}>{task.assigned_to_email}</Text></View>}
          {task.due_date && <View style={styles.metaItem}><Clock size={14} color="#94a39b" /><Text style={styles.metaText}>Échéance: {task.due_date}</Text></View>}
        </View>
      </View>

      {task.report && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <FileText size={16} color="#001a0d" />
            <Text style={styles.sectionTitle}>Rapport soumis</Text>
          </View>
          <Text style={styles.reportText}>{task.report}</Text>
        </View>
      )}

      {task.manager_feedback && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Feedback manager</Text>
          <Text style={styles.feedbackText}>{task.manager_feedback}</Text>
        </View>
      )}

      {canStart && (
        <TouchableOpacity style={styles.actionBtn} onPress={() => handleStatusChange('in_progress')} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionBtnText}>Commencer la tâche</Text>}
        </TouchableOpacity>
      )}

      {canSubmitReport && (
        <View style={styles.actionSection}>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Rédigez votre rapport d'analyse..."
            placeholderTextColor="#94a39b"
            value={report}
            onChangeText={setReport}
            multiline
            numberOfLines={6}
          />
          <TouchableOpacity
            style={[styles.actionBtn, !report.trim() && styles.btnDisabled]}
            onPress={() => handleStatusChange('completed')}
            disabled={loading || !report.trim()}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <><Send size={16} color="#fff" /><Text style={styles.actionBtnText}>Soumettre le rapport</Text></>}
          </TouchableOpacity>
        </View>
      )}

      {canValidate && (
        <View style={styles.actionSection}>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Feedback (optionnel)"
            placeholderTextColor="#94a39b"
            value={feedback}
            onChangeText={setFeedback}
            multiline
            numberOfLines={3}
          />
          <View style={styles.validateRow}>
            <TouchableOpacity style={[styles.validateBtn, styles.validateApprove]} onPress={() => handleStatusChange('validated')} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <><ThumbsUp size={16} color="#fff" /><Text style={styles.actionBtnText}>Valider</Text></>}
            </TouchableOpacity>
            <TouchableOpacity style={[styles.validateBtn, styles.validateReject]} onPress={() => handleStatusChange('rejected')} disabled={loading}>
              <ThumbsDown size={16} color="#fff" /><Text style={styles.actionBtnText}>Rejeter</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  content: { padding: 20, paddingBottom: 40 },
  headerCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#001a0d', flex: 1 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10, marginTop: 12 },
  statusText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  desc: { fontSize: 14, color: '#66706b', marginTop: 12, lineHeight: 20 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 15, marginTop: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, color: '#66706b' },
  section: { marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d', marginBottom: 10 },
  reportText: { fontSize: 14, color: '#66706b', lineHeight: 22, backgroundColor: '#f8faf9', borderRadius: 14, padding: 16 },
  feedbackText: { fontSize: 14, color: '#66706b', lineHeight: 22, backgroundColor: '#fde8e8', borderRadius: 14, padding: 16, borderLeftWidth: 3, borderLeftColor: '#e53935' },
  actionSection: { gap: 12, marginBottom: 20 },
  input: { backgroundColor: '#f8faf9', borderRadius: 14, padding: 16, fontSize: 14, color: '#001a0d', borderWidth: 1, borderColor: '#eef2f0' },
  textArea: { minHeight: 120, textAlignVertical: 'top' },
  actionBtn: { backgroundColor: '#001a0d', padding: 16, borderRadius: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  btnDisabled: { opacity: 0.5 },
  actionBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  validateRow: { flexDirection: 'row', gap: 12 },
  validateBtn: { flex: 1, padding: 16, borderRadius: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  validateApprove: { backgroundColor: '#2da464' },
  validateReject: { backgroundColor: '#e53935' },
});
