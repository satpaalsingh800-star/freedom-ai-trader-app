
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  StyleSheet,
  StatusBar,
  Pressable,
  ActivityIndicator
} from 'react-native';

import { getMarketData } from './src/market';

export default function App() {
  const [coins, setCoins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState('');

  async function loadMarket() {
    setError('');

    try {
      const data = await getMarketData();

      if (!data.length) {
        throw new Error('Market data nahi mila. Dobara try karein.');
      }

      setCoins(data.slice(0, 10));
      setUpdated(new Date().toLocaleTimeString());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMarket();

    const timer = setInterval(loadMarket, 30000);
    return () => clearInterval(timer);
  }, []);

  function price(value) {
    return Number(value).toLocaleString('en-IN', {
      maximumFractionDigits: 6
    });
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090909" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>FREEDOM</Text>
        <Text style={styles.title}>AI TRADER</Text>
        <Text style={styles.subtitle}>LIVE MARKET SCANNER</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>SUNCRYPTO MARKET</Text>

          <Text style={styles.info}>
            {loading ? 'Loading market data...' : 'Market Data Status'}
          </Text>

          {loading && (
            <ActivityIndicator color="#D6AD45" size="large" />
          )}

          {!!error && (
            <Text style={styles.error}>{error}</Text>
          )}

          {!!updated && (
            <Text style={styles.note}>Last update: {updated}</Text>
          )}

          <Pressable style={styles.button} onPress={loadMarket}>
            <Text style={styles.buttonText}>REFRESH MARKET</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>TOP 10 COINS</Text>

          {coins.map((coin, index) => (
            <View style={styles.coin} key={coin.symbol || index}>
              <View style={styles.coinInfo}>
                <Text style={styles.coinName}>
                  {index + 1}. {coin.name || coin.symbol}
                </Text>
                <Text style={styles.symbol}>{coin.symbol}</Text>
              </View>

              <View style={styles.priceInfo}>
                <Text style={styles.price}>
                  ₹{price(coin.price)}
                </Text>
                <Text style={[
                  styles.change,
                  { color: coin.change >= 0 ? '#27D17F' : '#FF5555' }
                ]}>
                  {coin.change >= 0 ? '+' : ''}
                  {Number(coin.change).toFixed(2)}%
                </Text>
              </View>
            </View>
          ))}

          {!loading && !error && coins.length === 0 && (
            <Text style={styles.note}>No coins available.</Text>
          )}
        </View>

        <Text style={styles.footer}>TRADE WITH DISCIPLINE</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090909' },
  content: { padding: 20, paddingTop: 35 },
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
    marginBottom: 25
  },
  card: {
    backgroundColor: '#191919',
    borderColor: '#80652C',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 18
  },
  heading: {
    color: '#D6AD45',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12
  },
  info: { color: '#FFFFFF', fontSize: 14, marginBottom: 12 },
  note: { color: '#999999', fontSize: 12, marginTop: 10 },
  error: { color: '#FF5555', marginTop: 10 },
  button: {
    backgroundColor: '#80652C',
    padding: 13,
    borderRadius: 8,
    marginTop: 15
  },
  buttonText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: 'bold'
  },
  coin: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#333333'
  },
  coinInfo: { flex: 1 },
  coinName: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  symbol: { color: '#999999', fontSize: 11, marginTop: 4 },
  priceInfo: { alignItems: 'flex-end' },
  price: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  change: { fontSize: 12, marginTop: 5 },
  footer: {
    color: '#A88B43',
    textAlign: 'center',
    marginTop: 15,
    marginBottom: 25,
    letterSpacing: 2
  }
});
