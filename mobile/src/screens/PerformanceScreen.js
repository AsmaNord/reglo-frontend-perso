import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { LineChart, TrendingUp, Users, CheckCircle, Clock, Award } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';

export default function PerformanceScreen() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());

  useFocusEffect(
    useCallback(() => { fetchPerformance(); }, [year])
  );

  const fetchPerformance = async () => {
    try {
      const perf = await api.get(`/manager/performance/?year=${year}`);
      setData(perf);
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#2da464" /></View>;
  }

  const summary = data?.company_summary || {};
  const members = data?.members || [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPerformance(); }} colors={['#2da464']} />}
    >
      <TouchableOpacity style={styles.yearSelector}>
        <Text style={styles.yearText}>{year}</Text>
      </TouchableOpacity>

      <View style={styles.grid}>
        <View style={styles.statCard}>
          <TrendingUp size={22} color="#2da464" />
          <Text style={styles.statValue}>{summary.total_tasks ?? 0}</Text>
          <Text style={styles.statLabel}>Tâches totales</Text>
        </View>
        <View style={styles.statCard}>
          <CheckCircle size={22} color="#2da464" />
          <Text style={styles.statValue}>{summary.completed_tasks ?? 0}</Text>
          <Text style={styles.statLabel}>Terminées</Text>
        </View>
        <View style={styles.statCard}>
          <Award size={22} color="#2da464" />
          <Text style={styles.statValue}>{summary.validation_rate != null ? `${Math.round(summary.validation_rate)}%` : '--'}</Text>
          <Text style={styles.statLabel}>Validation</Text>
        </View>
        <View style={styles.statCard}>
          <Clock size={22} color="#2da464" />
          <Text style={styles.statValue}>{summary.avg_completion_days != null ? `${summary.avg_completion_days}j` : '--'}</Text>
          <Text style={styles.statLabel}>Moy. jours</Text>
        </View>
      </View>

      {members.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Users size={18} color="#001a0d" />
            <Text style={styles.sectionTitle}>Performance par membre</Text>
          </View>
          {members.map((m, i) => (
            <View key={m.id || i} style={styles.memberCard}>
              <View style={styles.memberHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{m.email?.[0]?.toUpperCase() || '?'}</Text>
                </View>
                <View style={styles.memberInfo}>
                  <Text style={styles.memberEmail} numberOfLines={1}>{m.email}</Text>
                  <Text style={styles.memberRole}>{m.role}</Text>
                </View>
              </View>
              <View style={styles.memberStats}>
                <View style={styles.memberStat}>
                  <Text style={styles.memberStatValue}>{m.completed_tasks ?? 0}</Text>
                  <Text style={styles.memberStatLabel}>Fait</Text>
                </View>
                <View style={styles.memberStat}>
                  <Text style={styles.memberStatValue}>{m.pending_tasks ?? 0}</Text>
                  <Text style={styles.memberStatLabel}>En attente</Text>
                </View>
                <View style={styles.memberStat}>
                  <Text style={styles.memberStatValue}>{m.rejected_tasks ?? 0}</Text>
                  <Text style={styles.memberStatLabel}>Rejeté</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  content: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fcfdfc' },
  yearSelector: { alignSelf: 'center', backgroundColor: '#fff', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  yearText: { fontSize: 16, fontWeight: '700', color: '#001a0d' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 25 },
  statCard: { width: '47%', backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0', gap: 8 },
  statValue: { fontSize: 24, fontWeight: '900', color: '#001a0d', letterSpacing: -1 },
  statLabel: { fontSize: 13, color: '#66706b', fontWeight: '500' },
  section: { marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 15 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d' },
  memberCard: { backgroundColor: '#fff', borderRadius: 20, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: '#eef2f0' },
  memberHeader: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#d4f5e2', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 16, fontWeight: 'bold', color: '#2da464' },
  memberInfo: { marginLeft: 12, flex: 1 },
  memberEmail: { fontSize: 14, fontWeight: '600', color: '#001a0d' },
  memberRole: { fontSize: 12, color: '#94a39b', marginTop: 2 },
  memberStats: { flexDirection: 'row', marginTop: 15, gap: 10 },
  memberStat: { flex: 1, alignItems: 'center', backgroundColor: '#f8faf9', borderRadius: 12, padding: 10 },
  memberStatValue: { fontSize: 18, fontWeight: '800', color: '#001a0d' },
  memberStatLabel: { fontSize: 11, color: '#94a39b', marginTop: 2 },
});
