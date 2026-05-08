import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, SafeAreaView } from 'react-native';
import { Mail, ChevronLeft, Send } from 'lucide-react-native';
import api from '../api/client';

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (!email) { Alert.alert('Champs requis', 'Email requis'); return; }
    setLoading(true);
    try {
      await api.post('/core/password-reset/', { email });
      Alert.alert('Email envoyé', 'Si ce compte existe, un email de réinitialisation a été envoyé.');
      navigation.goBack();
    } catch {
      Alert.alert('Erreur', 'Impossible d\'envoyer l\'email');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color="#001a0d" />
        </TouchableOpacity>
        <View style={styles.header}>
          <Text style={styles.logo}>REGLO</Text>
          <Text style={styles.title}>Mot de passe oublié</Text>
          <Text style={styles.subtitle}>Recevez un lien de réinitialisation par email</Text>
        </View>
        <View style={styles.card}>
          <View style={styles.inputContainer}>
            <Mail size={20} color="#94a39b" style={styles.icon} />
            <TextInput style={styles.input} placeholder="Email professionnel" placeholderTextColor="#94a39b" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          </View>
          <TouchableOpacity style={[styles.button, loading && styles.buttonDisabled]} onPress={handleReset} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <><Text style={styles.buttonText}>Envoyer</Text><Send size={20} color="#fff" /></>}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  inner: { flex: 1, padding: 25, justifyContent: 'center' },
  backBtn: { position: 'absolute', top: 20, left: 20, zIndex: 10, padding: 10 },
  header: { alignItems: 'center', marginBottom: 30 },
  logo: { fontSize: 32, fontWeight: '900', color: '#001a0d', letterSpacing: -2 },
  title: { fontSize: 20, fontWeight: '700', color: '#001a0d', marginTop: 10 },
  subtitle: { fontSize: 14, color: '#66706b', marginTop: 8, textAlign: 'center' },
  card: { gap: 15 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8faf9',
    borderRadius: 14, borderWidth: 1.5, borderColor: '#eef2f0', paddingHorizontal: 15,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 15, fontSize: 16, color: '#001a0d' },
  button: {
    backgroundColor: '#001a0d', padding: 18, borderRadius: 14,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    gap: 10, marginTop: 10,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
});
