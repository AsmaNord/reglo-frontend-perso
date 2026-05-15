import React from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Search, AlertTriangle, Building, Bookmark, Calendar } from 'lucide-react-native';

const AnalyseHeader = React.memo(({ data, searchTerm, setSearchTerm, filterCritique, setFilterCritique }) => {
  return (
    <View>
      {/* Carte d'en-tête avec les infos du décret */}
      <View style={styles.headerCard}>
        <Text style={styles.title}>{data?.title || data?.normalized_title || 'Sans titre'}</Text>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Building size={14} color="#94a39b" />
            <Text style={styles.metaText}>{data?.institution}</Text>
          </View>
          <View style={styles.metaItem}>
            <Bookmark size={14} color="#94a39b" />
            <Text style={styles.metaText}>{data?.nature}</Text>
          </View>
          <View style={styles.metaItem}>
            <Calendar size={14} color="#94a39b" />
            <Text style={styles.metaText}>{data?.publication_date}</Text>
          </View>
        </View>
      </View>

      {/* Barre d'analyse (Recherche + Filtre Critique) */}
      <View style={styles.analysisContainer}>
        <Text style={styles.analysisTitle}>Analyser les sections</Text>
        {/* CORRECTION ICI : Remplacement de div par View */}
        <View style={styles.toolbar}> 
          <View style={styles.searchBox}>
            <Search size={18} color="#94a39b" />
            <TextInput 
                style={styles.searchInput} 
                placeholder="Rechercher un article..." 
                value={searchTerm}
                onChangeText={setSearchTerm}
                autoCorrect={false}
            />
          </View>
          <TouchableOpacity 
            style={[styles.critiqueBtn, filterCritique && styles.critiqueBtnActive]}
            onPress={() => setFilterCritique(!filterCritique)}
          >
            <AlertTriangle size={16} color={filterCritique ? "#fff" : "#e53935"} />
            <Text style={[styles.critiqueText, filterCritique && styles.critiqueTextActive]}>Critiques</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  headerCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  title: { fontSize: 18, fontWeight: '800', color: '#001a0d', lineHeight: 24 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#66706b' },
  analysisContainer: { marginBottom: 15 },
  analysisTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d', marginBottom: 10 },
  toolbar: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: '#eef2f0' },
  searchInput: { flex: 1, paddingVertical: 10, marginLeft: 8, fontSize: 14 },
  critiqueBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#fde8e8', backgroundColor: '#fff' },
  critiqueBtnActive: { backgroundColor: '#e53935', borderColor: '#e53935' },
  critiqueText: { fontSize: 13, fontWeight: '600', color: '#e53935' },
  critiqueTextActive: { color: '#fff' },
});

export default AnalyseHeader;