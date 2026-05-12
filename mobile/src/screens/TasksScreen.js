import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ActivityIndicator, Alert } from 'react-native';
import { CheckSquare, User, Clock, ChevronRight, Filter } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';

const STATUS_OPTIONS = [
  { key: 'all', label: 'Toutes' },
  { key: 'pending', label: 'En attente' },
  { key: 'in_progress', label: 'En cours' },
  { key: 'completed', label: 'Terminées' },
  { key: 'validated', label: 'Validées' },
  { key: 'rejected', label: 'Rejetées' },
];

export default function TasksScreen({ navigation }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');

  useFocusEffect(
    useCallback(() => { fetchTasks(); }, [filter])
  );

  const fetchTasks = async () => {
    try {
      const path = filter !== 'all' ? `/alerts/tasks/?status=${filter}` : '/alerts/tasks/';
      const data = await api.get(path);
      setTasks(Array.isArray(data) ? data : data?.results || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => { setRefreshing(true); fetchTasks(); };

  const statusColors = {
    pending: { bg: '#f8faf9', text: '#66706b' },
    in_progress: { bg: '#fff3cd', text: '#856404' },
    completed: { bg: '#d4f5e2', text: '#2da464' },
    validated: { bg: '#d4f5e2', text: '#2da464' },
    rejected: { bg: '#fde8e8', text: '#e53935' },
  };

  const renderItem = ({ item }) => {
    const sc = statusColors[item.status] || statusColors.pending;
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('TaskDetail', { taskId: item.id, task: item })}
      >
        <View style={styles.cardHeader}>
          <CheckSquare size={18} color={sc.text} />
          <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
        </View>
        {item.description && <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>}
        <View style={styles.cardFooter}>
          {item.assigned_to_email && (
            <View style={styles.footerItem}>
              <User size={12} color="#94a39b" />
              <Text style={styles.footerText}>{item.assigned_to_email}</Text>
            </View>
          )}
          {item.due_date && (
            <View style={styles.footerItem}>
              <Clock size={12} color="#94a39b" />
              <Text style={styles.footerText}>{item.due_date}</Text>
            </View>
          )}
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>{item.status.replace('_', ' ')}</Text>
          </View>
        </View>
        <ChevronRight size={14} color="#94a39b" style={{ position: 'absolute', right: 15, top: 20 }} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Nouveau Header Interne avec Titre de page */}
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Mes Missions</Text>
      </View>

      <View style={styles.filterRow}>
        {STATUS_OPTIONS.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#2da464" style={{ marginTop: 50 }} />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 20, paddingTop: 10, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2da464']} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <CheckSquare size={48} color="#eef2f0" />
              <Text style={{ color: '#94a39b', marginTop: 15, fontSize: 16 }}>Aucune tâche</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  // Nouveaux styles pour le titre interne
  header: { paddingHorizontal: 20, marginTop: 20 },
  pageTitle: { fontSize: 28, fontWeight: '900', color: '#001a0d', letterSpacing: -1 },
  
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 5, gap: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f8faf9', borderWidth: 1, borderColor: '#eef2f0' },
  filterChipActive: { backgroundColor: '#001a0d', borderColor: '#001a0d' },
  filterText: { fontSize: 12, fontWeight: '600', color: '#66706b' },
  filterTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 18, marginBottom: 12, borderWidth: 1, borderColor: '#eef2f0' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#001a0d' },
  cardDesc: { fontSize: 13, color: '#66706b', marginTop: 6, marginLeft: 28, lineHeight: 18 },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10, marginLeft: 28, alignItems: 'center' },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 11, color: '#94a39b' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
});