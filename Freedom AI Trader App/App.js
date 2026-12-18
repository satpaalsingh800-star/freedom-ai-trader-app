
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

import { getMarketData } from './src/market';
import { getAllTimeframeCandles } from './src/candles';
import { analyzeMultipleTimeframes } from './src/multiTimeframe';

const COLORS = {
  bg: '#080808',
  panel: '#151515',
  panel2: '#202020',
  gold: '#D6AD55',
  text: '#FFFFFF',
  muted: '#A5A5A5',
  green: '#28C76F',
  red: '#EA5455',
  yellow: '#F5C542',
  border: '#333333'
};

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h'];

function money(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '--';
  }

  return Number(value).toLocaleString('en-IN', {
    maximumFractionDigits: 8
  });
}

function classifySignal(result) {
  if (!result) return 'WAIT';

  const trends = result.trends || {};
  const one = result.results?.['1m'];
  const five = result.results?.['5m'];

  const higherBearish =
    trends['1h'] === 'BEARISH' &&
    trends['4h'] === 'BEARISH';

  const shortBearish =
    trends['1m'] === 'BEARISH' &&
    trends['5m'] === 'BEARISH';

  // SELL signal must take priority over BUY.
  if (
    higherBearish ||
    shortBearish ||
    result.signal === 'SELL' ||
    result.signal === 'SELL / EXIT WATCH'
  ) {
    return 'SELL / EXIT';
  }

  const shortAndMediumBullish =
    trends['1m'] === 'BULLISH' &&
    trends['5m'] === 'BULLISH' &&
    trends['15m'] === 'BULLISH';

  const higherTimeframesBullish =
    trends['1h'] === 'BULLISH' &&
    trends['4h'] === 'BULLISH';

  const score = Number(result.score || 0);

  // Strong BUY requires all five timeframes to agree.
  if (shortAndMediumBullish && higherTimeframesBullish && score >= 75) {
    return 'STRONG BUY';
  }

  // BUY WATCH requires short and medium trend confirmation.
  if (
    shortAndMediumBullish &&
    trends['1h'] !== 'BEARISH' &&
    trends['4h'] !== 'BEARISH'
  ) {
    return 'BUY WATCH';
  }

  // Early watch only, not a confirmed entry.
  if (
    result.signal === 'BUY' ||
    (one?.signal === 'BUY' && five?.signal === 'BUY')
  ) {
    return 'BUY WATCH';
  }

  return 'WAIT';
}

function signalColor(signal) {
  if (signal === 'STRONG BUY' || signal === 'BUY WATCH') {
    return COLORS.green;
  }

  if (signal === 'SELL / EXIT') {
    return COLORS.red;
  }

  return COLORS.yellow;
}

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function InfoRow({ label, value, color }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.infoValue, color ? { color } : null]}>
        {String(value ?? '--')}
      </Text>
    </View>
  );
}

