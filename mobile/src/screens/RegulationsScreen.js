import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, RefreshControl, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { FileText, Search, ChevronRight, Clock, Bookmark, Archive, Tag } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';

export default function RegulationsScreen({ navigation }) {
  const [texts, setTexts] = useState([]);
  const [domainFilters, setDomainFilters] = useState([]); // Pour stocker les domaines de l'API
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [domainFilter, setDomainFilter] = useState('ALL'); // Filtre domaine actuel

  const filters = [
    { key: 'all', label: 'Tous' },
    { key: 'NEW', label: 'Nouveaux' },
    { key: 'READ', label: 'Lus' },
    { key: 'ARCHIVED', label: 'Archivés' },
  ];

  useFocusEffect(
    useCallback(() => { fetchTexts(); }, [filter, search, domainFilter])
  );

  const fetchTexts = async () => {
    try {
      let path = '/manager/legal-texts/';
      const params = [];
      if (filter !== 'all') params.push(`status=${filter}`);
      if (domainFilter !== 'ALL') params.push(`company_domain=${domainFilter}`);
      if (search.trim()) params.push(`search=${encodeURIComponent(search.trim())}`);
      if (params.length) path += '?' + params.join('&');
      
      const data = await api.get(path);
      setTexts(data?.results || []);
      // Mise à jour de la liste des domaines depuis l'API
      if (data?.filters) setDomainFilters(data.filters);
    } catch {
      // silent
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => { setRefreshing(true); fetchTexts(); };

  const handleArchive = async (matchId) => {
    try {
      await api.patch(`/manager/legal-text-matches/${matchId}/archive/`);
      fetchTexts();
    } catch { Alert.alert('Erreur', 'Impossible d\'archiver'); }
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('RegulationDetail', { matchId: item.id, item })}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.statusDot, { backgroundColor: item.status === 'NEW' ? '#2da464' : item.status === 'ARCHIVED' ? '#94a39b' : '#d4f5e2' }]} />
        <Text style={styles.cardTitle} numberOfLines={2}>{item.title || item.normalized_title || 'Sans titre'}</Text>
      </View>
      <Text style={styles.cardMeta} numberOfLines={2}>
        {item.legal_text?.institution || ''} {item.legal_text?.nature || ''}
      </Text>
      <View style={styles.cardFooter}>
        {item.legal_text?.publication_date && (
          <View style={styles.metaItem}>
            <Clock size={12} color="#94a39b" />
            <Text style={styles.metaText}>{item.legal_text.publication_date}</Text>
          </View>
        )}
        <View style={styles.metaItem}>
          <Bookmark size={12} color="#2da464" />
          <Text style={[styles.metaText, { color: '#2da464', fontWeight: '600' }]}>
            {item.confidence ? `${Math.round(item.confidence * 100)}%` : ''}
          </Text>
        </View>
      </View>
      <TouchableOpacity style={styles.archiveBtn} onPress={() => handleArchive(item.id)}>
        <Archive size={16} color="#94a39b" />
      </TouchableOpacity>
      <ChevronRight size={16} color="#94a39b" style={styles.chevron} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Veille Réglementaire</Text>
      </View>

      <View style={styles.searchContainer}>
        <Search size={18} color="#94a39b" />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un texte..."
          placeholderTextColor="#94a39b"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <View style={styles.filterRow}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* NOUVEAU : Filtre par domaine (Scroll horizontal) */}
      <View style={styles.domainRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.domainScroll}>
          <TouchableOpacity
            style={[styles.domainChip, domainFilter === 'ALL' && styles.domainChipActive]}
            onPress={() => setDomainFilter('ALL')}
          >
            <Text style={[styles.domainText, domainFilter === 'ALL' && styles.domainTextActive]}>Tous domaines</Text>
          </TouchableOpacity>
          {domainFilters.map((d) => (
            <TouchableOpacity
              key={d.key}
              style={[styles.domainChip, domainFilter === d.key && styles.domainChipActive]}
              onPress={() => setDomainFilter(d.key)}
            >
              <Text style={[styles.domainText, domainFilter === d.key && styles.domainTextActive]}>{d.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#2da464" style={{ marginTop: 50 }} />
      ) : (
        <FlatList
          data={texts}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 20, paddingTop: 10, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2da464']} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <FileText size={48} color="#eef2f0" />
              <Text style={{ color: '#94a39b', marginTop: 15, fontSize: 16 }}>Aucun texte réglementaire</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  header: { paddingHorizontal: 20, marginTop: 20 },
  pageTitle: { fontSize: 28, fontWeight: '900', color: '#001a0d', letterSpacing: -1 },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    margin: 20, marginBottom: 10, paddingHorizontal: 15,
    borderRadius: 14, borderWidth: 1.5, borderColor: '#eef2f0',
  },
  searchInput: { flex: 1, paddingVertical: 12, marginLeft: 10, fontSize: 15, color: '#001a0d' },
  filterRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 5 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f8faf9', borderWidth: 1, borderColor: '#eef2f0' },
  filterChipActive: { backgroundColor: '#001a0d', borderColor: '#001a0d' },
  filterText: { fontSize: 13, fontWeight: '600', color: '#66706b' },
  filterTextActive: { color: '#fff' },

  // Nouveaux styles pour les domaines
  domainRow: { marginTop: 10, marginBottom: 5 },
  domainScroll: { paddingHorizontal: 20, gap: 8 },
  domainChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#eef2f0' },
  domainChipActive: { backgroundColor: '#d4f5e2', borderColor: '#2da464' },
  domainText: { fontSize: 12, color: '#66706b' },
  domainTextActive: { color: '#004d26', fontWeight: '700' },

  card: { backgroundColor: '#fff', borderRadius: 20, padding: 18, marginBottom: 12, borderWidth: 1, borderColor: '#eef2f0', position: 'relative' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  statusDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#001a0d', lineHeight: 21 },
  cardMeta: { fontSize: 13, color: '#66706b', marginTop: 6, marginLeft: 20, lineHeight: 18 },
  cardFooter: { flexDirection: 'row', gap: 15, marginTop: 10, marginLeft: 20 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#94a39b' },
  archiveBtn: { position: 'absolute', top: 15, right: 40, padding: 5 },
  chevron: { position: 'absolute', right: 15, top: 18 },
});