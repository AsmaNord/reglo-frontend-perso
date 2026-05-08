import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { LayoutDashboard, FileText, AlertTriangle, Users, LogOut, Target, CheckCircle, TrendingUp } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';

export default function HomeScreen({ navigation }) {
  const { signOut, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchDashboard();
    }, [])
  );

  const fetchDashboard = async () => {
    try {
      const data = await api.get('/manager/dashboard/');
      setStats(data);
    } catch {
      // keep previous stats
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboard();
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#2da464" />
      </View>
    );
  }

  const cards = [
    { icon: FileText, label: 'Textes suivis', value: stats?.tracked_legal_texts ?? 0, color: '#2da464', bg: '#d4f5e2' },
    { icon: AlertTriangle, label: 'Alertes critiques', value: stats?.critical_alerts ?? 0, color: '#e53935', bg: '#fde8e8' },
    { icon: Target, label: 'Conformité', value: stats?.conformity != null ? `${stats.conformity}%` : '--', color: '#001a0d', bg: '#f0f2f1' },
    { icon: Users, label: 'Membres actifs', value: stats?.active_members ?? 0, color: '#2da464', bg: '#d4f5e2' },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2da464']} />}
    >
      <View style={styles.header}>
        <Text style={styles.greeting}>Bonjour, {user?.first_name || 'Utilisateur'}</Text>
        <Text style={styles.subtitle}>Tableau de bord</Text>
      </View>

      <View style={styles.grid}>
        {cards.map((card, i) => (
          <View key={i} style={[styles.card, { backgroundColor: card.bg }]}>
            <card.icon size={24} color={card.color} />
            <Text style={[styles.cardValue, { color: card.color }]}>{card.value}</Text>
            <Text style={[styles.cardLabel, { color: card.color }]}>{card.label}</Text>
          </View>
        ))}
      </View>

      {stats?.latest_activity && stats.latest_activity.length > 0 && (
        <View style={styles.activitySection}>
          <View style={styles.sectionHeader}>
            <TrendingUp size={18} color="#001a0d" />
            <Text style={styles.sectionTitle}>Activité récente</Text>
          </View>
          {stats.latest_activity.slice(0, 5).map((act, i) => (
            <View key={i} style={styles.activityItem}>
              <CheckCircle size={14} color="#2da464" />
              <Text style={styles.activityText}>{typeof act === 'string' ? act : act.title || act.type}</Text>
            </View>
          ))}
        </View>
      )}

      <TouchableOpacity style={styles.logoutBtn} onPress={signOut}>
        <LogOut size={18} color="#e53935" />
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  content: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 25 },
  greeting: { fontSize: 22, fontWeight: '900', color: '#001a0d', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: '#66706b', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 25 },
  card: { width: '47%', borderRadius: 20, padding: 20, gap: 8 },
  cardValue: { fontSize: 28, fontWeight: '900', letterSpacing: -1 },
  cardLabel: { fontSize: 13, fontWeight: '600', opacity: 0.8 },
  activitySection: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 25 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 15 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d' },
  activityItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f8faf9' },
  activityText: { flex: 1, fontSize: 14, color: '#66706b' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 15, borderRadius: 14, borderWidth: 1, borderColor: '#fde8e8', marginTop: 10 },
  logoutText: { color: '#e53935', fontWeight: '700', fontSize: 15 },
});