function CoinRow({ coin, onPress, active, signal }) {
  return (
    <TouchableOpacity
      style={[styles.coinRow, active ? styles.selectedCoin : null]}
      onPress={onPress}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.coinName}>{coin.symbol}</Text>
        <Text style={styles.smallText}>
          Volume: {money(coin.volume)}
        </Text>
      </View>

      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.coinPrice}>{money(coin.price)}</Text>
        <Text
          style={{
            color: signal
              ? signalColor(signal)
              : coin.change >= 0
                ? COLORS.green
                : COLORS.red,
            fontWeight: 'bold'
          }}
        >
          {signal || `${coin.change >= 0 ? '+' : ''}${money(coin.change)}%`}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function App() {
  const [coins, setCoins] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [scanning, setScanning] = useState(false);

  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState(null);

  const [scanResults, setScanResults] = useState([]);
  const [history, setHistory] = useState([]);

  const [scanProgress, setScanProgress] = useState({
    done: 0,
    total: 0,
    failed: 0
  });

  const [activeTab, setActiveTab] = useState('SCANNER');

  const visibleCoins = useMemo(() => {
    const query = search.trim().toUpperCase();

    if (!query) return coins;

    return coins.filter(
      coin =>
        coin.symbol?.toUpperCase().includes(query) ||
        coin.name?.toUpperCase().includes(query)
    );
  }, [coins, search]);

  const buySignals = useMemo(
    () =>
      scanResults.filter(
        item =>
          item.signal === 'STRONG BUY' ||
          item.signal === 'BUY WATCH'
      ),
    [scanResults]
  );

  const sellSignals = useMemo(
    () => scanResults.filter(item => item.signal === 'SELL / EXIT'),
    [scanResults]
  );

  async function refreshMarket() {
    if (loading || scanning) return;

    setLoading(true);
    setError('');

    try {
      const data = await getMarketData();

      if (!Array.isArray(data) || data.length === 0) {
        throw new Error('Market se coin list nahi mili.');
      }

      setCoins(data);

      setSelected(current => {
        if (current && data.some(item => item.symbol === current.symbol)) {
          return data.find(item => item.symbol === current.symbol);
        }

        return data[0] || null;
      });

      setAnalysis(null);
      setScanResults([]);
      setScanProgress({
        done: 0,
        total: 0,
        failed: 0
      });
    } catch (e) {
      setError(e.message || 'Market data load nahi hua.');
    } finally {
      setLoading(false);
    }
  }

  async function runSelectedAnalysis(coin = selected) {
    if (!coin) {
      setError('Pehle coin select karo.');
      return;
    }

    if (analysisLoading || scanning) return;

    setAnalysisLoading(true);
    setError('');

    try {
      const candleData = await getAllTimeframeCandles(coin.symbol);

      const result = analyzeMultipleTimeframes(candleData);
      const signal = classifySignal(result);

      const completeResult = {
        ...result,
        signalLabel: signal,
        symbol: coin.symbol,
        currentPrice: coin.price
      };

      setAnalysis(completeResult);

      setHistory(previous => [
        {
          id: `${Date.now()}-${coin.symbol}`,
          symbol: coin.symbol,
          signal,
          price: coin.price,
          score: result.score,
          time: new Date().toLocaleString()
        },
        ...previous
      ].slice(0, 100));
    } catch (e) {
      setError(`${coin.symbol}: ${e.message || 'Analysis failed'}`);
      setAnalysis(null);
    } finally {
      setAnalysisLoading(false);
    }
  }

  async function scanMarket() {
    if (!coins.length || scanning || loading || analysisLoading) return;

    setScanning(true);
    setError('');
    setScanResults([]);

    const total = coins.length;
    let cursor = 0;
    let done = 0;
    let failed = 0;

    setScanProgress({
      done: 0,
      total,
      failed: 0
    });

    async function worker() {
      while (true) {
        const index = cursor;
        cursor += 1;

        if (index >= total) return;

        const coin = coins[index];

        try {
          const candleData = await getAllTimeframeCandles(coin.symbol);
          const result = analyzeMultipleTimeframes(candleData);
          const signal = classifySignal(result);

          const item = {
            symbol: coin.symbol,
            price: coin.price,
            change: coin.change,
            volume: coin.volume,
            signal,
            score: Number(result.score || 0),
            entry: result.entry,
            stopLoss: result.stopLoss,
            target1: result.target1,
            target2: result.target2,
            trends: result.trends,
            reasons: result.reasons || [],
            result
          };

          setScanResults(previous => {
            const updated = [
              ...previous.filter(row => row.symbol !== item.symbol),
              item
            ];

            const priority = {
              'STRONG BUY': 4,
              'BUY WATCH': 3,
              'SELL / EXIT': 2,
              WAIT: 1
            };

            return updated.sort((a, b) => {
              return (
                (priority[b.signal] || 0) -
                  (priority[a.signal] || 0) ||
                b.score - a.score
              );
            });
          });

          if (signal !== 'WAIT') {
            setHistory(previous => [
              {
                id: `${Date.now()}-${coin.symbol}`,
                symbol: coin.symbol,
                signal,
                price: coin.price,
                score: result.score,
                time: new Date().toLocaleString()
              },
              ...previous
            ].slice(0, 100));
          }
        } catch (e) {
          failed += 1;
        } finally {
          done += 1;

          setScanProgress({
            done,
            total,
            failed
          });
        }
      }
    }

    try {
      // Two workers reduce simultaneous API requests.
      await Promise.all([
        worker(),
        worker()
      ]);

      if (done === 0 || failed === total) {
        setError(
          'Candle data nahi mil paya. Network ya API baad mein retry karo.'
        );
      } else if (failed > 0) {
        setError(
          `${failed} coins ka candle data nahi mila. Baaki coins analyze hue.`
        );
      }
    } finally {
      setScanning(false);
    }
  }

  useEffect(() => {
    refreshMarket();
  }, []);

  const currentSignal = analysis?.signalLabel || 'WAIT';
  const currentColor = signalColor(currentSignal);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.brand}>FREEDOM AI TRADER</Text>
          <Text style={styles.subtitle}>SPOT MARKET • AI ANALYSIS</Text>
        </View>

        <View style={styles.marketStatus}>
          <View>
            <Text style={styles.muted}>Available USDT Spot Pairs</Text>
            <Text style={styles.bigNumber}>{coins.length}</Text>
          </View>

          <TouchableOpacity
            style={styles.outlineButton}
            onPress={refreshMarket}
            disabled={loading || scanning}
          >
            <Text style={styles.buttonText}>
              {loading ? 'LOADING...' : 'REFRESH MARKET'}
            </Text>
          </TouchableOpacity>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.tabRow}>
          {['SCANNER', 'BUY', 'SELL', 'HISTORY'].map(tab => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tab,
                activeTab === tab ? styles.activeTab : null
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === tab ? { color: COLORS.gold } : null
                ]}
              >
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {activeTab === 'SCANNER' ? (
          <>
            <Section title="MARKET SCANNER">
              <Text style={styles.smallText}>
                Loaded Spot pairs ko five timeframes par analyze kiya jayega.
              </Text>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={scanMarket}
                disabled={scanning || loading || coins.length === 0}
              >
                <Text style={styles.primaryButtonText}>
                  {scanning ? 'SCANNING MARKET...' : 'START FULL MARKET SCAN'}
                </Text>
              </TouchableOpacity>

              {scanning ? (
                <View style={styles.progressBox}>
                  <ActivityIndicator color={COLORS.gold} />
                  <Text style={styles.progressText}>
                    Scanned {scanProgress.done} / {scanProgress.total}
                  </Text>
                  <Text style={styles.smallText}>
                    Failed: {scanProgress.failed}
                  </Text>
                </View>
              ) : null}

              <InfoRow
                label="BUY signals"
                value={buySignals.length}
                color={COLORS.green}
              />

              <InfoRow
                label="SELL signals"
                value={sellSignals.length}
                color={COLORS.red}
              />

              <InfoRow
                label="Coins checked"
                value={scanProgress.done}
              />
            </Section>

            <Section title="SELECTED COIN ANALYSIS">
              {selected ? (
                <>
                  <Text style={styles.selectedSymbol}>
                    {selected.symbol}
                  </Text>

                  <Text style={styles.bigPrice}>
                    {money(selected.price)}
                  </Text>

                  <TouchableOpacity
                    style={styles.primaryButton}
                    onPress={() => runSelectedAnalysis(selected)}
                    disabled={analysisLoading || scanning || loading}
                  >
                    <Text style={styles.primaryButtonText}>
                      {analysisLoading
                        ? 'ANALYZING...'
                        : 'ANALYZE SELECTED COIN'}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={styles.muted}>
                  Market list load ho rahi hai.
                </Text>
              )}
            </Section>

            {analysis ? (
              <Section title="AI SIGNAL RESULT">
                <Text style={[styles.signalTitle, { color: currentColor }]}>
                  {currentSignal}
                </Text>

                <Text style={styles.bodyText}>
                  {analysis.message || 'Multi-timeframe analysis complete.'}
                </Text>

                <InfoRow label="Coin" value={analysis.symbol} />
                <InfoRow label="Market" value="SPOT" />
                <InfoRow
                  label="Prediction horizon"
                  value="15–30 minutes"
                />
                <InfoRow
                  label="Signal score"
                  value={analysis.score ?? '--'}
                />
                <InfoRow
                  label="Current price"
                  value={money(analysis.currentPrice)}
                />
                <InfoRow label="Entry" value={money(analysis.entry)} />
                <InfoRow
                  label="Stop Loss"
                  value={money(analysis.stopLoss)}
                  color={COLORS.red}
                />
                <InfoRow
                  label="Target 1"
                  value={money(analysis.target1)}
                  color={COLORS.green}
                />
                <InfoRow
                  label="Target 2"
                  value={money(analysis.target2)}
                  color={COLORS.green}
                />

                {analysis.reasons?.length ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={styles.sectionTitle}>SIGNAL REASONS</Text>
                    {analysis.reasons.map((reason, index) => (
                      <Text key={index} style={styles.smallText}>
                        • {String(reason)}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.warningText}>
                  {analysis.riskWarning ||
                    'Signals are estimates, not guaranteed predictions.'}
                </Text>
              </Section>
            ) : null}

            <Section title="MULTI-TIMEFRAME ANALYSIS">
              {analysis?.trends ? (
                TIMEFRAMES.map(timeframe => (
                  <InfoRow
                    key={timeframe}
                    label={`${timeframe} trend`}
                    value={analysis.trends[timeframe] || '--'}
                    color={
                      analysis.trends[timeframe] === 'BULLISH'
                        ? COLORS.green
                        : analysis.trends[timeframe] === 'BEARISH'
                          ? COLORS.red
                          : COLORS.yellow
                    }
                  />
                ))
              ) : (
                <Text style={styles.muted}>
                  Selected coin ko analyze karne ke baad timeframe trends
                  yahan dikhenge.
                </Text>
              )}
            </Section>

            <Section title="ENTRY & EXIT PLAN">
              {analysis ? (
                <>
                  <InfoRow
                    label="Entry price"
                    value={money(analysis.entry)}
                  />
                  <InfoRow
                    label="Stop loss"
                    value={money(analysis.stopLoss)}
                    color={COLORS.red}
                  />
                  <InfoRow
                    label="Target 1"
                    value={money(analysis.target1)}
                    color={COLORS.green}
                  />
                  <InfoRow
                    label="Target 2"
                    value={money(analysis.target2)}
                    color={COLORS.green}
                  />

                  <Text style={styles.smallText}>
                    Entry aur targets indicator output par based hain.
                    Order automatically place nahi hota.
                  </Text>
                </>
              ) : (
                <Text style={styles.muted}>
                  Analysis ke baad entry aur exit plan dikhega.
                </Text>
              )}
            </Section>
          </>
        ) : null}

        {activeTab === 'BUY' ? (
          <Section title="BUY SIGNALS">
            {buySignals.length ? (
              buySignals.map(item => (
                <CoinRow
                  key={item.symbol}
                  coin={item}
                  signal={item.signal}
                  active={selected?.symbol === item.symbol}
                  onPress={() => {
                    const coin = coins.find(
                      row => row.symbol === item.symbol
                    );

                    if (coin) {
                      setSelected(coin);
                      setActiveTab('SCANNER');
                      runSelectedAnalysis(coin);
                    }
                  }}
                />
              ))
            ) : (
              <Text style={styles.muted}>
                Abhi koi BUY watch signal nahi mila. Pehle market scan chalao.
              </Text>
            )}
          </Section>
        ) : null}

        {activeTab === 'SELL' ? (
          <Section title="SELL / EXIT SIGNALS">
            {sellSignals.length ? (
              sellSignals.map(item => (
                <CoinRow
                  key={item.symbol}
                  coin={item}
                  signal={item.signal}
                  active={selected?.symbol === item.symbol}
                  onPress={() => {
                    const coin = coins.find(
                      row => row.symbol === item.symbol
                    );

                    if (coin) {
                      setSelected(coin);
                      setActiveTab('SCANNER');
                      runSelectedAnalysis(coin);
                    }
                  }}
                />
              ))
            ) : (
              <Text style={styles.muted}>
                Abhi koi SELL / EXIT signal nahi mila.
              </Text>
            )}
          </Section>
        ) : null}

        {activeTab === 'HISTORY' ? (
          <Section title="SIGNAL HISTORY">
            {history.length ? (
              history.map(item => (
                <View key={item.id} style={styles.historyRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.coinName}>{item.symbol}</Text>
                    <Text style={styles.smallText}>{item.time}</Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={{
                        color: signalColor(item.signal),
                        fontWeight: 'bold'
                      }}
                    >
                      {item.signal}
                    </Text>
                    <Text style={styles.smallText}>
                      Price: {money(item.price)}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.muted}>
                Abhi signal history empty hai. Scan ya analysis chalao.
              </Text>
            )}
          </Section>
        ) : null}

        <Section title="ALL SPOT COINS">
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search coin (e.g. BTCUSDT)"
            placeholderTextColor={COLORS.muted}
            autoCapitalize="characters"
          />

          {loading ? (
            <ActivityIndicator color={COLORS.gold} size="large" />
          ) : (
            visibleCoins.slice(0, 100).map(coin => {
              const scanned = scanResults.find(
                item => item.symbol === coin.symbol
              );

              return (
                <CoinRow
                  key={coin.symbol}
                  coin={coin}
                  signal={scanned?.signal}
                  active={selected?.symbol === coin.symbol}
                  onPress={() => {
                    setSelected(coin);
                    setAnalysis(null);
                  }}
                />
              );
            })
          )}

          <Text style={styles.smallText}>
            Showing {Math.min(visibleCoins.length, 100)} of{' '}
            {visibleCoins.length} matching pairs. Scanner processes the
            loaded pair list.
          </Text>
        </Section>

        <Text style={styles.footer}>
          FREEDOM AI TRADER • SPOT MARKET ANALYSIS
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg
  },
  content: {
    padding: 14,
    paddingBottom: 35
  },
  header: {
    paddingVertical: 18,
    alignItems: 'center'
  },
  brand: {
    color: COLORS.gold,
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 1
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
    letterSpacing: 2
  },
  marketStatus: {
    backgroundColor: COLORS.panel,
    borderRadius: 12,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14
  },
  bigNumber: {
    color: COLORS.gold,
    fontSize: 27,
    fontWeight: 'bold',
    marginTop: 4
  },
  section: {
    backgroundColor: COLORS.panel,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  sectionTitle: {
    color: COLORS.gold,
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 12
  },
  muted: {
    color: COLORS.muted,
    fontSize: 12
  },
  smallText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5
  },
  bodyText: {
    color: COLORS.text,
    fontSize: 13,
    marginBottom: 10
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12
  },
  buttonText: {
    color: COLORS.gold,
    fontWeight: 'bold',
    fontSize: 11
  },
  primaryButton: {
    backgroundColor: COLORS.gold,
    borderRadius: 9,
    padding: 14,
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 10
  },
  primaryButtonText: {
    color: '#111111',
    fontWeight: '900',
    fontSize: 12
  },
  progressBox: {
    backgroundColor: COLORS.panel2,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginVertical: 8
  },
  progressText: {
    color: COLORS.text,
    marginTop: 8,
    fontWeight: 'bold'
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  infoValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: 'bold',
    maxWidth: '58%',
    textAlign: 'right'
  },
  selectedSymbol: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: 'bold'
  },
  bigPrice: {
    color: COLORS.gold,
    fontSize: 25,
    fontWeight: 'bold',
    marginTop: 5
  },
  signalTitle: {
    fontSize: 21,
    fontWeight: '900',
    marginBottom: 8
  },
  warningText: {
    color: COLORS.yellow,
    fontSize: 11,
    marginTop: 12,
    lineHeight: 17
  },
  errorText: {
    color: COLORS.red,
    marginBottom: 12,
    fontSize: 12
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.panel,
    borderRadius: 9,
    padding: 4,
    marginBottom: 14
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: 7
  },
  activeTab: {
    backgroundColor: COLORS.panel2,
    borderWidth: 1,
    borderColor: COLORS.gold
  },
  tabText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: 'bold'
  },
  coinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  selectedCoin: {
    backgroundColor: '#292315',
    paddingHorizontal: 8,
    borderRadius: 7
  },
  coinName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: 'bold'
  },
  coinPrice: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: 'bold'
  },
  searchInput: {
    backgroundColor: COLORS.panel2,
    borderRadius: 8,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
    fontSize: 13
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  footer: {
    color: COLORS.muted,
    textAlign: 'center',
    fontSize: 10,
    marginVertical: 12
  }
});
