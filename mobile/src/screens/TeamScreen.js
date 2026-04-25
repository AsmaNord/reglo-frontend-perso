import React, { useState, useEffect } from 'react';
import { 
    View, Text, StyleSheet, FlatList, TouchableOpacity, 
    TextInput, Alert, ActivityIndicator, Dimensions 
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { 
    UserPlus, Mail, Shield, Trash2, Crown, 
    Lock, CheckCircle2 
} from 'lucide-react-native';
import { Picker } from '@react-native-picker/picker';

const { width } = Dimensions.get('window');

export default function TeamScreen() {
    const [collaborators, setCollaborators] = useState([]);
    const [loading, setLoading] = useState(true);
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("LECTEUR");
    const [inviting, setInviting] = useState(false);

    const MAX_FREE_MEMBERS = 4;
    const isQuotaReached = collaborators.length >= MAX_FREE_MEMBERS;

    useEffect(() => { fetchTeam(); }, []);

    const fetchTeam = async () => {
        try {
            const token = await SecureStore.getItemAsync('access_token');
            const response = await fetch('http://192.168.68.66:8000/api/core/my-team/', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await response.json();
            setCollaborators(Array.isArray(data) ? data : []);
        } catch (err) {
            Alert.alert("Erreur", "Connexion au serveur impossible");
        } finally { setLoading(false); }
    };

    const handleInvite = async () => {
        if (!email) return;
        setInviting(true);
        try {
            const token = await SecureStore.getItemAsync('access_token');
            const response = await fetch('http://192.168.68.66:8000/api/core/invite-collaborator/', {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json' 
                },
                body: JSON.stringify({ email, role })
            });
            if (response.ok) {
                setEmail("");
                fetchTeam();
                Alert.alert("Succès", `Invitation envoyée !`);
            }
        } catch (err) { Alert.alert("Erreur", "L'invitation a échoué"); }
        finally { setInviting(false); }
    };

    const handleRoleChange = async (userId, newRole) => {
        try {
            const token = await SecureStore.getItemAsync('access_token');
            await fetch(`http://192.168.68.66:8000/api/core/update-role/${userId}/`, {
                method: 'PATCH',
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ role: newRole })
            });
            fetchTeam();
        } catch (err) { Alert.alert("Erreur", "Changement de rôle impossible"); }
    };

    const confirmDelete = (userId) => {
        Alert.alert(
            "Supprimer ?",
            "Voulez-vous vraiment retirer ce membre ?",
            [
                { text: "Annuler", style: "cancel" },
                { 
                    text: "Oui, Supprimer", 
                    style: "destructive", 
                    onPress: async () => {
                        const token = await SecureStore.getItemAsync('access_token');
                        await fetch(`http://192.168.68.66:8000/api/core/delete-collaborator/${userId}/`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        fetchTeam();
                    }
                }
            ]
        );
    };

    const renderHeader = () => (
        <View style={styles.headerSection}>
            <View style={styles.quotaContainer}>
                <View style={styles.quotaTextRow}>
                    <Text style={styles.quotaLabel}>Licences Gratuites</Text>
                    <Text style={[styles.quotaValue, isQuotaReached && styles.textFull]}>
                        {collaborators.length} / {MAX_FREE_MEMBERS}
                    </Text>
                </View>
                <View style={styles.progressBarTrack}>
                    <View style={[styles.progressBarFill, { 
                        width: `${Math.min((collaborators.length / MAX_FREE_MEMBERS) * 100, 100)}%`,
                        backgroundColor: isQuotaReached ? '#001a0d' : '#2da464'
                    }]} />
                </View>
                {isQuotaReached && (
                    <View style={styles.premiumTag}>
                        <Crown size={12} color="#f59e0b" />
                        <Text style={styles.premiumTagText}>Plan Limité (Premium requis pour plus)</Text>
                    </View>
                )}
            </View>

            <View style={[styles.inviteCard, isQuotaReached && styles.cardLocked]}>
                <View style={styles.inviteHeader}>
                    <UserPlus size={20} color={isQuotaReached ? "#94a39b" : "#2da464"} />
                    <Text style={styles.inviteTitle}>Inviter un membre</Text>
                </View>

                {!isQuotaReached ? (
                    <View>
                        <View style={styles.inputGroup}>
                            <Mail size={18} color="#94a39b" />
                            <TextInput 
                                style={styles.input}
                                placeholder="adresse@email.com"
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                            />
                        </View>
                        <View style={styles.pickerContainer}>
                            <Shield size={18} color="#94a39b" />
                            <Picker
                                selectedValue={role}
                                onValueChange={(v) => setRole(v)}
                                style={styles.picker}
                            >
                                <Picker.Item label="Lecteur" value="LECTEUR" />
                                <Picker.Item label="Analyste" value="ANALYSTE" />
                            </Picker>
                        </View>
                        <TouchableOpacity style={styles.submitBtn} onPress={handleInvite} disabled={inviting}>
                            {inviting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Envoyer l'invitation</Text>}
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View style={styles.lockOverlay}>
                        <Lock size={24} color="#001a0d" />
                        <Text style={styles.lockText}>Quota atteint. Supprimez un membre ou passez au premium.</Text>
                    </View>
                )}
            </View>
            <Text style={styles.listTitle}>Membres de l'équipe</Text>
        </View>
    );

    return (
        <View style={styles.container}>
            {loading ? <ActivityIndicator size="large" color="#2da464" style={{marginTop: 50}} /> : (
                <FlatList
                    ListHeaderComponent={renderHeader}
                    data={collaborators}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={({ item }) => (
                        <View style={styles.memberCard}>
                            <View style={styles.memberMain}>
                                <View style={styles.avatar}>
                                    <Text style={styles.avatarText}>{item.email[0].toUpperCase()}</Text>
                                </View>
                                <View style={styles.info}>
                                    <Text style={styles.email} numberOfLines={1}>{item.email}</Text>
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
                                <TouchableOpacity 
                                    style={[styles.roleOption, item.role === 'LECTEUR' && styles.activeRole]} 
                                    onPress={() => handleRoleChange(item.id, 'LECTEUR')}
                                >
                                    <Text style={[styles.roleOptionText, item.role === 'LECTEUR' && styles.activeRoleText]}>LECTEUR</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    style={[styles.roleOption, item.role === 'ANALYSTE' && styles.activeRole]} 
                                    onPress={() => handleRoleChange(item.id, 'ANALYSTE')}
                                >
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
    quotaContainer: { backgroundColor: '#fff', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#eef2f0', marginBottom: 20 },
    quotaTextRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    quotaLabel: { color: '#66706b', fontWeight: '600' },
    quotaValue: { fontWeight: '800', color: '#2da464' },
    textFull: { color: '#001a0d' },
    progressBarTrack: { height: 8, backgroundColor: '#f0f2f1', borderRadius: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4 },
    premiumTag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
    premiumTagText: { fontSize: 12, color: '#f59e0b', fontWeight: 'bold' },
    inviteCard: { backgroundColor: '#fff', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#2da464', borderStyle: 'dashed' },
    cardLocked: { borderColor: '#eef2f0', backgroundColor: '#f8faf9', borderStyle: 'solid' },
    inviteHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
    inviteTitle: { fontSize: 16, fontWeight: '700', color: '#001a0d' },
    inputGroup: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8faf9', paddingHorizontal: 12, borderRadius: 12, marginBottom: 10 },
    input: { flex: 1, paddingVertical: 12, marginLeft: 10 },
    pickerContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8faf9', paddingHorizontal: 12, borderRadius: 12, marginBottom: 15 },
    picker: { flex: 1, height: 50 },
    submitBtn: { backgroundColor: '#001a0d', padding: 15, borderRadius: 12, alignItems: 'center' },
    submitBtnText: { color: '#fff', fontWeight: 'bold' },
    lockOverlay: { alignItems: 'center', padding: 10 },
    lockText: { color: '#66706b', textAlign: 'center', marginTop: 10 },
    listTitle: { fontSize: 18, fontWeight: '800', color: '#001a0d', marginTop: 25, marginBottom: 15 },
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
    activeRoleText: { color: '#001a0d' }
});