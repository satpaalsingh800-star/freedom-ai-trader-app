import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  StyleSheet,
  StatusBar
} from 'react-native';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090909" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>FREEDOM</Text>
        <Text style={styles.title}>AI TRADER</Text>
        <Text style={styles.subtitle}>SMART MARKET ANALYSIS</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>Market Scanner</Text>
          <Text style={styles.info}>Connecting market scanner...</Text>
          <Text style={styles.note}>
            Live market data will appear after API integration.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Best Trading Setup</Text>
          <Text style={styles.info}>Waiting for market data</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Top 10 Opportunities</Text>
          <Text style={styles.info}>Scanner not started yet</Text>
        </View>

        <Text style={styles.footer}>TRADE WITH DISCIPLINE</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090909' },
  content: { padding: 22, paddingTop: 45 },
  brand: {
    color: '#D6AD45',
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 4
  },
  title: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 5
  },
  subtitle: {
    color: '#B99A50',
    textAlign: 'center',
    fontSize: 11,
    marginTop: 8,
    marginBottom: 35
  },
  card: {
    backgroundColor: '#191919',
    borderColor: '#80652C',
    borderWidth: 1,
    borderRadius: 12,
    padding: 20,
    marginBottom: 18
  },
  heading: { color: '#D6AD45', fontSize: 18, fontWeight: 'bold' },
  info: { color: '#FFFFFF', fontSize: 15, marginTop: 15 },
  note: { color: '#999999', fontSize: 12, marginTop: 8 },
  footer: {
    color: '#A88B43',
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 25,
    letterSpacing: 2
  }
});
