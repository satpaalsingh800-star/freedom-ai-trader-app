
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  RefreshControl
} from 'react-native';

import { getMarketData } from './src/market';
import { getAllTimeframeCandles, TIMEFRAMES } from './src/candles';
import { analyzeMultipleTimeframes } from './src/multiTimeframe';
import { analyzeCandles } from './src/indicators';

const C = {
  bg: '#080D18',
  panel: '#111A2B',
  panel2: '#18243A',
  text: '#FFFFFF',
  muted: '#91A0B8',
  green: '#19D58B',
  red: '#FF526B',
  yellow: '#F6C453',
  blue: '#52A5FF',
  border: '#26344C'
};

const money = value => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '--';
  if (n < 0.0001) return n.toFixed(9);
  if (n < 1) return n.toFixed(6);
  if (n < 1000) return n.toFixed(4);
  return n.toLocaleString('en-IN', {
    maximumFractionDigits: 2
  });
};

const pct = value =>
  `${Number(value || 0).toFixed(2)}%`;

function signalColor(signal) {
  if (signal === 'STRONG BUY') return C.green;
  if (signal === 'SELL / EXIT') return C.red;
  return C.yellow;
}

function Button({ title, active, onPress, color = C.blue }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.smallButton,
        active && { backgroundColor: color, borderColor: color }
      ]}
    >
      <Text style={[
        styles.smallButtonText,
        active && { color: '#07111E' }
      ]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

function Card({ children }) {
  return <View style={styles.card}>{children}</View>;
}

function Stat({ label, value, color = C.text }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function CandleChart({ candles, levels }) {
  const visible = (candles || []).slice(-55);

  if (visible.length < 2) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.muted}>Chart data not available</Text>
      </View>
    );
  }

  const prices = visible.flatMap(c => [
    c.high, c.low
  ]).filter(Number.isFinite);

  const levelPrices = [
    levels?.entry,
    levels?.target1,
    levels?.target2,
    levels?.stopLoss
  ].filter(v => Number.isFinite(Number(v)));

  const min = Math.min(...prices, ...levelPrices);
  const max = Math.max(...prices, ...levelPrices);
  const range = Math.max(max - min, max * 0.000001, 0.00000001);

  const y = price =>
    Math.max(0, Math.min(190,
      190 - ((price - min) / range) * 190
    ));

  return (
    <View style={styles.chartWrap}>
      <View style={styles.chartArea}>
        {visible.map((c, i) => {
          const bullish = c.close >= c.open;
          const color = bullish ? C.green : C.red;
          const top = y(Math.max(c.open, c.close));
          const bottom = y(Math.min(c.open, c.close));
          const wickTop = y(c.high);
          const wickBottom = y(c.low);
          const bodyHeight = Math.max(2, bottom - top);

          return (
            <View
              key={`${c.time}-${i}`}
              style={[
                styles.candleSlot,
                { width: `${100 / visible.length}%` }
              ]}
            >
              <View
                style={{
                  position: 'absolute',
                  top: wickTop,
                  height: Math.max(1, wickBottom - wickTop),
                  width: 1,
                  backgroundColor: color
                }}
              />
              <View
                style={{
                  position: 'absolute',
                  top,
                  height: bodyHeight,
                  width: '65%',
                  backgroundColor: color,
                  borderRadius: 1
                }}
              />
            </View>
          );
        })}

        {[
          { key: 'target2', color: C.green },
          { key: 'target1', color: '#80D9A9' },
          { key: 'entry', color: C.blue },
          { key: 'stopLoss', color: C.red }
        ].map(level => {
          const value = Number(levels?.[level.key]);
          if (!Number.isFinite(value)) return null;

          return (
            <View
              key={level.key}
              style={{
                position: 'absolute',
                top: y(value),
                left: 0,
                right: 0,
                borderTopWidth: 1,
                borderColor: level.color,
                borderStyle: 'dashed'
              }}
            />
          );
        })}
      </View>

      <View style={styles.levelLegend}>
        <Text style={{ color: C.blue }}>— ENTRY</Text>
        <Text style={{ color: C.green }}>— TARGET</Text>
        <Text style={{ color: C.red }}>— STOP LOSS</Text>
      </View>
      <Text style={styles.muted}>
        Last 55 candles • Chart levels are indicative
      </Text>
    </View>
  );
}

