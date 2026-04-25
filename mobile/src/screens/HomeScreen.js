import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export default function HomeScreen({ navigation }) {
  const handleLogout = async () => {
    await SecureStore.deleteItemAsync('access_token');
    navigation.replace('Login'); // Retour au login
  };

  return (
    <View style={styles.container}>
      <Text style={styles.welcome}>Tableau de Bord REGLO</Text>
      <Text style={styles.text}>Tu es officiellement connecté !</Text>
      
      <TouchableOpacity style={styles.button} onPress={handleLogout}>
        <Text style={styles.buttonText}>Se déconnecter</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fcfdfc' },
  welcome: { fontSize: 24, fontWeight: 'bold', color: '#001a0d' },
  text: { color: '#66706b', marginTop: 10 },
  button: { marginTop: 30, padding: 15, backgroundColor: '#e53935', borderRadius: 10 },
  buttonText: { color: 'white', fontWeight: 'bold' }
});