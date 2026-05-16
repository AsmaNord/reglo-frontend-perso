import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Image,
  KeyboardAvoidingView, 
  Platform,
  ScrollView
} from 'react-native';
import { Mail, ChevronLeft, Send } from 'lucide-react-native';
import api from '../api/client';

import regloLogo from '../../assets/regloLogo.png';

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
      {/* 👈 On enveloppe le tout pour remonter l'écran quand le clavier apparaît */}
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={styles.inner}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <ChevronLeft size={24} color="#032114" />
            </TouchableOpacity>

            {/* HEADER IDENTIQUE AU LOGIN SCREEN AVEC AJUSTEMENTS DE MARQUE */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <Image source={regloLogo} style={styles.brandIcon} resizeMode="contain" />
                <Text style={styles.brandText}>REGLO</Text>
              </View>
              <Text style={styles.title}>Mot de passe oublié</Text>
              <Text style={styles.subtitle}>Recevez un lien de réinitialisation par email</Text>
            </View>

            <View style={styles.card}>
              {/* CHAMP EMAIL AVEC LE LABEL DEMANDÉ */}
              <View>
                <Text style={styles.label}>Adresse e-mail</Text>
                <View style={styles.inputContainer}>
                  <Mail size={18} color="#94a39b" style={styles.icon} />
                  <TextInput
                    style={styles.input}
                    placeholder="exemple@entreprise.dz"
                    placeholderTextColor="#94a39b"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>

              <TouchableOpacity style={[styles.button, loading && styles.buttonDisabled]} onPress={handleReset} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>Envoyer le lien</Text>
                    <Send size={18} color="#fff" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  inner: { flex: 1, padding: 25, justifyContent: 'center' },
  backBtn: { position: 'absolute', top: 20, left: 20, zIndex: 10, padding: 10 },
  header: { alignItems: 'center', marginBottom: 35 },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 5,
  },
  brandIcon: {
    width: 120,
    height: 120,
    marginTop: 20,
    marginLeft: -50,
  },
  brandText: {
    fontSize: 36,
    fontWeight: '900',
    color: '#165e3b',
    letterSpacing: -1,
    marginLeft: -35,
  },
  title: { fontSize: 24, fontWeight: '700', color: '#032114', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#66706b', fontWeight: '400', textAlign: 'center' },
  card: { gap: 16 },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#032114',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff',
    borderRadius: 10, borderWidth: 1.5, borderColor: '#eef2f0', paddingHorizontal: 15,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 14, fontSize: 15, color: '#032114' },
  button: {
    backgroundColor: '#032114', padding: 15, borderRadius: 10,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    gap: 10, 
    marginTop: 15,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});