import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  RefreshControl, 
  ActivityIndicator, 
} from 'react-native';
import { CheckSquare, User, Clock, ChevronRight } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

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
  const { user } = useAuth();

  const fetchTasks = async () => {
    try {
      const path = filter !== 'all' ? `/alerts/tasks/?status=${filter}` : '/alerts/tasks/';
      
      // CORRECTION : Ton client.js renvoie directement le JSON, pas un objet avec une clé .data
      const responseData = await api.get(path);
      
      // Vérification si c'est une liste directe ou une réponse paginée (Django Rest Framework)
      const finalTasks = Array.isArray(responseData) 
        ? responseData 
        : (responseData?.results || []);
        
      setTasks(finalTasks);
    } catch (err) {
      console.error("Erreur fetchTasks:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => { 
      fetchTasks(); 
    }, [filter])
  );

  const onRefresh = () => { 
    setRefreshing(true); 
    fetchTasks(); 
  };

  const statusColors = {
    pending: { bg: '#f1f5f9', text: '#475569', label: 'En attente' },
    in_progress: { bg: '#fff3cd', text: '#856404', label: 'En cours' },
    completed: { bg: '#d4f5e2', text: '#2da464', label: 'Soumise' },
    validated: { bg: '#d1e7ff', text: '#0056b3', label: 'Validée' },
    rejected: { bg: '#fde8e8', text: '#e53935', label: 'À corriger' },
  };

  const renderItem = ({ item }) => {
    const sc = statusColors[item.status] || statusColors.pending;
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('TaskDetail', { 
          taskId: item.id, 
          task: item,
          userRole: user?.role || 'ANALYSTE'
        })}
      >
        <View style={styles.cardHeader}>
          <CheckSquare size={18} color={sc.text} />
          <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
        </View>

        <Text style={styles.cardDesc} numberOfLines={2}>
          {item.legal_text_title || item.description || "Détails de la mission..."}
        </Text>

        <View style={styles.cardFooter}>
          <View style={styles.footerItem}>
            <User size={12} color="#94a39b" />
            <Text style={styles.footerText}>{item.assigned_to_name || "Assigné"}</Text>
          </View>
          
          <View style={styles.footerItem}>
            <Clock size={12} color="#94a39b" />
            <Text style={styles.footerText}>{item.due_date || "Sans date"}</Text>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>{sc.label}</Text>
          </View>
        </View>
        <ChevronRight size={14} color="#94a39b" style={{ position: 'absolute', right: 15, top: 20 }} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Mes Missions</Text>
        <Text style={styles.subTitle}>Veille réglementaire REGLO</Text>
      </View>

      <View style={styles.filterRow}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={STATUS_OPTIONS}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.filterChip, filter === item.key && styles.filterChipActive]}
              onPress={() => {
                setLoading(true);
                setFilter(item.key);
              }}
            >
              <Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2da464" />
        </View>
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2da464']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <CheckSquare size={48} color="#eef2f0" />
              <Text style={styles.emptyText}>Aucune mission trouvée</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  header: { paddingHorizontal: 20, marginTop: 20, marginBottom: 10 },
  pageTitle: { fontSize: 28, fontWeight: '900', color: '#001a0d', letterSpacing: -1 },
  subTitle: { fontSize: 14, color: '#66706b', marginTop: 4 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  filterRow: { paddingLeft: 20, marginVertical: 10, height: 40 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f8faf9', borderWidth: 1, borderColor: '#eef2f0', marginRight: 8 },
  filterChipActive: { backgroundColor: '#001a0d', borderColor: '#001a0d' },
  filterText: { fontSize: 12, fontWeight: '600', color: '#66706b' },
  filterTextActive: { color: '#fff' },
  listContent: { padding: 20, paddingTop: 10, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 18, marginBottom: 12, borderWidth: 1, borderColor: '#eef2f0', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#001a0d' },
  cardDesc: { fontSize: 13, color: '#66706b', marginTop: 6, marginLeft: 28, lineHeight: 18 },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 15, marginLeft: 28, alignItems: 'center' },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 11, color: '#94a39b' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  emptyContainer: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#94a39b', marginTop: 15, fontSize: 16 }
});