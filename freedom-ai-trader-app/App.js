
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView, ScrollView, View, Text, TextInput,
  StyleSheet, StatusBar, Pressable, ActivityIndicator
} from 'react-native';

import { getMarketData } from './src/market';
import { getAllTimeframeCandles } from './src/candles';
import { analyzeMultipleTimeframes } from './src/multiTimeframe';

export default function App() {
  const [coins, setCoins] = useState([]);
  const [visibleCoins, setVisibleCoins] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [market, setMarket] = useState('SPOT');
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState('');

  async function refreshMarket() {
    setLoading(true);
    setError('');

    try {
      const data = await getMarketData();

      if (!data.length) throw new Error('Market data nahi mila.');

      setCoins(data);
      setVisibleCoins(data);

      setSelected(previous =>
        previous ? data.find(c => c.symbol === previous.symbol) || data[0] : data[0]
      );

      setAnalysis(null);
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
        c.symbol.toLowerCase().includes(term) ||
        c.name.toLowerCase().includes(term)
      )
    );
  }

  function scanMarket() {
    const sorted = [...coins].sort(
      (a, b) => (b.change || 0) - (a.change || 0)
    );

    setVisibleCoins(sorted);
    setSearch('');
  }

  async function runAnalysis() {
    if (!selected) {
      setError('Pehle coin select karo.');
      return;
    }

    setAnalysisLoading(true);
    setError('');
    setAnalysis(null);

    try {
      const candles = await getAllTimeframeCandles(selected.symbol, market);
      const result = analyzeMultipleTimeframes(candles, market);
      setAnalysis(result);
    } catch (e) {
      setError(e.message || 'Analysis failed');
    } finally {
      setAnalysisLoading(false);
    }
  }

  useEffect(() => {
    refreshMarket();
  }, []);

  const price = value =>
    Number(value || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 8
    });

  const signalColor = signal =>
    signal?.includes('BUY') ? '#27D17F' :
    signal?.includes('SELL') ? '#FF5555' : '#D6AD45';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090909" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>FREEDOM</Text>
        <Text style={styles.title}>AI TRADER</Text>
        <Text style={styles.subtitle}>MULTI-TIMEFRAME MARKET INTELLIGENCE</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>MARKET CONTROL</Text>
          <Text style={styles.info}>Available USDT pairs: {coins.length}</Text>

          <Pressable style={styles.button} onPress={refreshMarket}>
            <Text style={styles.buttonText}>REFRESH MARKET</Text>
          </Pressable>

          <Pressable style={styles.button} onPress={scanMarket}>
            <Text style={styles.buttonText}>SCAN MARKET</Text>
          </Pressable>

          {loading && <ActivityIndicator color="#D6AD45" />}

          {!!error && <Text style={styles.error}>{error}</Text>}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>TRADING MODE</Text>

          <View style={styles.row}>
            {['SPOT', 'FUTURES'].map(item => (
              <Pressable
                key={item}
                onPress={() => {
                  setMarket(item);
                  setAnalysis(null);
                }}
                style={[styles.modeButton, market === item && styles.activeMode]}
              >
                <Text style={styles.buttonText}>{item}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.note}>
            Futures analysis uses Binance USD-M perpetual market candles.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>SELECTED COIN</Text>

          {selected ? (
            <>
              <Text style={styles.selectedName}>{selected.name}</Text>
              <Text style={styles.price}>${price(selected.price)} USDT</Text>
              <Text style={[
                styles.change,
                { color: selected.change >= 0 ? '#27D17F' : '#FF5555' }
              ]}>
                24h Change: {Number(selected.change).toFixed(2)}%
              </Text>
              <Text style={styles.note}>{selected.symbol}</Text>

              <Pressable
                style={styles.button}
                onPress={runAnalysis}
                disabled={analysisLoading}
              >
                <Text style={styles.buttonText}>ANALYZE SELECTED COIN</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.info}>Select a coin below.</Text>
          )}

          {analysisLoading && (
            <ActivityIndicator color="#D6AD45" size="large" />
          )}
        </View>

        {analysis && (
          <View style={styles.card}>
            <Text style={styles.heading}>AI SIGNAL RESULT</Text>

            <Text style={[styles.signal, { color: signalColor(analysis.signal) }]}>
              {analysis.signal}
            </Text>

            <Text style={styles.info}>{analysis.message}</Text>
            <Text style={styles.note}>
              Market: {analysis.market} | Horizon: {analysis.predictionHorizon}
            </Text>

            <Text style={styles.info}>Score: {analysis.score ?? 'N/A'}</Text>

            <Text style={styles.info}>Entry: {price(analysis.entry)}</Text>
            <Text style={styles.info}>Stop Loss: {price(analysis.stopLoss)}</Text>
            <Text style={styles.info}>Target 1: {price(analysis.target1)}</Text>
            <Text style={styles.info}>Target 2: {price(analysis.target2)}</Text>

            <Text style={styles.heading}>TIMEFRAME TRENDS</Text>

            {Object.entries(analysis.trends || {}).map(([tf, trend]) => (
              <Text key={tf} style={styles.info}>
                {tf}: {trend}
              </Text>
            ))}

            <Text style={styles.heading}>ANALYSIS REASONS</Text>

            {(analysis.reasons || []).map((reason, index) => (
              <Text key={index} style={styles.note}>• {reason}</Text>
            ))}

            <Text style={styles.warning}>{analysis.riskWarning}</Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.heading}>ALL COINS ({coins.length})</Text>

          <TextInput
            style={styles.input}
            placeholder="Search coin or symbol..."
            placeholderTextColor="#888"
            value={search}
            onChangeText={searchCoins}
            autoCapitalize="characters"
          />

          {visibleCoins.map(coin => (
            <Pressable
              key={coin.symbol}
              style={[
                styles.coin,
                selected?.symbol === coin.symbol && styles.selectedCoin
              ]}
              onPress={() => {
                setSelected(coin);
                setAnalysis(null);
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.coinName}>{coin.name}</Text>
                <Text style={styles.note}>{coin.symbol}</Text>
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.price}>${price(coin.price)}</Text>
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
    fontWeight: 'bold', marginBottom: 12, marginTop: 5
  },
  info: { color: '#FFFFFF', fontSize: 14, marginVertical: 6 },
  button: {
    backgroundColor: '#80652C', padding: 13,
    borderRadius: 8, marginTop: 10
  },
  modeButton: {
    backgroundColor: '#333333', padding: 12,
    borderRadius: 8, flex: 1, alignItems: 'center'
  },
  activeMode: { backgroundColor: '#80652C' },
  row: { flexDirection: 'row', gap: 10 },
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
  selectedCoin: { backgroundColor: '#303020', borderRadius: 8 },
  coinName: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  selectedName: { color: '#FFFFFF', fontSize: 23, fontWeight: 'bold' },
  price: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
  change: { fontSize: 13, marginTop: 5 },
  signal: { fontSize: 22, fontWeight: 'bold', marginVertical: 8 },
  note: { color: '#999999', fontSize: 11, marginTop: 5 },
  error: { color: '#FF5555', marginTop: 12 },
  warning: { color: '#E5B95C', marginTop: 15, fontSize: 12 },
  footer: {
    color: '#A88B43', textAlign: 'center',
    marginTop: 15, marginBottom: 25, letterSpacing: 2
  }
});
