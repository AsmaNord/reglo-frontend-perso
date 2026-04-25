import { View, Text, StyleSheet } from 'react-native';

export default function RegulationsScreen() {
  return (
    <View style={styles.center}><Text>Veille Réglementaire (JORADP)</Text></View>
  );
}
const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center', alignItems: 'center' } });