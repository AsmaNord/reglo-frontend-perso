import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Alert } from 'react-native';
import { Building, Bookmark, Calendar, AlertTriangle } from 'lucide-react-native';
import api from '../api/client';
import AnalyseHeader from '../components/AnalyseHeader'; // Import de ton nouveau composant

export default function RegulationDetailScreen({ route, navigation }) {
  const { item } = route.params;
  const legalTextId = item?.legal_text?.id || item?.id;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCritique, setFilterCritique] = useState(false);

  useEffect(() => {
    fetchDetail();
  }, [legalTextId]);

  const fetchDetail = async () => {
    try {
      const detail = await api.get(`/manager/legal-texts/${legalTextId}/`);
      setData(detail);
    } catch (err) {
      console.error("Erreur API détail:", err);
      Alert.alert('Erreur', 'Impossible de charger le détail');
    } finally {
      setLoading(false);
    }
  };

  // --- LOGIQUE DE SYNCHRONISATION WEB (buildSections) ---
  const sections = useMemo(() => {
    if (!data) return [];
    if (data.sections && data.sections.length > 0) {
      return data.sections.map(s => ({ ...s, isDbSection: true }));
    }
    const raw = data.content || data.raw_text || "";
    const chunks = raw.split(/\n(?=Art\.|Article|ARTICLE|Art )/g).map(c => c.trim()).filter(Boolean);
    return chunks.map((content, index) => ({
      id: `temp-${index + 1}`,
      title: content.match(/^(.*?)(?:\n|$)/)?.[1]?.slice(0, 60) || `Article ${index + 1}`,
      content,
      isDbSection: false
    }));
  }, [data]);

  // --- LOGIQUE DE FILTRAGE (Analyse des sections) ---
  const isCritical = (text) => {
    const keywords = ['amende', 'sanction', 'délai', 'prison', 'interdiction', 'obligatoire'];
    return keywords.some(word => text?.toLowerCase().includes(word));
  };

  const filteredSections = useMemo(() => {
    return sections.filter(s => {
      const matchSearch = s.content.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          s.title.toLowerCase().includes(searchTerm.toLowerCase());
      const matchCritique = filterCritique ? isCritical(s.content) : true;
      return matchSearch && matchCritique;
    });
  }, [sections, searchTerm, filterCritique]);

  const renderSectionItem = ({ item: section }) => {
    const critical = isCritical(section.content);
    return (
      <View style={[styles.sectionCard, critical && styles.criticalBorder]}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionCardTitle}>{section.title}</Text>
          {critical && (
            <View style={styles.critBadge}>
              <AlertTriangle size={10} color="#e53935" />
              <Text style={styles.critBadgeText}>CRITIQUE</Text>
            </View>
          )}
        </View>
        <Text style={styles.sectionBody}>{section.content}</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2da464" />
      </View>
    );
  }

  return (
    <FlatList
      data={filteredSections}
      // On utilise le composant externe ici pour éviter le refresh du clavier
      ListHeaderComponent={
        <AnalyseHeader 
          data={data}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          filterCritique={filterCritique}
          setFilterCritique={setFilterCritique}
        />
      }
      renderItem={renderSectionItem}
      keyExtractor={item => item.id.toString()}
      contentContainerStyle={styles.scrollContent}
      style={styles.container}
      // Performance : désactive le scroll si le clavier est ouvert pour plus de fluidité
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  
  // Ces styles sont utilisés par le HeaderCard à l'intérieur de AnalyseHeader.js
  // Assure-toi qu'ils sont aussi présents dans AnalyseHeader.js ou passe-les en props
  headerCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  title: { fontSize: 18, fontWeight: '800', color: '#001a0d', lineHeight: 24 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#66706b' },

  // Styles des Sections (Articles)
  sectionCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#eef2f0' },
  criticalBorder: { borderColor: '#fde8e8', borderLeftWidth: 4, borderLeftColor: '#e53935' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionCardTitle: { fontSize: 15, fontWeight: '700', color: '#001a0d' },
  sectionBody: { fontSize: 14, color: '#4a5550', lineHeight: 20 },
  critBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fde8e8', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  critBadgeText: { fontSize: 10, fontWeight: '800', color: '#e53935' }
});