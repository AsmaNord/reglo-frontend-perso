import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, SafeAreaView } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Mail, Lock, LogIn } from 'lucide-react-native'; // On utilise les icônes

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState(''); // On utilise l'email comme username
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Oups", "Il manque quelque chose !");
      return;
    }

    setLoading(true);
    try {
      // --- IMPORTANT : REMPLACE L'IP PAR LA TIENNE (hostname -I) ---
      // Et note le changement de l'URL vers /api/core/login/
      const response = await fetch('http://192.168.68.66:8000/api/core/login/', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        await SecureStore.setItemAsync('access_token', data.access);
        await SecureStore.setItemAsync('refresh_token', data.refresh);
        navigation.replace('Home');
      } else {
        Alert.alert("Erreur", data.detail || "Email ou mot de passe incorrect.");
      }
    } catch (error) {
      Alert.alert("Serveur injoignable", "Vérifie que Django tourne et que ton IP est correcte.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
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
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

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
      </View>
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
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#f8faf9', 
    borderRadius: 14, 
    borderWidth: 1.5, 
    borderColor: '#eef2f0',
    paddingHorizontal: 15
  },
  icon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 15, fontSize: 16, color: '#001a0d' },
  button: { 
    backgroundColor: '#001a0d', 
    padding: 18, 
    borderRadius: 14, 
    flexDirection: 'row', 
    justifyContent: 'center', 
    alignItems: 'center',
    gap: 10,
    marginTop: 10
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 18 }
});