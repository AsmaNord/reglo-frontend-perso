import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Mail, Lock, LogIn } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Oups', 'Email et mot de passe requis');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (err) {
      if (err.message === 'session_expired') {
        Alert.alert('Session expirée', 'Veuillez vous reconnecter');
      } else {
        Alert.alert('Erreur', err.message || 'Email ou mot de passe incorrect');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={styles.inner}>
            <View style={styles.header}>
              <Text style={styles.logo}>REGLO</Text>
              <Text style={styles.subtitle}>Veille réglementaire</Text>
            </View>

            <View style={styles.card}>
              <View style={styles.inputContainer}>
                <Mail size={20} color="#94a39b" style={styles.icon} />
                <TextInput
                  style={styles.input}
                  placeholder="Email professionnel"
                  placeholderTextColor="#94a39b"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <View style={styles.inputContainer}>
                <Lock size={20} color="#94a39b" style={styles.icon} />
                <TextInput
                  style={styles.input}
                  placeholder="Mot de passe"
                  placeholderTextColor="#94a39b"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                />
              </View>

              <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                <Text style={styles.forgot}>Mot de passe oublié ?</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>Se connecter</Text>
                    <LogIn size={20} color="#fff" />
                  </>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.signupLink} onPress={() => navigation.navigate('Signup')}>
              <Text style={styles.signupText}>
                Pas encore de compte ? <Text style={styles.signupHighlight}>S'inscrire</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfc' },
  inner: { flex: 1, padding: 25, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 40 },
  logo: { fontSize: 42, fontWeight: '900', color: '#001a0d', letterSpacing: -2 },
  subtitle: { fontSize: 16, color: '#66706b', fontWeight: '500' },
  card: { gap: 15 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8faf9',
    borderRadius: 14, borderWidth: 1.5, borderColor: '#eef2f0', paddingHorizontal: 15,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 15, fontSize: 16, color: '#001a0d' },
  forgot: { textAlign: 'right', color: '#2da464', fontWeight: '600', marginTop: -5 },
  button: {
    backgroundColor: '#001a0d', padding: 18, borderRadius: 14,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    gap: 10, marginTop: 10,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
  signupLink: { alignItems: 'center', marginTop: 30 },
  signupText: { color: '#66706b', fontSize: 15 },
  signupHighlight: { color: '#2da464', fontWeight: '700' },
});
