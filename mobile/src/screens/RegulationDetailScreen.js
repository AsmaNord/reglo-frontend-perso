import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Calendar, Building, Bookmark, User, Clock, Send, ChevronRight } from 'lucide-react-native';
import { Picker } from '@react-native-picker/picker';
import api from '../api/client';

export default function RegulationDetailScreen({ route, navigation }) {
  // Récupération sécurisée de l'ID du texte (on vérifie item.legal_text?.id en priorité)
  const { matchId, item } = route.params;
  const legalTextId = item?.legal_text?.id || item?.id || matchId;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [team, setTeam] = useState([]);
  const [showAssign, setShowAssign] = useState(false);
  const [assignData, setAssignData] = useState({ title: '', description: '', due_date: '', assigned_to: '' });
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    fetchDetail();
    fetchTeam();
  }, [legalTextId]); // Utilise l'ID du texte juridique pour le rafraîchissement

  const fetchDetail = async () => {
    try {
      // Utilisation de l'URL alignée avec le Web : /manager/legal-texts/{id}/
      const detail = await api.get(`/manager/legal-texts/${legalTextId}/`);
      setData(detail);
    } catch (err) {
      console.error("Erreur API détail:", err);
      Alert.alert('Erreur', 'Impossible de charger le détail du texte');
    } finally { setLoading(false); }
  };

  const fetchTeam = async () => {
    try {
      const t = await api.get('/manager/team/');
      setTeam(t?.members || []);
    } catch { }
  };

  const handleAssign = async () => {
    if (!assignData.title || !assignData.assigned_to) {
      Alert.alert('Champs requis', 'Titre et membre requis');
      return;
    }
    setAssigning(true);
    try {
      // Assignation basée sur l'ID du texte légal
      await api.post(`/manager/legal-texts/${legalTextId}/assign/`, assignData);
      Alert.alert('Succès', 'Tâche assignée');
      setShowAssign(false);
      setAssignData({ title: '', description: '', due_date: '', assigned_to: '' });
      fetchDetail(); // Recharger pour voir la nouvelle tâche
    } catch (err) {
      Alert.alert('Erreur', "Échec de l'assignation");
    } finally { setAssigning(false); }
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#2da464" /></View>;
  }

  const lt = data || {};
  const tasks = data?.tasks || [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <Text style={styles.title}>{lt.title || lt.normalized_title || 'Sans titre'}</Text>
        <View style={styles.metaRow}>
          {lt.institution && <View style={styles.metaItem}><Building size={14} color="#94a39b" /><Text style={styles.metaText}>{lt.institution}</Text></View>}
          {lt.nature && <View style={styles.metaItem}><Bookmark size={14} color="#94a39b" /><Text style={styles.metaText}>{lt.nature}</Text></View>}
          {lt.publication_date && <View style={styles.metaItem}><Calendar size={14} color="#94a39b" /><Text style={styles.metaText}>{lt.publication_date}</Text></View>}
        </View>
        {lt.text_reference && <Text style={styles.ref}>Réf: {lt.text_reference}</Text>}
      </View>

      {(lt.raw_text || lt.content) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contenu</Text>
          <Text style={styles.bodyText} numberOfLines={20}>{lt.raw_text || lt.content}</Text>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Tâches ({tasks.length})</Text>
          <TouchableOpacity style={styles.assignBtn} onPress={() => setShowAssign(!showAssign)}>
            <Text style={styles.assignBtnText}>{showAssign ? 'Annuler' : 'Assigner'}</Text>
          </TouchableOpacity>
        </View>

        {showAssign && (
          <View style={styles.assignForm}>
            <TextInput style={styles.input} placeholder="Titre de la tâche" placeholderTextColor="#94a39b" value={assignData.title} onChangeText={(v) => setAssignData({ ...assignData, title: v })} />
            <TextInput style={[styles.input, styles.textArea]} placeholder="Description (optionnelle)" placeholderTextColor="#94a39b" value={assignData.description} onChangeText={(v) => setAssignData({ ...assignData, description: v })} multiline numberOfLines={3} />
            <TextInput style={styles.input} placeholder="Date limite (YYYY-MM-DD)" placeholderTextColor="#94a39b" value={assignData.due_date} onChangeText={(v) => setAssignData({ ...assignData, due_date: v })} />
            <View style={styles.pickerContainer}>
              <Picker selectedValue={assignData.assigned_to} onValueChange={(v) => setAssignData({ ...assignData, assigned_to: v })} style={styles.picker}>
                <Picker.Item label="Sélectionner un membre..." value="" />
                {team.filter(m => m.role === 'ANALYSTE').map(m => (
                  <Picker.Item key={m.id} label={`${m.email}`} value={m.id} />
                ))}
              </Picker>
            </View>
            <TouchableOpacity style={styles.submitBtn} onPress={handleAssign} disabled={assigning}>
              {assigning ? <ActivityIndicator color="#fff" /> : <><Send size={16} color="#fff" /><Text style={styles.submitBtnText}>Confirmer</Text></>}
            </TouchableOpacity>
          </View>
        )}

        {tasks.length === 0 ? (
          <Text style={styles.emptyText}>Aucune tâche assignée</Text>
        ) : (
          tasks.map((task) => (
            <TouchableOpacity key={task.id} style={styles.taskCard} onPress={() => navigation.navigate('TaskDetail', { taskId: task.id, task })}>
              <View style={styles.taskHeader}>
                <Text style={styles.taskTitle}>{task.title}</Text>
                <View style={[styles.statusBadge, { backgroundColor: task.status === 'completed' || task.status === 'validated' ? '#d4f5e2' : task.status === 'rejected' ? '#fde8e8' : '#fff3cd' }]}>
                  <Text style={[styles.statusText, { color: task.status === 'completed' || task.status === 'validated' ? '#2da464' : task.status === 'rejected' ? '#e53935' : '#856404' }]}>{task.status}</Text>
                </View>
              </View>
              {task.assigned_to_email && (
                <View style={[styles.metaRow, { marginTop: 8 }]}>
                  <User size={12} color="#94a39b" />
                  <Text style={styles.metaText}>{task.assigned_to_email}</Text>
                </View>
              )}
              <ChevronRight size={14} color="#94a39b" style={{ position: 'absolute', right: 15, top: 20 }} />
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  content: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fcfdfc' },
  headerCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  title: { fontSize: 18, fontWeight: '800', color: '#001a0d', lineHeight: 26 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#66706b' },
  ref: { fontSize: 12, color: '#94a39b', marginTop: 8 },
  section: { marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d' },
  bodyText: { fontSize: 14, color: '#66706b', lineHeight: 22, backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#eef2f0' },
  assignBtn: { backgroundColor: '#001a0d', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  assignBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  assignForm: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#2da464', gap: 12, marginBottom: 15 },
  input: { backgroundColor: '#f8faf9', borderRadius: 12, padding: 14, fontSize: 14, color: '#001a0d', borderWidth: 1, borderColor: '#eef2f0' },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  pickerContainer: { backgroundColor: '#f8faf9', borderRadius: 12, borderWidth: 1, borderColor: '#eef2f0', overflow: 'hidden' },
  picker: { height: 50, color: '#001a0d' },
  submitBtn: { backgroundColor: '#001a0d', padding: 14, borderRadius: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  submitBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  emptyText: { color: '#94a39b', textAlign: 'center', padding: 20 },
  taskCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: '#eef2f0', position: 'relative' },
  taskHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  taskTitle: { fontSize: 15, fontWeight: '600', color: '#001a0d', flex: 1, marginRight: 40 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
});