import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { TrendingUp, Users, CheckCircle, Clock, AlertCircle, Award, BarChart3 } from 'lucide-react-native';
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
      const response = await api.get(`/manager/performance/?year=${year}`);
      setData(response);
    } catch (err) {
      console.error("Erreur stats", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#2da464" /></View>;
  }

  // Synchronisation avec les clés du backend (basé sur TeamPerformance.jsx)
  const summary = data?.summary || {};
  const collaborators = data?.collaborators || [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPerformance(); }} colors={['#2da464']} />}
    >
      <Text style={styles.mainTitle}>Performance</Text>

      <TouchableOpacity style={styles.yearSelector}>
        <BarChart3 size={18} color="#001a0d" style={{ marginRight: 8 }} />
        <Text style={styles.yearText}>{year}</Text>
      </TouchableOpacity>

      {/* Grid des statistiques globales */}
      <View style={styles.grid}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{summary.total_tasks ?? 0}</Text>
          <Text style={styles.statLabel}>Tâches totales</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{summary.completed_tasks ?? 0}</Text>
          <Text style={styles.statLabel}>Terminées</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{summary.late_tasks ?? 0}</Text>
          <Text style={styles.statLabel}>En retard</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{summary.completion_percentage ?? 0}%</Text>
          <Text style={styles.statLabel}>Complétion</Text>
        </View>
      </View>

      {collaborators.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Users size={18} color="#001a0d" />
            <Text style={styles.sectionTitle}>Performances individuelles</Text>
          </View>
          
          {collaborators.map((member, i) => (
            <View key={member.id || i} style={styles.memberCard}>
              <View style={styles.memberHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{member.name?.[0]?.toUpperCase() || '?'}</Text>
                </View>
                <View style={styles.memberInfo}>
                  <Text style={styles.memberEmail} numberOfLines={1}>{member.name || member.email}</Text>
                  <View style={styles.perfBadge}>
                    <TrendingUp size={12} color="#2da464" />
                    <Text style={styles.perfBadgeText}>{member.performance}%</Text>
                  </View>
                </View>
                {member.performance > 90 && <Award size={20} color="#f59e0b" />}
              </View>

              {/* Barre de progression de complétion */}
              <View style={styles.progressContainer}>
                 <View style={styles.progressLabels}>
                    <Text style={styles.progressText}>Taux de complétion</Text>
                    <Text style={styles.progressValue}>{member.tasksDone} terminées</Text>
                 </View>
                 <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { width: `${member.completion_percentage || 0}%` }]} />
                 </View>
              </View>

              <View style={styles.memberStats}>
                <View style={styles.memberStat}>
                  <Clock size={14} color="#3b82f6" />
                  <Text style={styles.memberStatValue}>{member.tasksPending ?? 0}</Text>
                  <Text style={styles.memberStatLabel}>En cours</Text>
                </View>
                <View style={styles.memberStat}>
                  <AlertCircle size={14} color="#ef4444" />
                  <Text style={styles.memberStatValue}>{member.late_tasks ?? 0}</Text>
                  <Text style={styles.memberStatLabel}>Retards</Text>
                </View>
                <View style={styles.memberStat}>
                  <CheckCircle size={14} color="#2da464" />
                  <Text style={styles.memberStatValue}>{member.tasksDone ?? 0}</Text>
                  <Text style={styles.memberStatLabel}>Fait</Text>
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
  mainTitle: { fontSize: 28, fontWeight: '900', color: '#001a0d', marginBottom: 20, marginTop: 10 },
  yearSelector: { flexDirection: 'row', alignSelf: 'flex-end', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20, alignItems: 'center' },
  yearText: { fontSize: 14, fontWeight: '700', color: '#001a0d' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 25 },
  statCard: { width: '48%', backgroundColor: '#fff', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: '#eef2f0' },
  statValue: { fontSize: 22, fontWeight: '900', color: '#001a0d' },
  statLabel: { fontSize: 12, color: '#66706b', marginTop: 4 },
  section: { marginTop: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#001a0d' },
  memberCard: { backgroundColor: '#fff', borderRadius: 20, padding: 16, marginBottom: 15, borderWidth: 1, borderColor: '#eef2f0', elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5 },
  memberHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  avatar: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#001a0d', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  memberInfo: { marginLeft: 12, flex: 1 },
  memberEmail: { fontSize: 15, fontWeight: '700', color: '#001a0d' },
  perfBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  perfBadgeText: { fontSize: 12, color: '#2da464', fontWeight: 'bold' },
  progressContainer: { marginBottom: 15 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressText: { fontSize: 12, color: '#66706b' },
  progressValue: { fontSize: 12, fontWeight: '700', color: '#001a0d' },
  progressBarBg: { height: 6, backgroundColor: '#f0f2f1', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#2da464', borderRadius: 3 },
  memberStats: { flexDirection: 'row', gap: 8 },
  memberStat: { flex: 1, alignItems: 'center', backgroundColor: '#f8faf9', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#f0f2f1' },
  memberStatValue: { fontSize: 16, fontWeight: '800', color: '#001a0d', marginTop: 4 },
  memberStatLabel: { fontSize: 10, color: '#94a39b', marginTop: 2 },
});