function getDisplaySignal(result) {
  if (!result) return 'WAIT';
  if (result.strongBuy) return 'STRONG BUY';
  if (result.signal === 'SELL') return 'SELL / EXIT';
  return 'WAIT';
}

export default function App() {
  const [coins, setCoins] = useState([]);
  const [scanResults, setScanResults] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedCoin, setSelectedCoin] = useState(null);
  const [selectedData, setSelectedData] = useState(null);
  const [selectedCandles, setSelectedCandles] = useState({});
  const [timeframe, setTimeframe] = useState('15m');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  useEffect(() => {
    refreshMarket();
  }, []);

  const filteredCoins = useMemo(() => {
    if (category === 'ALL') return coins;
    return coins.filter(c => c.category === category);
  }, [coins, category]);

  const topFive = useMemo(() => {
    return scanResults
      .filter(item => item.result?.strongBuy)
      .sort((a, b) => b.result.score - a.result.score)
      .slice(0, 5);
  }, [scanResults]);

  async function refreshMarket() {
    if (loading || scanning) return;

    setLoading(true);
    setError('');

    try {
      const data = await getMarketData();
      setCoins(data);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (e) {
      setError(e.message || 'Market data could not be loaded');
    } finally {
      setLoading(false);
    }
  }

  async function loadCoin(coin) {
    if (!coin || loading || scanning) return;

    setSelectedCoin(coin);
    setSelectedData(null);
    setSelectedCandles({});
    setError('');
    setLoading(true);

    try {
      const candleData = await getAllTimeframeCandles(coin.symbol);
      const result = analyzeMultipleTimeframes(candleData);

      setSelectedCandles(candleData);
      setSelectedData(result);
    } catch (e) {
      setError(`${coin.symbol}: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function scanMarket() {
    if (scanning || loading) return;

    if (!coins.length) {
      setError('Load market data first');
      return;
    }

    setScanning(true);
    setProgress(0);
    setError('');
    setScanResults([]);

    // First pass: use high-volume candidates to reduce API calls.
    const candidates = [...coins]
      .filter(c =>
        ['MEME', 'ALTCOIN', 'PRIORITY'].includes(c.category)
      )
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 40);

    const results = [];
    let index = 0;

    async function worker() {
      while (true) {
        const current = index++;
        if (current >= candidates.length) return;

        const coin = candidates[current];

        try {
          const candleData = await getAllTimeframeCandles(coin.symbol);
          const result = analyzeMultipleTimeframes(candleData);

          results.push({
            coin,
            result,
            time: Date.now()
          });

          setScanResults([...results].sort(
            (a, b) => (b.result.score || 0) - (a.result.score || 0)
          ).slice(0, 10));
        } catch (e) {
          // Skip symbols with missing or unsupported candle data.
        }

        setProgress(Math.min(100,
          Math.round((Math.min(index, candidates.length) /
          candidates.length) * 100)
        ));
      }
    }

    try {
      await Promise.all([worker(), worker()]);

      const sorted = results
        .filter(item => item.result?.strongBuy)
        .sort((a, b) => b.result.score - a.result.score)
        .slice(0, 5);

      setScanResults(sorted);

      if (!sorted.length) {
        setError('No strong BUY setup found. Wait for confirmation.');
      }

      setHistory(old => [
        ...sorted.map(item => ({
          symbol: item.coin.symbol,
          price: item.result.price,
          score: item.result.score,
          time: new Date().toLocaleString()
        })),
        ...old
      ].slice(0, 50));
    } catch (e) {
      setError(e.message || 'Scanner failed');
    } finally {
      setScanning(false);
    }
  }

  const currentCandles = selectedCandles[timeframe] || [];
  const selectedTimeframeResult = currentCandles.length
    ? analyzeCandles(currentCandles)
    : null;

  const selectedSignal = getDisplaySignal(selectedData);

  const levels = selectedData ? {
    entry: selectedData.entry,
    target1: selectedData.target1,
    target2: selectedData.target2,
    stopLoss: selectedData.stopLoss
  } : {};

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor={C.bg} barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading && !scanning}
            onRefresh={refreshMarket}
            tintColor={C.green}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>FREEDOM AI TRADER</Text>
            <Text style={styles.subtitle}>MEME COINS • ALTCOINS • SPOT</Text>
          </View>
          <View style={styles.liveDot} />
        </View>

        <Card>
          <Text style={styles.sectionTitle}>MARKET SCANNER</Text>
          <Text style={styles.muted}>
            {coins.length} available Spot pairs
          </Text>

          <View style={styles.row}>
            <Button
              title="ALL"
              active={category === 'ALL'}
              onPress={() => setCategory('ALL')}
            />
            <Button
              title="MEME"
              active={category === 'MEME'}
              onPress={() => setCategory('MEME')}
              color={C.green}
            />
            <Button
              title="ALTCOINS"
              active={category === 'ALTCOIN'}
              onPress={() => setCategory('ALTCOIN')}
              color={C.green}
            />
            <Button
              title="PRIORITY"
              active={category === 'PRIORITY'}
              onPress={() => setCategory('PRIORITY')}
              color={C.yellow}
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, scanning && { opacity: 0.6 }]}
            onPress={scanMarket}
            disabled={scanning || loading}
          >
            {scanning
              ? <ActivityIndicator color="#06121C" />
              : <Text style={styles.primaryText}>SCAN TOP BUY COINS</Text>
            }
          </TouchableOpacity>

          {scanning && (
            <Text style={styles.progressText}>
              Scanning {progress}% • Checking multiple timeframes
            </Text>
          )}

          <TouchableOpacity onPress={refreshMarket} style={styles.refreshButton}>
            <Text style={styles.blueText}>
              Refresh market • Last update: {lastUpdated || '--'}
            </Text>
          </TouchableOpacity>
        </Card>

        {error ? (
          <Card>
            <Text style={{ color: C.yellow }}>{error}</Text>
          </Card>
        ) : null}

        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>TOP 5 STRONG BUY</Text>
            <Text style={styles.greenText}>SPOT ONLY</Text>
          </View>

          {topFive.length === 0 ? (
            <Text style={styles.muted}>
              No confirmed strong BUY coins yet. Run scanner to check.
            </Text>
          ) : topFive.map((item, i) => (
            <TouchableOpacity
              key={item.coin.symbol}
              style={styles.coinRow}
              onPress={() => loadCoin(item.coin)}
            >
              <View style={styles.rank}>
                <Text style={styles.rankText}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.coinName}>{item.coin.name}</Text>
                <Text style={styles.muted}>
                  {item.coin.category} • {item.result.score}/100
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.coinPrice}>
                  {money(item.result.price)}
                </Text>
                <Text style={styles.greenText}>STRONG BUY</Text>
              </View>
            </TouchableOpacity>
          ))}
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>SELECT COIN</Text>
          <Text style={styles.muted}>
            Choose a coin to load its chart and analysis.
          </Text>

          {filteredCoins.slice(0, 80).map(coin => (
            <TouchableOpacity
              key={coin.symbol}
              style={[
                styles.coinRow,
                selectedCoin?.symbol === coin.symbol &&
                { backgroundColor: C.panel2 }
              ]}
              onPress={() => loadCoin(coin)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.coinName}>{coin.name}</Text>
                <Text style={styles.muted}>
                  {coin.category} • 24h volume
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.coinPrice}>{money(coin.price)}</Text>
                <Text style={{
                  color: coin.change >= 0 ? C.green : C.red
                }}>
                  {pct(coin.change)}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </Card>

        {selectedCoin && (
          <>
            <Card>
              <Text style={styles.sectionTitle}>
                {selectedCoin.name} • PRICE CHART
              </Text>
              <Text style={styles.coinPriceLarge}>
                {money(selectedCoin.price)} USDT
              </Text>

              <View style={styles.row}>
                {TIMEFRAMES.map(tf => (
                  <Button
                    key={tf}
                    title={tf}
                    active={timeframe === tf}
                    onPress={() => setTimeframe(tf)}
                  />
                ))}
              </View>

              {loading && !selectedData ? (
                <ActivityIndicator color={C.green} />
              ) : (
                <CandleChart
                  candles={currentCandles}
                  levels={levels}
                />
              )}
            </Card>

            <Card>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>TRADING SIGNAL</Text>
                <Text style={{
                  color: signalColor(selectedSignal),
                  fontWeight: '900'
                }}>
                  {selectedSignal}
                </Text>
              </View>

              {selectedData ? (
                <>
                  <Text style={styles.muted}>
                    {selectedData.message}
                  </Text>

                  <View style={styles.statsGrid}>
                    <Stat label="CURRENT PRICE" value={money(selectedData.price)} />
                    <Stat label="SIGNAL SCORE" value={`${selectedData.score}/100`} />
                    <Stat label="BUY ENTRY" value={money(selectedData.entry)} color={C.blue} />
                    <Stat label="TARGET 1" value={money(selectedData.target1)} color={C.green} />
                    <Stat label="TARGET 2" value={money(selectedData.target2)} color={C.green} />
                    <Stat label="STOP LOSS" value={money(selectedData.stopLoss)} color={C.red} />
                  </View>

                  <Text style={styles.muted}>
                    {selectedData.riskWarning}
                  </Text>

                  <Text style={styles.sectionTitle}>TIMEFRAME CONFIRMATION</Text>
                  {TIMEFRAMES.map(tf => (
                    <View key={tf} style={styles.rowBetween}>
                      <Text style={styles.muted}>{tf}</Text>
                      <Text style={{
                        color: selectedData.trends?.[tf] === 'BULLISH'
                          ? C.green
                          : selectedData.trends?.[tf] === 'BEARISH'
                            ? C.red
                            : C.yellow
                      }}>
                        {selectedData.trends?.[tf] || 'WAIT'}
                      </Text>
                    </View>
                  ))}
                </>
              ) : (
                <Text style={styles.muted}>
                  Select coin and wait for analysis.
                </Text>
              )}
            </Card>
          </>
        )}

        <Card>
          <Text style={styles.sectionTitle}>SIGNAL HISTORY</Text>
          {history.length === 0 ? (
            <Text style={styles.muted}>No strong BUY history yet.</Text>
          ) : history.map((item, i) => (
            <View key={`${item.symbol}-${i}`} style={styles.historyRow}>
              <View>
                <Text style={styles.coinName}>{item.symbol}</Text>
                <Text style={styles.muted}>{item.time}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.greenText}>BUY • {item.score}/100</Text>
                <Text style={styles.muted}>{money(item.price)}</Text>
              </View>
            </View>
          ))}
        </Card>

        <Text style={styles.footer}>
          Analysis estimates only. No guaranteed profits or automatic orders.
          Verify liquidity, spread and risk before trading.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16
  },
  logo: { color: C.text, fontSize: 21, fontWeight: '900' },
  subtitle: { color: C.muted, fontSize: 10, marginTop: 4 },
  liveDot: {
    width: 10, height: 10, borderRadius: 8,
    backgroundColor: C.green
  },
  card: {
    backgroundColor: C.panel,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12
  },
  sectionTitle: {
    color: C.text,
    fontWeight: '900',
    fontSize: 15,
    marginBottom: 10
  },
  muted: { color: C.muted, fontSize: 11, marginVertical: 3 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginVertical: 10
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 5
  },
  smallButton: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  smallButtonText: {
    color: C.text,
    fontSize: 10,
    fontWeight: '800'
  },
  primaryButton: {
    backgroundColor: C.green,
    borderRadius: 9,
    padding: 14,
    alignItems: 'center',
    marginTop: 8
  },
  primaryText: { color: '#06121C', fontWeight: '900' },
  refreshButton: { padding: 9, alignItems: 'center' },
  blueText: { color: C.blue, fontSize: 11 },
  greenText: { color: C.green, fontWeight: '800', fontSize: 11 },
  progressText: { color: C.yellow, textAlign: 'center', marginTop: 8 },
  coinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10
  },
  coinName: { color: C.text, fontWeight: '800', fontSize: 13 },
  coinPrice: { color: C.text, fontWeight: '700', fontSize: 12 },
  coinPriceLarge: {
    color: C.green, fontWeight: '900',
    fontSize: 23, marginBottom: 8
  },
  rank: {
    backgroundColor: C.panel2,
    borderRadius: 8,
    width: 27, height: 27,
    alignItems: 'center', justifyContent: 'center'
  },
  rankText: { color: C.green, fontWeight: '900' },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: 12
  },
  stat: { width: '50%', paddingVertical: 9 },
  statValue: { fontSize: 14, fontWeight: '900', marginTop: 3 },
  chartWrap: { marginTop: 10 },
  chartArea: {
    height: 195,
    backgroundColor: '#0B1423',
    borderRadius: 8,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'stretch'
  },
  candleSlot: { height: 190, position: 'relative' },
  levelLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10
  },
  emptyChart: {
    height: 180, justifyContent: 'center',
    alignItems: 'center'
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: C.border
  },
  footer: {
    color: C.muted, fontSize: 10,
    textAlign: 'center', marginTop: 10
  }
});
