import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, SafeAreaView, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Mail, Lock, User, Building, ChevronLeft, ChevronRight, LogIn } from 'lucide-react-native';
import api from '../api/client';

export default function SignupScreen({ navigation }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');

  const handleNext = () => {
    if (!firstName || !lastName || !email || !password) {
      Alert.alert('Champs requis', 'Remplissez tous les champs');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Mot de passe', 'Minimum 8 caractères');
      return;
    }
    setStep(2);
  };

  const handleSignup = async () => {
    if (!companyName) {
      Alert.alert('Champs requis', 'Nom de l\'entreprise requis');
      return;
    }
    setLoading(true);
    try {
      await api.post('/core/signup/', {
        email, password, first_name: firstName, last_name: lastName,
        company_name: companyName, sector: null,
      });
      Alert.alert(
        'Inscription réussie',
        'Votre compte est en attente de validation par un administrateur.',
        [{ text: 'OK', onPress: () => navigation.replace('Login') }]
      );
    } catch (err) {
      Alert.alert('Erreur', err.data?.email?.[0] || err.data?.company_name?.[0] || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={styles.inner}>
            <TouchableOpacity onPress={() => step === 1 ? navigation.goBack() : setStep(1)} style={styles.backBtn}>
              <ChevronLeft size={24} color="#001a0d" />
            </TouchableOpacity>

            <View style={styles.header}>
              <Text style={styles.logo}>REGLO</Text>
              <Text style={styles.title}>Créer un compte</Text>
              <Text style={styles.step}>Étape {step}/2</Text>
            </View>

            {step === 1 ? (
              <View style={styles.card}>
                <View style={styles.inputContainer}>
                  <User size={20} color="#94a39b" style={styles.icon} />
                  <TextInput style={styles.input} placeholder="Prénom" placeholderTextColor="#94a39b" value={firstName} onChangeText={setFirstName} />
                </View>
                <View style={styles.inputContainer}>
                  <User size={20} color="#94a39b" style={styles.icon} />
                  <TextInput style={styles.input} placeholder="Nom" placeholderTextColor="#94a39b" value={lastName} onChangeText={setLastName} />
                </View>
                <View style={styles.inputContainer}>
                  <Mail size={20} color="#94a39b" style={styles.icon} />
                  <TextInput style={styles.input} placeholder="Email professionnel" placeholderTextColor="#94a39b" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                </View>
                <View style={styles.inputContainer}>
                  <Lock size={20} color="#94a39b" style={styles.icon} />
                  <TextInput style={styles.input} placeholder="Mot de passe (8+ caractères)" placeholderTextColor="#94a39b" value={password} onChangeText={setPassword} secureTextEntry />
                </View>
                <TouchableOpacity style={styles.button} onPress={handleNext}>
                  <Text style={styles.buttonText}>Suivant</Text>
                  <ChevronRight size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.card}>
                <View style={styles.inputContainer}>
                  <Building size={20} color="#94a39b" style={styles.icon} />
                  <TextInput style={styles.input} placeholder="Nom de l'entreprise" placeholderTextColor="#94a39b" value={companyName} onChangeText={setCompanyName} />
                </View>
                <TouchableOpacity style={[styles.button, loading && styles.buttonDisabled]} onPress={handleSignup} disabled={loading}>
                  {loading ? <ActivityIndicator color="#fff" /> : <><Text style={styles.buttonText}>Créer mon compte</Text><LogIn size={20} color="#fff" /></>}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  step: { fontSize: 14, color: '#94a39b', marginTop: 5 },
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
