import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica' },
  title: { fontSize: 18, marginBottom: 10, fontWeight: 'bold' },
  footer: { position: 'absolute', bottom: 30, left: 40, fontSize: 10, color: 'grey' }
});

const RegulationPDF = ({ data, sections }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <Text style={styles.title}>{data.title}</Text>
      <View>
        {sections.map((s, i) => (
          <Text key={i} style={{ marginBottom: 10, fontSize: 12 }}>
            {s.title}: {s.content}
          </Text>
        ))}
      </View>
      <Text style={styles.footer}>© 2026 Plateforme REGLO</Text>
    </Page>
  </Document>
);

export default RegulationPDF;