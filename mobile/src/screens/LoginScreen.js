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
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image
} from 'react-native';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';

import regloLogo from '../../assets/regloLogo.png';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
            
            {/* HEADER AVEC LOGO ET TEXTE AGRANDIS COMME SUR L'IMAGE CIBLE */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <Image source={regloLogo} style={styles.brandIcon} resizeMode="contain" />
                <Text style={styles.brandText}>REGLO</Text>
              </View>
              <Text style={styles.title}>Connexion</Text>
              <Text style={styles.subtitle}>Accédez à votre veille réglementaire Reglo</Text>
            </View>

            <View style={styles.card}>
              {/* CHAMP EMAIL */}
              <View>
                <Text style={styles.label}>Email professionnel</Text>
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

              {/* CHAMP MOT DE PASSE */}
              <View>
                <Text style={styles.label}>Mot de passe</Text>
                <View style={styles.inputContainer}>
                  <Lock size={18} color="#94a39b" style={styles.icon} />
                  <TextInput
                    style={styles.input}
                    placeholder="••••••••"
                    placeholderTextColor="#94a39b"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.togglePassword}
                  >
                    {showPassword ? <EyeOff size={18} color="#94a39b" /> : <Eye size={18} color="#94a39b" />}
                  </TouchableOpacity>
                </View>
              </View>

              {/* MOT DE PASSE OUBLIÉ */}
              <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                <Text style={styles.forgot}>Mot de passe oublié ?</Text>
              </TouchableOpacity>

              {/* BOUTON SE CONNECTER */}
              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Se connecter</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* FOOTER */}
            <TouchableOpacity style={styles.signupLink} onPress={() => navigation.navigate('Signup')}>
              <Text style={styles.signupText}>
                Nouveau sur Reglo ? <Text style={styles.signupHighlight}>Créer un compte</Text>
              </Text>
            </TouchableOpacity>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  inner: { flex: 1, padding: 25, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 35 },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,                  
    marginBottom: 25,         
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
  title: { fontSize: 28, fontWeight: '700', color: '#032114', marginBottom: 8 },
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
  togglePassword: { padding: 5 },
  forgot: { textAlign: 'right', color: '#032114', fontWeight: '500', marginTop: -2, fontSize: 14 },
  button: {
    backgroundColor: '#032114', padding: 15, borderRadius: 10,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    marginTop: 15,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  signupLink: { alignItems: 'center', marginTop: 35 },
  signupText: { color: '#66706b', fontSize: 14 },
  signupHighlight: { color: '#032114', fontWeight: '600' },
});