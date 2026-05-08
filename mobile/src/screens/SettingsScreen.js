import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Settings, Building, Save } from 'lucide-react-native';
import api from '../api/client';

export default function SettingsScreen() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/manager/settings/');
      setData(res);
      setCompanyName(res?.company_name || '');
    } catch {} finally { setLoading(false); }
  };

  const handleSave = async () => {
    if (!companyName.trim()) { Alert.alert('Requis', 'Nom de l\'entreprise requis'); return; }
    setSaving(true);
    try {
      await api.patch('/manager/settings/', { company_name: companyName.trim() });
      Alert.alert('Succès', 'Paramètres mis à jour');
      setEditing(false);
      fetchSettings();
    } catch (err) { Alert.alert('Erreur', err.message); } finally { setSaving(false); }
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#2da464" /></View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Building size={20} color="#001a0d" />
          <Text style={styles.sectionTitle}>Entreprise</Text>
        </View>
        <View style={styles.card}>
          {editing ? (
            <View style={{ gap: 12 }}>
              <TextInput style={styles.input} placeholder="Nom de l'entreprise" placeholderTextColor="#94a39b" value={companyName} onChangeText={setCompanyName} />
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" /> : <><Save size={16} color="#fff" /><Text style={styles.saveBtnText}>Enregistrer</Text></>}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Nom</Text>
                <Text style={styles.infoValue}>{data?.company_name || '--'}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>N° d'enregistrement</Text>
                <Text style={styles.infoValue}>{data?.registration_number || '--'}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Statut</Text>
                <Text style={[styles.infoValue, { color: data?.verification_status === 'VERIFIED' ? '#2da464' : '#f59e0b', fontWeight: '700' }]}>
                  {data?.verification_status || '--'}
                </Text>
              </View>
              <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
                <Text style={styles.editBtnText}>Modifier</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {data?.sectors && data.sectors.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Secteurs d'activité</Text>
          <View style={styles.chipRow}>
            {data.sectors.map((s, i) => (
              <View key={i} style={styles.chip}><Text style={styles.chipText}>{s.name || s}</Text></View>
            ))}
          </View>
        </View>
      )}

      {data?.selected_domains && data.selected_domains.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Domaines de veille</Text>
          <View style={styles.chipRow}>
            {data.selected_domains.map((d, i) => (
              <View key={i} style={[styles.chip, { backgroundColor: '#d4f5e2' }]}><Text style={[styles.chipText, { color: '#2da464' }]}>{d.label || d.key || d}</Text></View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Gestionnaire du compte</Text>
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Nom</Text>
            <Text style={styles.infoValue}>{data?.manager_name || '--'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{data?.manager_email || '--'}</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  content: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fcfdfc' },
  section: { marginBottom: 25 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 15 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d', marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f8faf9' },
  infoLabel: { fontSize: 14, color: '#66706b' },
  infoValue: { fontSize: 14, color: '#001a0d', fontWeight: '600', flex: 1, textAlign: 'right' },
  editBtn: { marginTop: 15, backgroundColor: '#f8faf9', padding: 12, borderRadius: 12, alignItems: 'center' },
  editBtnText: { color: '#001a0d', fontWeight: '600' },
  input: { backgroundColor: '#f8faf9', borderRadius: 12, padding: 14, fontSize: 15, color: '#001a0d', borderWidth: 1, borderColor: '#eef2f0' },
  saveBtn: { backgroundColor: '#001a0d', padding: 14, borderRadius: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#f8faf9', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: '#eef2f0' },
  chipText: { fontSize: 13, color: '#66706b', fontWeight: '600' },
});
