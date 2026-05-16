import React, { useState, useCallback, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  RefreshControl, 
  ActivityIndicator, 
  TextInput,
  Alert,
  ScrollView
} from 'react-native';
import { 
  CheckSquare, 
  User, 
  Clock, 
  ChevronRight, 
  Search, 
  Trash2, 
  SlidersHorizontal,
  X
} from 'lucide-react-native';
import { useFocusEffect, useRoute } from '@react-navigation/native'; // <--- Ajout de useRoute
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const STATUS_OPTIONS = [
  { key: 'all', label: 'Tous statuts' },
  { key: 'pending', label: 'En attente' },
  { key: 'in_progress', label: 'En cours' },
  { key: 'completed', label: 'À valider' },
  { key: 'validated', label: 'Terminé' },
  { key: 'rejected', label: 'À corriger' },
];

const URGENCY_OPTIONS = [
  { key: 'ALL', label: 'Toutes échéances' },
  { key: 'URGENT', label: 'Moins de 48h' },
  { key: 'OVERDUE', label: 'En retard' },
];

export default function TasksScreen({ navigation }) {
  const { user } = useAuth();
  const route = useRoute(); // <--- Accès aux paramètres de navigation envoyés au clic
  const userRole = user?.role || 'ANALYSTE';
  const isManager = userRole === 'MANAGER';

  const [tasks, setTasks] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Variable de stockage pour l'ID à surligner
  const highlightTaskId = route.params?.highlightTaskId;

  // État pour afficher/masquer le panneau de filtrage
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  // États des filtres
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterUrgency, setFilterUrgency] = useState('ALL');
  const [filterMember, setFilterMember] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState("");

  // Effet pour effacer l'effet jaune après 3 secondes
  useEffect(() => {
    if (highlightTaskId) {
      const timer = setTimeout(() => {
        // Efface le paramètre dans la navigation pour arrêter le surbrillance
        navigation.setParams({ highlightTaskId: undefined });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [highlightTaskId]);

  const fetchTasks = async () => {
    try {
      const responseData = await api.get('/alerts/tasks/');
      const finalTasks = Array.isArray(responseData) ? responseData : (responseData?.results || []);
      setTasks(finalTasks);
    } catch (err) {
      console.error("Erreur fetchTasks:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isManager) {
      const fetchCollaborators = async () => {
        try {
          const response = await api.get('/manager/team/');
          setCollaborators(response?.members || []);
        } catch (err) {
          console.error("Erreur collaborateurs:", err);
        }
      };
      fetchCollaborators();
    }
  }, [isManager]);

  useFocusEffect(
    useCallback(() => { fetchTasks(); }, [])
  );

  const onRefresh = () => { 
    setRefreshing(true); 
    fetchTasks(); 
  };

  const handleDeleteTask = (taskId) => {
    Alert.alert(
      "Supprimer la tâche ?",
      "Cette action est irréversible.",
      [
        { text: "Annuler", style: "cancel" },
        { 
          text: "Supprimer", 
          style: "destructive", 
          onPress: async () => {
            try {
              await api.delete(`/alerts/tasks/${taskId}/`);
              fetchTasks();
            } catch (err) {
              Alert.alert("Erreur", "Impossible de supprimer la tâche.");
            }
          }
        }
      ]
    );
  };

  // Indicateur si des filtres avancés sont actifs
  const hasActiveFilters = filterStatus !== 'all' || filterUrgency !== 'ALL' || filterMember !== 'ALL';

  const getFilteredTasks = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const nowTime = new Date().getTime();
    const fortyEightHoursFromNow = nowTime + (48 * 60 * 60 * 1000);

    return tasks.filter(task => {
      const matchStatus = filterStatus === 'all' || task.status === filterStatus;
      const matchMember = filterMember === 'ALL' || String(task.assigned_to) === String(filterMember);
      
      const searchLower = searchQuery.toLowerCase();
      const matchSearch = searchQuery === "" ||
        task.title.toLowerCase().includes(searchLower) ||
        (task.legal_text_title && task.legal_text_title.toLowerCase().includes(searchLower));

      let matchUrgency = true;
      if (task.due_date) {
        const taskTime = new Date(task.due_date).getTime();
        const deadlineStr = task.due_date.split('T')[0];

        if (filterUrgency === 'OVERDUE') {
          matchUrgency = deadlineStr < todayStr && task.status !== 'validated';
        } else if (filterUrgency === 'URGENT') {
          matchUrgency = taskTime <= fortyEightHoursFromNow && taskTime >= nowTime && task.status !== 'validated';
        }
      } else if (filterUrgency !== 'ALL') {
        matchUrgency = false;
      }

      return matchStatus && matchMember && matchSearch && matchUrgency;
    });
  };

  const statusColors = {
    pending: { bg: '#f1f5f9', text: '#475569', label: 'En attente' },
    in_progress: { bg: '#fff3cd', text: '#856404', label: 'En cours' },
    completed: { bg: '#d4f5e2', text: '#2da464', label: 'À valider' },
    validated: { bg: '#d1e7ff', text: '#0056b3', label: 'Terminé' },
    rejected: { bg: '#fde8e8', text: '#e53935', label: 'À corriger' },
  };

  const renderItem = ({ item }) => {
    const sc = statusColors[item.status] || statusColors.pending;
    const todayStr = new Date().toISOString().split('T')[0];
    const deadlineStr = item.due_date ? item.due_date.split('T')[0] : "";
    const isOverdue = deadlineStr && deadlineStr < todayStr && item.status !== "validated";

    // Vérification si cette carte est la cible de la notification
    const isHighlighted = String(item.id) === String(highlightTaskId);

    return (
      <View style={styles.cardContainer}>
        <TouchableOpacity
          // Application dynamique du fond jaune si isHighlighted est vrai
          style={[styles.card, isHighlighted && styles.cardHighlighted]}
          onPress={() => navigation.navigate('TaskDetail', { 
            taskId: item.id, 
            task: item,
            userRole: userRole
          })}
        >
          <View style={styles.cardHeader}>
            <CheckSquare size={16} color={sc.text} />
            <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
          </View>

          <Text style={styles.cardDesc} numberOfLines={1}>
            {item.legal_text_title || "Réglementation..."}
          </Text>

          <View style={styles.cardFooter}>
            <View style={styles.footerItem}>
              <User size={11} color="#94a39b" />
              <Text style={styles.footerText}>{item.assigned_to_name || "Moi"}</Text>
            </View>
            
            <View style={styles.footerItem}>
              <Clock size={11} color={isOverdue ? '#e53935' : '#94a39b'} />
              <Text style={[styles.footerText, isOverdue && styles.textRed]}>
                {deadlineStr || "-"}
              </Text>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
              <Text style={[styles.statusText, { color: sc.text }]}>{sc.label}</Text>
            </View>
          </View>
          <ChevronRight size={14} color="#cbd5e1" style={styles.arrowIcon} />
        </TouchableOpacity>

        {isManager && (
          <TouchableOpacity style={styles.deleteButton} onPress={() => handleDeleteTask(item.id)}>
            <Trash2 size={16} color="#ef4444" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header compact */}
      <View style={styles.header}>
        <View>
          <Text style={styles.pageTitle}>{isManager ? "Suivi du Travail" : "Mes Missions"}</Text>
          <Text style={styles.subTitle}>Veille réglementaire REGLO</Text>
        </View>
      </View>

      {/* Barre de Recherche combinée avec bouton Filtre */}
      <View style={styles.searchBarRow}>
        <View style={styles.searchSection}>
          <Search size={16} color="#94a39b" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher une tâche..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
        </View>
        
        <TouchableOpacity 
          style={[styles.filterToggleBtn, (showFilterPanel || hasActiveFilters) && styles.filterToggleBtnActive]} 
          onPress={() => setShowFilterPanel(!showFilterPanel)}
        >
          <SlidersHorizontal size={18} color={showFilterPanel || hasActiveFilters ? "#fff" : "#64748b"} />
          {hasActiveFilters && <View style={styles.filterDot} />}
        </TouchableOpacity>
      </View>

      {/* Panneau de filtres déroulant */}
      {showFilterPanel && (
        <View style={styles.dropdownFilterPanel}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>Filtres avancés</Text>
            {hasActiveFilters && (
              <TouchableOpacity onPress={() => { setFilterStatus('all'); setFilterUrgency('ALL'); setFilterMember('ALL'); }}>
                <Text style={styles.resetText}>Réinitialiser</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Axe 1 : Statuts */}
          <Text style={styles.sectionLabel}>Statut</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipGroup}>
            {STATUS_OPTIONS.map(item => (
              <TouchableOpacity
                key={item.key}
                style={[styles.filterChip, filterStatus === item.key && styles.filterChipActive]}
                onPress={() => setFilterStatus(item.key)}
              >
                <Text style={[styles.filterText, filterStatus === item.key && styles.filterTextActive]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Axe 2 : Échéance */}
          <Text style={styles.sectionLabel}>Urgence</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipGroup}>
            {URGENCY_OPTIONS.map(item => (
              <TouchableOpacity
                key={item.key}
                style={[styles.filterChip, filterUrgency === item.key && styles.filterChipUrgentActive]}
                onPress={() => setFilterUrgency(item.key)}
              >
                <Text style={[styles.filterText, filterUrgency === item.key && styles.filterTextActive]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Axe 3 : Collaborateurs (Manager) */}
          {isManager && collaborators.length > 0 && (
            <>
              <Text style={styles.sectionLabel}>Assignation</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipGroup}>
                <TouchableOpacity
                  style={[styles.filterChip, filterMember === 'ALL' && styles.filterChipActive]}
                  onPress={() => setFilterMember('ALL')}
                >
                  <Text style={[styles.filterText, filterMember === 'ALL' && styles.filterTextActive]}>Toute l'équipe</Text>
                </TouchableOpacity>
                {collaborators.map(collab => (
                  <TouchableOpacity
                    key={collab.id}
                    style={[styles.filterChip, filterMember === String(collab.id) && styles.filterChipActive]}
                    onPress={() => setFilterMember(String(collab.id))}
                  >
                    <Text style={[styles.filterText, filterMember === String(collab.id) && styles.filterTextActive]}>
                      {collab.full_name || collab.email}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      )}

      {/* Liste principale */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2da464" />
        </View>
      ) : (
        <FlatList
          data={getFilteredTasks()}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2da464']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <CheckSquare size={36} color="#cbd5e1" />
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
  pageTitle: { fontSize: 24, fontWeight: '900', color: '#001a0d', letterSpacing: -0.5 },
  subTitle: { fontSize: 12, color: '#94a39b', marginTop: 2 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  
  searchBarRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 10, marginBottom: 10, alignItems: 'center' },
  searchSection: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 12, height: 42 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#001a0d' },
  
  filterToggleBtn: { backgroundColor: '#f1f5f9', width: 42, height: 42, borderRadius: 10, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  filterToggleBtnActive: { backgroundColor: '#001a0d' },
  filterDot: { position: 'absolute', top: 8, right: 8, width: 7, height: 7, borderRadius: 4, backgroundColor: '#2da464', borderWidth: 1, borderColor: '#fff' },

  dropdownFilterPanel: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingHorizontal: 20, paddingBottom: 15, paddingTop: 5, gap: 6 },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  panelTitle: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  resetText: { fontSize: 12, color: '#ef4444', fontWeight: '500' },
  sectionLabel: { fontSize: 11, fontWeight: '600', color: '#94a39b', marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.3 },
  chipGroup: { gap: 6, paddingVertical: 2 },
  
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f8faf9', borderWidth: 1, borderColor: '#eef2f0', marginRight: 4 },
  filterChipActive: { backgroundColor: '#001a0d', borderColor: '#001a0d' },
  filterChipUrgentActive: { backgroundColor: '#856404', borderColor: '#856404' },
  filterText: { fontSize: 12, fontWeight: '500', color: '#64748b' },
  filterTextActive: { color: '#fff', fontWeight: '600' },

  listContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 40 },
  cardContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  card: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#eef2f0', position: 'relative' },
  
  // Style ajouté pour la surbrillance jaune
  cardHighlighted: { backgroundColor: '#fef08a', borderColor: '#eab308', borderWidth: 1.5 }, 
  
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 20 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#001a0d' },
  cardDesc: { fontSize: 12, color: '#66706b', marginTop: 4, marginLeft: 24 },
  cardFooter: { flexDirection: 'row', gap: 12, marginTop: 10, marginLeft: 24, alignItems: 'center' },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 11, color: '#94a39b' },
  textRed: { color: '#e53935' },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  statusText: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase' },
  arrowIcon: { position: 'absolute', right: 10, top: 16 },

  deleteButton: { backgroundColor: '#fff', width: 38, height: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#fde8e8' },
  emptyContainer: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyText: { color: '#94a39b', fontSize: 14 }
});