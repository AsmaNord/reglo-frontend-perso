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
  ScrollView, 
  KeyboardAvoidingView, 
  Platform,
  Image 
} from 'react-native';
import { Mail, Lock, User, Building2, FileText, ChevronLeft, ChevronRight, LogIn } from 'lucide-react-native';
import api from '../api/client';

import regloLogo from '../../assets/regloLogo.png';

export default function SignupScreen({ navigation }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Étape 1 : Profil
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Étape 2 : Entreprise
  const [companyName, setCompanyName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');

  const handleNext = () => {
    if (!firstName || !lastName || !email || !password || !confirmPassword) {
      Alert.alert('Champs requis', 'Remplissez tous les champs obligatoires');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Mot de passe', 'Minimum 8 caractères');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas');
      return;
    }
    setStep(2);
  };

  const handleSignup = async () => {
    if (!companyName || !registrationNumber) {
      Alert.alert('Champs requis', 'Veuillez remplir toutes les informations sur l\'entreprise');
      return;
    }
    setLoading(true);
    try {
      await api.post('/core/signup/', {
        email, 
        password, 
        first_name: firstName, 
        last_name: lastName,
        company_name: companyName, 
        registration_number: registrationNumber,
        sector: null, // Reste inchangé pour l'instant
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
              <ChevronLeft size={24} color="#032114" />
            </TouchableOpacity>

            {/* HEADER HARMONISÉ IDENTIQUE AU LOGIN SCREEN */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <Image source={regloLogo} style={styles.brandIcon} resizeMode="contain" />
                <Text style={styles.brandText}>REGLO</Text>
              </View>
              <Text style={styles.title}>Inscription Manager</Text>
              <Text style={styles.step}>Étape {step}/2</Text>
            </View>

            {step === 1 ? (
              <View style={styles.card}>
                
                {/* NOM */}
                <View>
                  <Text style={styles.label}>Nom *</Text>
                  <View style={styles.inputContainer}>
                    <User size={18} color="#94a39b" style={styles.icon} />
                    <TextInput style={styles.input} placeholder="Belkacem" placeholderTextColor="#94a39b" value={lastName} onChangeText={setLastName} />
                  </View>
                </View>

                {/* PRÉNOM */}
                <View>
                  <Text style={styles.label}>Prénom *</Text>
                  <View style={styles.inputContainer}>
                    <User size={18} color="#94a39b" style={styles.icon} />
                    <TextInput style={styles.input} placeholder="Mouloud" placeholderTextColor="#94a39b" value={firstName} onChangeText={setFirstName} />
                  </View>
                </View>

                {/* EMAIL */}
                <View>
                  <Text style={styles.label}>Email professionnel *</Text>
                  <View style={styles.inputContainer}>
                    <Mail size={18} color="#94a39b" style={styles.icon} />
                    <TextInput style={styles.input} placeholder="m.bel@entreprise.dz" placeholderTextColor="#94a39b" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                  </View>
                </View>

                {/* MOT DE PASSE */}
                <View>
                  <Text style={styles.label}>Mot de passe *</Text>
                  <View style={styles.inputContainer}>
                    <Lock size={18} color="#94a39b" style={styles.icon} />
                    <TextInput style={styles.input} placeholder="8+ caractères" placeholderTextColor="#94a39b" value={password} onChangeText={setPassword} secureTextEntry />
                  </View>
                </View>

                {/* CONFIRMER LE MOT DE PASSE */}
                <View>
                  <Text style={styles.label}>Confirmer le mot de passe *</Text>
                  <View style={styles.inputContainer}>
                    <Lock size={18} color="#94a39b" style={styles.icon} />
                    <TextInput style={styles.input} placeholder="••••••••" placeholderTextColor="#94a39b" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
                  </View>
                  {confirmPassword !== '' && password !== confirmPassword && (
                    <Text style={styles.errorText}>Les mots de passe ne correspondent pas</Text>
                  )}
                </View>

                <TouchableOpacity style={styles.button} onPress={handleNext}>
                  <Text style={styles.buttonText}>Suivant</Text>
                  <ChevronRight size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.card}>
                
                {/* SOCIÉTÉ */}
                <View>
                  <Text style={styles.label}>Société *</Text>
                  <View style={styles.inputContainer}>
                    <Building2 size={18} color="#94a39b" style={styles.icon} />
                    <TextInput style={styles.input} placeholder="Nom officiel" placeholderTextColor="#94a39b" value={companyName} onChangeText={setCompanyName} />
                  </View>
                </View>

                {/* N° REGISTRE DU COMMERCE */}
                <View>
                  <Text style={styles.label}>N° Registre Commerce *</Text>
                  <View style={styles.inputContainer}>
                    <FileText size={18} color="#94a39b" style={styles.icon} />
                    <TextInput style={styles.input} placeholder="Ex: 21B0123456" placeholderTextColor="#94a39b" value={registrationNumber} onChangeText={setRegistrationNumber} />
                  </View>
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
  container: { flex: 1, backgroundColor: '#ffffff' },
  inner: { flex: 1, padding: 25, justifyContent: 'center' },
  backBtn: { position: 'absolute', top: 20, left: 20, zIndex: 10, padding: 10 },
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
  title: { fontSize: 24, fontWeight: '700', color: '#032114', marginBottom: 4 },
  step: { fontSize: 14, color: '#66706b', fontWeight: '500' },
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
  errorText: { color: '#dc2626', fontSize: 13, marginTop: 4, fontWeight: '500' },
  button: {
    backgroundColor: '#032114', padding: 15, borderRadius: 10,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    gap: 10, marginTop: 15,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});