
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView, ScrollView, View, Text, TextInput,
  StyleSheet, StatusBar, Pressable, ActivityIndicator
} from 'react-native';

import { getMarketData } from './src/market';

export default function App() {
  const [coins, setCoins] = useState([]);
  const [visibleCoins, setVisibleCoins] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [error, setError] = useState('');

  async function refreshMarket() {
    setLoading(true);
    setError('');

    try {
      const data = await getMarketData();

      if (!data.length) {
        throw new Error('Market data nahi mila.');
      }

      setCoins(data);
      setVisibleCoins(data);
      setSelected(previous =>
        previous
          ? data.find(c => c.symbol === previous.symbol) || data[0]
          : data[0]
      );
      setScanned(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function searchCoins(value) {
    setSearch(value);
    const term = value.toLowerCase();

    setVisibleCoins(
      coins.filter(c =>
        String(c.symbol).toLowerCase().includes(term) ||
        String(c.name).toLowerCase().includes(term)
      )
    );
  }

  function scanMarket() {
    const sorted = [...coins].sort((a, b) => {
      const changeA = Number(a.change) || 0;
      const changeB = Number(b.change) || 0;
      return changeB - changeA;
    });

    setVisibleCoins(sorted);
    setSearch('');
    setScanned(true);
  }

  useEffect(() => {
    refreshMarket();
  }, []);

  const price = value =>
    Number(value).toLocaleString('en-IN', {
      maximumFractionDigits: 6
    });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090909" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>FREEDOM</Text>
        <Text style={styles.title}>AI TRADER</Text>
        <Text style={styles.subtitle}>SMART MARKET SCANNER</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>MARKET CONTROL</Text>

          <Text style={styles.info}>
            Available Coins: {coins.length}
          </Text>

          <Pressable style={styles.button} onPress={refreshMarket}>
            <Text style={styles.buttonText}>REFRESH MARKET</Text>
          </Pressable>

          <Pressable style={styles.button} onPress={scanMarket}>
            <Text style={styles.buttonText}>SCAN MARKET</Text>
          </Pressable>

          {loading && (
            <ActivityIndicator color="#D6AD45" size="large" />
          )}

          {!!error && <Text style={styles.error}>{error}</Text>}

          {scanned && (
            <Text style={styles.note}>
              Sorted by highest 24-hour price change.
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>SELECTED COIN</Text>

          {selected ? (
            <>
              <Text style={styles.selectedName}>
                {selected.name || selected.symbol}
              </Text>
              <Text style={styles.price}>
                Price: ₹{price(selected.price)}
              </Text>
              <Text style={[
                styles.change,
                { color: selected.change >= 0 ? '#27D17F' : '#FF5555' }
              ]}>
                24h Change: {Number(selected.change).toFixed(2)}%
              </Text>
              <Text style={styles.note}>
                Symbol: {selected.symbol}
              </Text>
            </>
          ) : (
            <Text style={styles.info}>Select a coin below.</Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>ALL COINS ({coins.length})</Text>

          <TextInput
            style={styles.input}
            placeholder="Search coin or symbol..."
            placeholderTextColor="#888"
            value={search}
            onChangeText={searchCoins}
            autoCapitalize="none"
          />

          {visibleCoins.map((coin, index) => (
            <Pressable
              key={coin.symbol || index}
              style={[
                styles.coin,
                selected?.symbol === coin.symbol && styles.selectedCoin
              ]}
              onPress={() => setSelected(coin)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.coinName}>
                  {coin.name || coin.symbol}
                </Text>
                <Text style={styles.note}>{coin.symbol}</Text>
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.price}>
                  ₹{price(coin.price)}
                </Text>
                <Text style={[
                  styles.change,
                  { color: coin.change >= 0 ? '#27D17F' : '#FF5555' }
                ]}>
                  {Number(coin.change).toFixed(2)}%
                </Text>
              </View>
            </Pressable>
          ))}

          {!loading && visibleCoins.length === 0 && (
            <Text style={styles.note}>No matching coins found.</Text>
          )}
        </View>

        <Text style={styles.footer}>TRADE WITH DISCIPLINE</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090909' },
  content: { padding: 18, paddingTop: 30 },
  brand: {
    color: '#D6AD45', fontSize: 30, fontWeight: 'bold',
    textAlign: 'center', letterSpacing: 4
  },
  title: {
    color: '#FFFFFF', fontSize: 23, fontWeight: 'bold',
    textAlign: 'center', marginTop: 5
  },
  subtitle: {
    color: '#B99A50', textAlign: 'center',
    fontSize: 11, marginTop: 8, marginBottom: 25
  },
  card: {
    backgroundColor: '#191919', borderColor: '#80652C',
    borderWidth: 1, borderRadius: 12,
    padding: 16, marginBottom: 18
  },
  heading: {
    color: '#D6AD45', fontSize: 17,
    fontWeight: 'bold', marginBottom: 12
  },
  info: { color: '#FFFFFF', fontSize: 14, marginVertical: 8 },
  button: {
    backgroundColor: '#80652C', padding: 13,
    borderRadius: 8, marginTop: 10
  },
  buttonText: {
    color: '#FFFFFF', textAlign: 'center', fontWeight: 'bold'
  },
  input: {
    backgroundColor: '#292929', color: '#FFFFFF',
    padding: 12, borderRadius: 8, marginBottom: 10
  },
  coin: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', padding: 12,
    borderBottomWidth: 1, borderBottomColor: '#333333'
  },
  selectedCoin: {
    backgroundColor: '#303020', borderRadius: 8
  },
  coinName: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  selectedName: {
    color: '#FFFFFF', fontSize: 23, fontWeight: 'bold'
  },
  price: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  change: { fontSize: 13, marginTop: 5 },
  note: { color: '#999999', fontSize: 11, marginTop: 5 },
  error: { color: '#FF5555', marginTop: 12 },
  footer: {
    color: '#A88B43', textAlign: 'center',
    marginTop: 15, marginBottom: 25, letterSpacing: 2
  }
});
