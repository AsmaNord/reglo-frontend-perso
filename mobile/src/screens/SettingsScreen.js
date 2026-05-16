import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Alert, 
  ActivityIndicator,
  Modal,
  SafeAreaView
} from 'react-native';
import { Building, Save, X } from 'lucide-react-native';
import api from '../api/client';

export default function SettingsScreen() {
  const [settings, setSettings] = useState(null);
  const [initialForm, setInitialForm] = useState('');
  const [form, setForm] = useState({ company_name: '', sector_ids: [], company_domain_ids: [] });
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // États pour la modale d'impact des analystes (Erreur 409)
  const [impact, setImpact] = useState(null);
  const [impactUpdates, setImpactUpdates] = useState({});

  useEffect(() => {
    fetchSettings();
  }, []);

  const hydrateForm = (data) => {
    if (!data) return;
    
    setSettings(data);

    const companyData = data.company || data;
    const optionsData = data.options || {
      sectors: data.sectors || [],
      company_domains: data.selected_domains || data.company_domains || []
    };

    setSettings(prev => ({
      ...data,
      options: optionsData
    }));

    const initialData = {
      company_name: companyData.name || companyData.company_name || '',
      sector_ids: (companyData.sectors || []).map(item => item.id || item),
      company_domain_ids: (companyData.company_domains || companyData.selected_domains || []).map(item => item.id || item),
    };

    setForm(initialData);
    setInitialForm(JSON.stringify(initialData));
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await api.get('/manager/settings/');
      hydrateForm(res);
    } catch (err) {
      Alert.alert('Erreur', 'Impossible de charger les paramètres depuis le serveur.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const isDirty = initialForm !== JSON.stringify(form);

  const selectedCompanyDomainOptions = (settings?.options?.company_domains || [])
    .filter(domain => (form.company_domain_ids || []).includes(domain.id || domain));

  const toggleSelection = (key, id) => {
    setForm(prev => {
      const currentIds = prev[key] || [];
      const isSelected = currentIds.includes(id);
      const newIds = isSelected
        ? currentIds.filter(itemId => itemId !== id)
        : [...currentIds, id];

      if (key === 'sector_ids') {
        const sector = (settings?.options?.sectors || []).find(item => (item.id || item) === id);
        const defaultDomainIds = (sector?.default_company_domains || []).map(domain => domain.id || domain);
        
        if (!isSelected) {
          return {
            ...prev,
            sector_ids: newIds,
            company_domain_ids: Array.from(new Set([...(prev.company_domain_ids || []), ...defaultDomainIds])),
          };
        }

        const remainingDefaultIds = new Set(
          (settings?.options?.sectors || [])
            .filter(item => newIds.includes(item.id || item))
            .flatMap(item => (item.default_company_domains || []).map(domain => domain.id || domain))
        );
        return {
          ...prev,
          sector_ids: newIds,
          company_domain_ids: (prev.company_domain_ids || []).filter(domainId =>
            !defaultDomainIds.includes(domainId) || remainingDefaultIds.has(domainId)
          ),
        };
      }
      return { ...prev, [key]: newIds };
    });
  };

  const savePayload = async (payload) => {
    const res = await api.patch('/manager/settings/', payload);
    hydrateForm(res);
    Alert.alert('Succès', 'Modifications enregistrées !');
    setImpact(null);
    setImpactUpdates({});
  };

  const handleSave = async () => {
    if ((form.sector_ids || []).length === 0) {
      Alert.alert('Attention', "Vous devez sélectionner au moins un secteur d'activité.");
      return;
    }
    setSaving(true);
    try {
      await savePayload({ ...form, confirm: true });
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.code === 'ANALYST_DOMAIN_IMPACT') {
        const affected = err.response.data.affected_analysts || [];
        setImpact(affected);
        setImpactUpdates(Object.fromEntries(
          affected.map(item => [item.id, item.suggested_domain_ids || []])
        ));
      } else {
        const errorMsg = err.response?.data?.sector_ids || err.response?.data?.detail || 'Erreur lors de la mise à jour.';
        Alert.alert('Erreur', typeof errorMsg === 'object' ? JSON.stringify(errorMsg) : errorMsg);
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleImpactDomain = (userId, domainId) => {
    setImpactUpdates(prev => {
      const current = prev[userId] || [];
      return {
        ...prev,
        [userId]: current.includes(domainId)
          ? current.filter(id => id !== domainId)
          : [...current, domainId],
      };
    });
  };

  const confirmImpactUpdates = async (modifierPlusTard = false) => {
    setSaving(true);
    try {
      await savePayload({
        ...form,
        confirm: true,
        analyst_domain_decision: modifierPlusTard
          ? { modifier_plus_tard: true }
          : { updates: impactUpdates },
      });
    } catch (err) {
      Alert.alert('Erreur', err.response?.data?.detail || 'Erreur lors de la mise à jour.');
    } finally {
      setSaving(false);
    }
  };

  const resetChanges = () => {
    try {
      setForm(JSON.parse(initialForm));
    } catch {
      fetchSettings();
    }
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#2da464" /></View>;
  }

  const sectorsList = settings?.options?.sectors || [];
  const domainsList = settings?.options?.company_domains || [];

  return (
    <SafeAreaView style={styles.screenContainer}>
      {/* Le ScrollView occupe tout l'espace disponible sauf celui de la barre du bas */}
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        
        {/* Identité de l'entreprise */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Building size={20} color="#001a0d" />
            <Text style={styles.sectionTitle}>Identité de l'entreprise</Text>
          </View>
          <View style={styles.card}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Nom de l'entreprise</Text>
              <TextInput 
                style={[styles.input, styles.readonlyInput]} 
                value={form.company_name} 
                editable={false} 
              />
            </View>
          </View>
        </View>

        {/* Secteurs d'activité */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Secteurs d'activité</Text>
          <View style={styles.tagsContainer}>
            {sectorsList.length > 0 ? (
              sectorsList.map(item => {
                const itemId = item.id || item;
                const isSelected = form.sector_ids?.includes(itemId);
                return (
                  <TouchableOpacity
                    key={itemId}
                    style={[styles.tagButton, isSelected && styles.tagButtonActive]}
                    onPress={() => toggleSelection('sector_ids', itemId)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.tagText, isSelected && styles.tagTextActive]}>
                      {item.name || item}
                    </Text>
                  </TouchableOpacity>
                );
              })
            ) : (
              <Text style={styles.emptyText}>Aucun secteur disponible</Text>
            )}
          </View>
        </View>

        {/* Domaines métier */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Domaines métier</Text>
          <View style={styles.tagsContainer}>
            {domainsList.length > 0 ? (
              domainsList.map(item => {
                const itemId = item.id || item;
                const isSelected = form.company_domain_ids?.includes(itemId);
                return (
                  <TouchableOpacity
                    key={itemId}
                    style={[styles.tagButton, isSelected && styles.tagButtonActive]}
                    onPress={() => toggleSelection('company_domain_ids', itemId)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.tagText, isSelected && styles.tagTextActive]}>
                      {item.label || item.name || item}
                    </Text>
                  </TouchableOpacity>
                );
              })
            ) : (
              <Text style={styles.emptyText}>Aucun domaine disponible</Text>
            )}
          </View>
        </View>

      </ScrollView>

      {/* Invite d'enregistrement intégrée au flux vertical de SafeAreaView */}
      {isDirty && !impact && (
        <View style={styles.savePromptContainer}>
          <Text style={styles.savePromptText}>Voulez-vous enregistrer les modifications ?</Text>
          <View style={styles.promptActions}>
            <TouchableOpacity style={styles.promptCancelBtn} onPress={resetChanges} disabled={saving}>
              <Text style={styles.promptCancelText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.promptConfirmBtn} onPress={handleSave} disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Save size={16} color="#fff" />
                  <Text style={styles.promptConfirmText}>Confirmer</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Modal d'impact sur les analystes */}
      <Modal visible={!!impact} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Domaines des analystes à mettre à jour</Text>
              <TouchableOpacity 
                onPress={() => { setImpact(null); setImpactUpdates({}); }}
                style={styles.modalCloseBtn}
              >
                <X size={20} color="#001a0d" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.impactList}>
              {impact?.map(analyst => (
                <View key={analyst.id} style={styles.impactItem}>
                  <View style={styles.impactUserHead}>
                    <Text style={styles.impactUserName}>{analyst.full_name || analyst.email}</Text>
                    <Text style={styles.impactUserEmail}>{analyst.email}</Text>
                  </View>
                  
                  <View style={styles.impactDetailGrid}>
                    <View style={styles.impactDetailCol}>
                      <Text style={styles.impactDetailLabel}>Domaines retirés</Text>
                      <Text style={styles.impactDetailValue}>
                        {(analyst.removed_domains || []).map(d => d.label || d).join(', ') || 'Aucun'}
                      </Text>
                    </View>
                    <View style={styles.impactDetailCol}>
                      <Text style={styles.impactDetailLabel}>Domaines disponibles</Text>
                      <Text style={styles.impactDetailValue}>
                        {selectedCompanyDomainOptions.map(d => d.label || d).join(', ') || 'Aucun'}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.tagsContainer, { marginTop: 10 }]}>
                    {selectedCompanyDomainOptions.map(domain => {
                      const domainId = domain.id || domain;
                      const isSelected = impactUpdates[analyst.id]?.includes(domainId);
                      return (
                        <TouchableOpacity
                          key={domainId}
                          style={[styles.tagButton, styles.compactTag, isSelected && styles.tagButtonActive]}
                          onPress={() => toggleImpactDomain(analyst.id, domainId)}
                        >
                          <Text style={[styles.tagText, isSelected && styles.tagTextActive]}>
                            {domain.label || domain}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.modalSecondaryBtn} 
                onPress={() => confirmImpactUpdates(true)} 
                disabled={saving}
              >
                <Text style={styles.modalSecondaryBtnText}>Modifier plus tard</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.modalPrimaryBtn} 
                onPress={() => confirmImpactUpdates(false)} 
                disabled={saving}
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalPrimaryBtnText}>Appliquer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screenContainer: { flex: 1, backgroundColor: '#fcfdfc' },
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  content: { padding: 20, paddingBottom: 20 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fcfdfc' },
  section: { marginBottom: 25 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d', marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#eef2f0' },
  inputGroup: { gap: 8 },
  inputLabel: { fontSize: 14, color: '#66706b', fontWeight: '500' },
  input: { backgroundColor: '#f8faf9', borderRadius: 12, padding: 14, fontSize: 15, color: '#001a0d', borderWidth: 1, borderColor: '#eef2f0' },
  readonlyInput: { color: '#66706b', backgroundColor: '#f3f4f3' },
  emptyText: { fontSize: 14, color: '#94a39b', fontStyle: 'italic', paddingLeft: 4 },
  
  // Tags / Badges
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagButton: { backgroundColor: '#f8faf9', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#eef2f0' },
  tagButtonActive: { backgroundColor: '#004d26', borderColor: '#004d26' }, 
  tagText: { fontSize: 13, color: '#001a0d', fontWeight: '500' },
  tagTextActive: { color: '#fff', fontWeight: '600' },
  compactTag: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 15 },

  // Barre d'enregistrement basse corrigée (plus de position absolue)
  savePromptContainer: { 
    backgroundColor: '#fff', 
    padding: 16,
    borderTopWidth: 1, 
    borderTopColor: '#eef2f0', 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, y: -4 }, 
    shadowOpacity: 0.06, 
    shadowRadius: 4, 
    elevation: 8 
  },
  savePromptText: { fontSize: 13, color: '#001a0d', fontWeight: '500', flex: 1, marginRight: 8 },
  promptActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  promptCancelBtn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#f3f4f3' },
  promptCancelText: { color: '#001a0d', fontWeight: '600', fontSize: 14 },
  promptConfirmBtn: { backgroundColor: '#004d26', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  promptConfirmText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  // Modale d'impact
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d', flex: 1, marginRight: 10 },
  modalCloseBtn: { padding: 4 },
  impactList: { marginBottom: 20 },
  impactItem: { padding: 16, backgroundColor: '#f8faf9', borderRadius: 16, marginBottom: 12, borderWidth: 1, borderColor: '#eef2f0' },
  impactUserHead: { marginBottom: 10 },
  impactUserName: { fontSize: 15, fontWeight: '700', color: '#001a0d' },
  impactUserEmail: { fontSize: 13, color: '#66706b' },
  impactDetailGrid: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  impactDetailCol: { flex: 1 },
  impactDetailLabel: { fontSize: 12, color: '#66706b', marginBottom: 2 },
  impactDetailValue: { fontSize: 13, fontWeight: '600', color: '#001a0d' },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalSecondaryBtn: { flex: 1, backgroundColor: '#f3f4f3', padding: 14, borderRadius: 12, alignItems: 'center' },
  modalSecondaryBtnText: { color: '#001a0d', fontWeight: '600' },
  modalPrimaryBtn: { flex: 1, backgroundColor: '#004d26', padding: 14, borderRadius: 12, alignItems: 'center' },
  modalPrimaryBtnText: { color: '#fff', fontWeight: '600' },
});