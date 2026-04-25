import { View, Text, StyleSheet } from 'react-native';

export default function PerformanceScreen() {
  return (
    <View style={styles.center}><Text>Ecran de Performance</Text></View>
  );
}
const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center', alignItems: 'center' } });