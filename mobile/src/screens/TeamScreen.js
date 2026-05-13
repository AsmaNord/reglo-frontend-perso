import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { UserPlus, Mail, Shield, Trash2, Crown, Lock } from 'lucide-react-native';
import { Picker } from '@react-native-picker/picker';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';

export default function TeamScreen() {
  const [teamData, setTeamData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('LECTEUR');
  const [domains, setDomains] = useState([]);
  const [selectedDomainIds, setSelectedDomainIds] = useState([]);
  const [inviting, setInviting] = useState(false);

  useFocusEffect(
    useCallback(() => { fetchTeam(); }, [])
  );

  const fetchTeam = async () => {
    try {
      const data = await api.get('/manager/team/');
      setTeamData(data);
      if (data?.company_domains) setDomains(data.company_domains);
    } catch {
      Alert.alert('Erreur', 'Connexion au serveur impossible');
    } finally { setLoading(false); }
  };

  const members = teamData?.members || [];
  const pendingInvitations = teamData?.pending_invitations || [];
  
  // LOGIQUE DE QUOTA : 1 (Manager) + Membres + Invitations
  const MAX_FREE_MEMBERS = 3;
  const totalOccupied = 1 + members.length + pendingInvitations.length;
  const isQuotaReached = totalOccupied >= MAX_FREE_MEMBERS;

  const handleInvite = async () => {
    if (!email || isQuotaReached) return;
    setInviting(true);
    try {
      await api.post('/manager/team/invite/', { email, role, company_domain_ids: selectedDomainIds });
      setEmail('');
      setSelectedDomainIds([]);
      fetchTeam();
      Alert.alert('Succès', 'Invitation envoyée !');
    } catch (err) {
      Alert.alert('Erreur', err.data?.email?.[0] || err.message);
    } finally { setInviting(false); }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await api.patch(`/manager/team/${userId}/role/`, { role: newRole });
      fetchTeam();
    } catch { Alert.alert('Erreur', 'Changement de rôle impossible'); }
  };

  const confirmDelete = (userId) => {
    Alert.alert('Supprimer ?', 'Voulez-vous vraiment retirer ce membre ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Oui, Supprimer', style: 'destructive', onPress: async () => {
        try {
          await api.delete(`/manager/team/${userId}/revoke/`);
          fetchTeam();
        } catch { Alert.alert('Erreur', 'Suppression impossible'); }
      }},
    ]);
  };

  const toggleDomain = (domainId) => {
    setSelectedDomainIds(prev =>
      prev.includes(domainId) ? prev.filter(id => id !== domainId) : [...prev, domainId]
    );
  };

  const renderHeader = () => (
    <View style={styles.headerSection}>
      <Text style={styles.mainTitle}>Mon Équipe</Text>

      <View style={styles.quotaContainer}>
        <View style={styles.quotaTextRow}>
          <Text style={styles.quotaLabel}>Licences Gratuites</Text>
          <Text style={[styles.quotaValue, isQuotaReached && styles.textFull]}>
            {totalOccupied} / {MAX_FREE_MEMBERS}
          </Text>
        </View>
        <View style={styles.progressBarTrack}>
          <View style={[styles.progressBarFill, { width: `${Math.min((totalOccupied / MAX_FREE_MEMBERS) * 100, 100)}%`, backgroundColor: '#f97316' }]} />
        </View>
        <View style={styles.premiumTag}>
          <Crown size={12} color="#001a0d" />
          <Text style={styles.premiumTagText}>Plan Limité</Text>
        </View>
      </View>

      <View style={[styles.inviteCard, isQuotaReached && styles.cardLocked]}>
        <View style={styles.inviteHeader}>
          <UserPlus size={20} color={isQuotaReached ? '#94a39b' : '#2da464'} />
          <Text style={styles.inviteTitle}>{isQuotaReached ? "Quota Maximum Atteint" : "Inviter un membre"}</Text>
        </View>
        {!isQuotaReached ? (
          <View>
            <View style={styles.inputGroup}>
              <Mail size={18} color="#94a39b" />
              <TextInput style={styles.input} placeholder="adresse@email.com" placeholderTextColor="#94a39b" value={email} onChangeText={setEmail} autoCapitalize="none" />
            </View>
            <View style={styles.pickerContainer}>
              <Shield size={18} color="#94a39b" />
              <Picker selectedValue={role} onValueChange={(v) => setRole(v)} style={styles.picker}>
                <Picker.Item label="Lecteur" value="LECTEUR" />
                <Picker.Item label="Analyste" value="ANALYSTE" />
              </Picker>
            </View>
            {domains.length > 0 && (
              <View style={styles.domainsRow}>
                <Text style={styles.domainsLabel}>Domaines (optionnel):</Text>
                <View style={styles.domainsList}>
                  {domains.map(d => (
                    <TouchableOpacity key={d.id} style={[styles.domainChip, selectedDomainIds.includes(d.id) && styles.domainChipActive]} onPress={() => toggleDomain(d.id)}>
                      <Text style={[styles.domainChipText, selectedDomainIds.includes(d.id) && styles.domainChipTextActive]}>{d.label || d.key}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            <TouchableOpacity style={styles.submitBtn} onPress={handleInvite} disabled={inviting}>
              {inviting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Envoyer l'invitation</Text>}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.lockOverlay}>
            <Lock size={24} color="#001a0d" />
            <Text style={styles.lockText}>Vous avez atteint la limite de votre plan actuel.</Text>
          </View>
        )}
      </View>

      {pendingInvitations.length > 0 && (
        <View style={styles.pendingSection}>
          <Text style={styles.listTitle}>Invitations en attente ({pendingInvitations.length})</Text>
          {pendingInvitations.map((inv) => (
            <View key={inv.id} style={styles.pendingCard}>
              <Mail size={16} color="#f59e0b" />
              <Text style={styles.pendingEmail} numberOfLines={1}>{inv.email}</Text>
              <Text style={styles.pendingRole}>{inv.role}</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.listTitle}>Membres de l'équipe ({members.length})</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? <ActivityIndicator size="large" color="#2da464" style={{ marginTop: 50 }} /> : (
        <FlatList
          ListHeaderComponent={renderHeader}
          data={members}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.memberCard}>
              <View style={styles.memberMain}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.email[0].toUpperCase()}</Text>
                </View>
                <View style={styles.info}>
                  <Text style={styles.email} numberOfLines={1}>{item.full_name || item.email}</Text>
                  <View style={styles.roleBadgeContainer}>
                    <Shield size={12} color="#2da464" />
                    <Text style={styles.roleBadgeText}>{item.role}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => confirmDelete(item.id)} style={styles.deleteBtn}>
                  <Trash2 size={20} color="#ff6b6b" />
                </TouchableOpacity>
              </View>
              <View style={styles.roleSwitchRow}>
                <TouchableOpacity style={[styles.roleOption, item.role === 'LECTEUR' && styles.activeRole]} onPress={() => handleRoleChange(item.id, 'LECTEUR')}>
                  <Text style={[styles.roleOptionText, item.role === 'LECTEUR' && styles.activeRoleText]}>LECTEUR</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.roleOption, item.role === 'ANALYSTE' && styles.activeRole]} onPress={() => handleRoleChange(item.id, 'ANALYSTE')}>
                  <Text style={[styles.roleOptionText, item.role === 'ANALYSTE' && styles.activeRoleText]}>ANALYSTE</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 40 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  headerSection: { padding: 20 },
  mainTitle: { fontSize: 28, fontWeight: '900', color: '#001a0d', marginBottom: 25, marginTop: 10 },
  quotaContainer: { backgroundColor: '#fff', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
  quotaTextRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  quotaLabel: { color: '#66706b', fontWeight: '600' },
  quotaValue: { fontWeight: '800', color: '#2da464' },
  textFull: { color: '#001a0d' },
  progressBarTrack: { height: 8, backgroundColor: '#f0f2f1', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  premiumTag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  premiumTagText: { fontSize: 12, color: '#001a0d', fontWeight: 'bold' },
  inviteCard: { backgroundColor: '#fff', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#2da464', borderStyle: 'dashed' },
  cardLocked: { borderColor: '#eef2f0', backgroundColor: '#f8faf9', borderStyle: 'solid' },
  inviteHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  inviteTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d' },
  inputGroup: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8faf9', paddingHorizontal: 12, borderRadius: 12, marginBottom: 10 },
  input: { flex: 1, paddingVertical: 12, marginLeft: 10, color: '#001a0d' },
  pickerContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8faf9', paddingHorizontal: 12, borderRadius: 12, marginBottom: 15 },
  picker: { flex: 1, height: 50, color: '#001a0d' },
  domainsRow: { marginBottom: 15 },
  domainsLabel: { fontSize: 12, color: '#66706b', marginBottom: 8, fontWeight: '600' },
  domainsList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  domainChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: '#f8faf9', borderWidth: 1, borderColor: '#eef2f0' },
  domainChipActive: { backgroundColor: '#001a0d', borderColor: '#001a0d' },
  domainChipText: { fontSize: 11, color: '#66706b', fontWeight: '600' },
  domainChipTextActive: { color: '#fff' },
  submitBtn: { backgroundColor: '#001a0d', padding: 15, borderRadius: 12, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: 'bold' },
  lockOverlay: { alignItems: 'center', padding: 10 },
  lockText: { color: '#66706b', textAlign: 'center', marginTop: 10 },
  pendingSection: { marginTop: 25 },
  listTitle: { fontSize: 18, fontWeight: '800', color: '#001a0d', marginTop: 25, marginBottom: 15 },
  pendingCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 14, borderRadius: 14, marginBottom: 8, borderWidth: 1, borderColor: '#eef2f0', gap: 10 },
  pendingEmail: { flex: 1, fontSize: 14, color: '#001a0d', fontWeight: '500' },
  pendingRole: { fontSize: 12, color: '#94a39b', fontWeight: '600' },
  memberCard: { backgroundColor: '#fff', marginHorizontal: 20, padding: 15, borderRadius: 20, marginBottom: 15, elevation: 3, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5 },
  memberMain: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: '#d4f5e2', justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#2da464', fontWeight: 'bold', fontSize: 18 },
  info: { marginLeft: 12, flex: 1 },
  email: { fontWeight: '600', color: '#001a0d', fontSize: 15 },
  roleBadgeContainer: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  roleBadgeText: { fontSize: 12, color: '#2da464', fontWeight: 'bold' },
  deleteBtn: { padding: 10 },
  roleSwitchRow: { flexDirection: 'row', marginTop: 15, backgroundColor: '#f8faf9', borderRadius: 12, padding: 4 },
  roleOption: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  activeRole: { backgroundColor: '#fff', elevation: 2 },
  roleOptionText: { fontSize: 12, color: '#94a39b', fontWeight: '700' },
  activeRoleText: { color: '#001a0d' },
});