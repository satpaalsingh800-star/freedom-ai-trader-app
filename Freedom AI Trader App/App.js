
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import NewListings from './src/NewListings';
import Wallet from './src/wallet/Wallet';
import {
  getMarketData,
  getScannerCandidates,
} from './src/market';

import {
  getAllTimeframeCandles,
  TIMEFRAMES,
} from './src/candles';

import {
  analyzeMultipleTimeframes,
} from './src/multiTimeframe';

const COLORS = {
  background: '#080B12',
  card: '#111827',
  card2: '#172033',
  border: '#263248',
  text: '#FFFFFF',
  muted: '#94A3B8',
  green: '#00D68F',
  red: '#FF5263',
  yellow: '#FFC857',
  blue: '#42A5F5',
};

const MAX_SCAN_COINS = 10;

const formatPrice = value => {
  if (!Number.isFinite(Number(value))) return '--';

  const price = Number(value);

  if (price < 0.0001) return price.toFixed(8);
  if (price < 1) return price.toFixed(6);
  if (price < 100) return price.toFixed(4);

  return price.toFixed(2);
};

const formatNumber = value => {
  if (!Number.isFinite(Number(value))) return '--';

  return Number(value).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  });
};

function getDisplaySignal(result) {
  if (!result) return 'WAIT';

  if (result.strongBuy) return 'STRONG BUY';
  if (result.strongSell) return 'STRONG SELL';
  if (result.earlyWatch) return 'EARLY BUY WATCH';

  return result.signal || 'WAIT';
}

function Button({
  title,
  onPress,
  color = COLORS.blue,
  disabled = false,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: color },
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </TouchableOpacity>
  );
}

function Card({ children, style }) {
  return (
    <View style={[styles.card, style]}>
      {children}
    </View>
  );
}

function SectionTitle({ title, right }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right ? <Text style={styles.muted}>{right}</Text> : null}
    </View>
  );
}

function Stat({ title, value, color = COLORS.text }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.muted}>{title}</Text>
      <Text style={[styles.statValue, { color }]}>
        {value}
      </Text>
    </View>
  );
}

function CoinRow({ coin, result, onPress }) {
  const signal = getDisplaySignal(result);

  const signalColor =
    signal.includes('BUY') ? COLORS.green :
    signal.includes('SELL') ? COLORS.red :
    COLORS.yellow;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={styles.coinRow}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.coinName}>{coin.name}</Text>
        <Text style={styles.muted}>
          {coin.symbol} · {coin.category || 'ALTCOIN'}
        </Text>
      </View>

      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.coinPrice}>
          {formatPrice(coin.price)}
        </Text>
        <Text style={{ color: signalColor, fontWeight: 'bold' }}>
          {signal}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function PriceChart({ candles }) {
  const closes = useMemo(() => {
    if (!Array.isArray(candles)) return [];

    return candles
      .map(item => {
        if (Array.isArray(item)) return Number(item[4]);

        return Number(
          item.close ??
          item.c ??
          item.price ??
          0
        );
      })
      .filter(value => Number.isFinite(value) && value > 0)
      .slice(-35);
  }, [candles]);

  if (closes.length < 2) {
    return (
      <View style={styles.chartEmpty}>
        <Text style={styles.muted}>
          Chart data is not available yet.
        </Text>
      </View>
    );
  }

  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;

  return (
    <View style={styles.chart}>
      {closes.map((price, index) => {
        const height = 12 + ((price - min) / range) * 105;

        const previous = index > 0 ? closes[index - 1] : price;
        const rising = price >= previous;

        return (
          <View
            key={`${index}-${price}`}
            style={styles.chartColumn}
          >
            <View
              style={[
                styles.chartBar,
                {
                  height,
                  backgroundColor: rising
                    ? COLORS.green
                    : COLORS.red,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

export default function App() {
  const [coins, setCoins] = useState([]);
  const [scanResults, setScanResults] = useState([]);
  const [history, setHistory] = useState([]);

  const [selectedCoin, setSelectedCoin] = useState(null);
  const [selectedData, setSelectedData] = useState(null);
  const [selectedCandles, setSelectedCandles] = useState([]);

  const [timeframe, setTimeframe] = useState('1m');

  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [progress, setProgress] = useState(0);
  const [scannedCount, setScannedCount] = useState(0);
  const [scanError, setScanError] = useState('');
  const [marketError, setMarketError] = useState('');

  const [walletOpen, setWalletOpen] = useState(false);
  const [walletTab, setWalletTab] = useState('WALLET');

  const scannerCoins = useMemo(() => {
    return getScannerCandidates(coins).slice(0, MAX_SCAN_COINS);
  }, [coins]);

  const topBuys = useMemo(() => {
    return scanResults
      .filter(item => item.result?.strongBuy)
      .sort((a, b) => b.result.score - a.result.score)
      .slice(0, 2);
  }, [scanResults]);

  const topSells = useMemo(() => {
    return scanResults
      .filter(item => item.result?.strongSell)
      .sort((a, b) => b.result.score - a.result.score)
      .slice(0, 2);
  }, [scanResults]);

  const pumpAlerts = useMemo(() => {
    return scanResults
      .filter(item =>
        item.result?.pumpPotential &&
        item.result.pumpPotential !== 'NONE'
      )
      .sort((a, b) => b.result.score - a.result.score);
  }, [scanResults]);

  const watchResults = useMemo(() => {
    return scanResults
      .filter(item =>
        !item.result?.strongBuy &&
        !item.result?.strongSell &&
        !item.result?.earlyWatch
      )
      .sort((a, b) => b.result.score - a.result.score);
  }, [scanResults]);

  async function refreshMarket() {
    try {
      setMarketError('');

      const marketCoins = await getMarketData();

      if (!Array.isArray(marketCoins)) {
        throw new Error('Invalid market data');
      }

      setCoins(marketCoins);

      if (!selectedCoin && marketCoins.length > 0) {
        setSelectedCoin(marketCoins[0]);
      }

      return marketCoins;
    } catch (error) {
      setMarketError(
        error?.message || 'Market data could not be loaded.'
      );
      return [];
    }
  }

  async function loadSelectedCoin(
    coin,
    selectedTimeframe = timeframe
  ) {
    if (!coin) return;

    try {
      setSelectedCoin(coin);
      setSelectedData(null);

      const candlesByTimeframe =
        await getAllTimeframeCandles(coin.symbol);

      const result =
        analyzeMultipleTimeframes(candlesByTimeframe);

      setSelectedData(result);

      const selected =
        candlesByTimeframe?.[selectedTimeframe];

      setSelectedCandles(
        Array.isArray(selected) ? selected : []
      );
    } catch (error) {
      setSelectedData(null);
      setSelectedCandles([]);
    }
  }

  async function changeTimeframe(nextTimeframe) {
    setTimeframe(nextTimeframe);

    if (!selectedCoin) return;

    try {
      const candlesByTimeframe =
        await getAllTimeframeCandles(selectedCoin.symbol);

      const selected = candlesByTimeframe?.[nextTimeframe];

      setSelectedCandles(
        Array.isArray(selected) ? selected : []
      );
    } catch (error) {
      setSelectedCandles([]);
    }
  }

  async function scanMarket() {
    if (scanning) return;

    setScanning(true);
    setScanError('');
    setScanResults([]);
    setProgress(0);
    setScannedCount(0);

    try {
      let availableCoins = coins;

      if (!availableCoins.length) {
        availableCoins = await refreshMarket();
      }

      const candidates =
        getScannerCandidates(availableCoins)
          .slice(0, MAX_SCAN_COINS);

      if (!candidates.length) {
        throw new Error('No eligible coins available for scanning.');
      }

      const results = [];
      let nextIndex = 0;
      let completed = 0;

      async function worker() {
        while (nextIndex < candidates.length) {
          const currentIndex = nextIndex;
          nextIndex += 1;

          const coin = candidates[currentIndex];

          try {
            const candlesByTimeframe =
              await getAllTimeframeCandles(coin.symbol);

            const result =
              analyzeMultipleTimeframes(candlesByTimeframe);

            results.push({
              coin,
              result,
              scannedAt: new Date().toISOString(),
            });
          } catch (error) {
            results.push({
              coin,
              result: {
                signal: 'WAIT',
                strongBuy: false,
                strongSell: false,
                earlyWatch: false,
                pumpPotential: 'NONE',
                score: 0,
                reasons: ['Market data unavailable'],
              },
              scannedAt: new Date().toISOString(),
            });
          }

          completed += 1;
          setScannedCount(completed);
          setProgress(
            Math.round((completed / candidates.length) * 100)
          );
        }
      }

      await Promise.all([
        worker(),
        worker(),
      ]);

      results.sort((a, b) =>
        (b.result?.score || 0) - (a.result?.score || 0)
      );

      setScanResults(results);

      const buyHistory = results
        .filter(item => item.result?.strongBuy)
        .slice(0, 2)
        .map(item => ({
          symbol: item.coin.symbol,
          name: item.coin.name,
          price: item.result.price,
          score: item.result.score,
          time: new Date().toLocaleString(),
          signal: 'BUY',
        }));

      if (buyHistory.length) {
        setHistory(previous =>
          [...buyHistory, ...previous].slice(0, 30)
        );
      }

      if (!results.some(item =>
        item.result?.strongBuy ||
        item.result?.strongSell ||
        item.result?.earlyWatch
      )) {
        setScanError(
          'No strong setup found. Wait for better confirmation.'
        );
      }
    } catch (error) {
      setScanError(
        error?.message || 'Scanning failed. Please try again.'
      );
    } finally {
      setScanning(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await refreshMarket();
    setRefreshing(false);
  }

  useEffect(() => {
    async function initialize() {
      await refreshMarket();
      setLoading(false);
    }

    initialize();
  }, []);

  useEffect(() => {
    if (selectedCoin) {
      loadSelectedCoin(selectedCoin);
    }
  }, [selectedCoin?.symbol]);

  const selectedSignal = getDisplaySignal(selectedData);

  const signalColor =
    selectedSignal.includes('BUY') ? COLORS.green :
    selectedSignal.includes('SELL') ? COLORS.red :
    COLORS.yellow;

  const walletContent = () => {
    if (walletTab === 'SEND') {
      return (
        <View>
          <Text style={styles.walletHeading}>SEND COINS</Text>
          <Text style={styles.muted}>
            Sending feature will be activated after secure wallet
            integration.
          </Text>
          <Text style={styles.walletNotice}>
            No coins can be sent from this screen yet.
          </Text>
        </View>
      );
    }

    if (walletTab === 'RECEIVE') {
      return (
        <View>
          <Text style={styles.walletHeading}>RECEIVE COINS</Text>
          <Text style={styles.muted}>
            Your receiving address will appear here after wallet
            creation and network setup.
          </Text>
          <Text style={styles.walletNotice}>
            No receiving address has been generated yet.
          </Text>
        </View>
      );
    }

    return (
      <View>
        <Text style={styles.walletHeading}>MY WALLET</Text>
        <Text style={styles.muted}>
          Secure wallet setup is pending.
        </Text>
        <Text style={styles.walletNotice}>
          Your coins are not stored in this app yet.
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="light-content"
      />

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.green}
          />
        }
        contentContainerStyle={{ paddingBottom: 35 }}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>FREEDOM AI</Text>
            <Text style={styles.subtitle}>
              TRADER · SPOT SCANNER
            </Text>
          </View>

          <TouchableOpacity
            style={styles.walletButton}
            onPress={() => {
              setWalletTab('WALLET');
              setWalletOpen(true);
            }}
          >
            <Text style={styles.walletButtonText}>WALLET</Text>
          </TouchableOpacity>
        </View>

        <Card>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.cardHeading}>MARKET STATUS</Text>
              <Text style={styles.muted}>
                Binance Spot · USDT pairs
              </Text>
            </View>

            <Text style={{
              color: coins.length ? COLORS.green : COLORS.red,
              fontWeight: 'bold',
            }}>
              {coins.length ? 'CONNECTED' : 'OFFLINE'}
            </Text>
          </View>

          <View style={styles.statsRow}>
            <Stat
              title="Market Coins"
              value={formatNumber(coins.length)}
            />
            <Stat
              title="Scanner Limit"
              value="10"
              color={COLORS.yellow}
            />
            <Stat title="Timeframes" value="5" />
          </View>

          {marketError ? (
            <Text style={styles.errorText}>{marketError}</Text>
          ) : null}
        </Card>

        {/* BINANCE NEW LISTINGS */}
        <NewListings />

        <Card>
          <SectionTitle
            title="AI MARKET SCANNER"
            right={`${scannedCount}/${scannerCoins.length} scanned`}
          />

          <Text style={styles.muted}>
            Maximum 10 coins · Strong confirmation scanning
          </Text>

          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                { width: `${progress}%` },
              ]}
            />
          </View>

          <Text style={styles.progressText}>
            {progress}% completed
          </Text>

          <Button
            title={scanning ? 'SCANNING...' : 'START SCANNING'}
            onPress={scanMarket}
            disabled={
              scanning ||
              loading ||
              coins.length === 0
            }
            color={COLORS.green}
          />

          {scanning ? (
            <ActivityIndicator
              color={COLORS.green}
              style={{ marginTop: 12 }}
            />
          ) : null}

          {scanError ? (
            <Text style={styles.warningText}>{scanError}</Text>
          ) : null}
        </Card>

        <Card>
          <SectionTitle
            title="TOP 2 STRONG BUY"
            right={`${topBuys.length}/2`}
          />

          {topBuys.length === 0 ? (
            <Text style={styles.emptyText}>
              No confirmed BUY signal yet.
            </Text>
          ) : (
            topBuys.map(item => (
              <CoinRow
                key={item.coin.symbol}
                coin={item.coin}
                result={item.result}
                onPress={() => loadSelectedCoin(item.coin)}
              />
            ))
          )}
        </Card>

        <Card>
          <SectionTitle
            title="TOP 2 STRONG SELL"
            right={`${topSells.length}/2`}
          />

          {topSells.length === 0 ? (
            <Text style={styles.emptyText}>
              No confirmed SELL signal yet.
            </Text>
          ) : (
            topSells.map(item => (
              <CoinRow
                key={item.coin.symbol}
                coin={item.coin}
                result={item.result}
                onPress={() => loadSelectedCoin(item.coin)}
              />
            ))
          )}
        </Card>

        <Card>
          <SectionTitle title="EARLY PUMP ALERTS" />

          {pumpAlerts.length === 0 ? (
            <Text style={styles.emptyText}>
              No early pump setup detected.
            </Text>
          ) : (
            pumpAlerts.map(item => (
              <TouchableOpacity
                key={item.coin.symbol}
                style={styles.alertRow}
                onPress={() => loadSelectedCoin(item.coin)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.coinName}>
                    {item.coin.name}
                  </Text>
                  <Text style={styles.muted}>
                    {item.result.pumpPotential}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.score}>
                    {item.result.score}/100
                  </Text>
                  <Text style={styles.muted}>AI score</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </Card>

        <Card>
          <SectionTitle title="OTHER SCANNED COINS" />

          {watchResults.length === 0 ? (
            <Text style={styles.emptyText}>
              Other WAIT signals will appear here.
            </Text>
          ) : (
            watchResults.map(item => (
              <CoinRow
                key={item.coin.symbol}
                coin={item.coin}
                result={item.result}
                onPress={() => loadSelectedCoin(item.coin)}
              />
            ))
          )}
        </Card>

        <Card>
          <SectionTitle title="SELECT COIN" />

          {scannerCoins.map(coin => (
            <TouchableOpacity
              key={coin.symbol}
              style={[
                styles.coinRow,
                selectedCoin?.symbol === coin.symbol &&
                  styles.selectedCoin,
              ]}
              onPress={() => loadSelectedCoin(coin)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.coinName}>{coin.name}</Text>
                <Text style={styles.muted}>
                  {coin.symbol} · {coin.category}
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.coinPrice}>
                  {formatPrice(coin.price)}
                </Text>
                <Text style={{
                  color: coin.change >= 0
                    ? COLORS.green
                    : COLORS.red,
                }}>
                  {Number(coin.change || 0).toFixed(2)}%
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </Card>

        <Card>
          <SectionTitle title="COIN ANALYSIS" />

          {selectedCoin ? (
            <>
              <Text style={styles.selectedName}>
                {selectedCoin.name} / USDT
              </Text>

              <Text style={styles.bigPrice}>
                {formatPrice(
                  selectedData?.price || selectedCoin.price
                )}
              </Text>

              <Text
                style={[
                  styles.signalText,
                  { color: signalColor },
                ]}
              >
                {selectedSignal}
              </Text>

              <View style={styles.statsRow}>
                <Stat
                  title="AI Score"
                  value={`${selectedData?.score ?? '--'}/100`}
                />
                <Stat
                  title="Pump Setup"
                  value={selectedData?.pumpPotential || 'NONE'}
                  color={COLORS.yellow}
                />
              </View>

              <SectionTitle title="PRICE CHART" />

              <View style={styles.timeframes}>
                {TIMEFRAMES.map(tf => (
                  <TouchableOpacity
                    key={tf}
                    onPress={() => changeTimeframe(tf)}
                    style={[
                      styles.timeframeButton,
                      timeframe === tf &&
                        styles.activeTimeframe,
                    ]}
                  >
                    <Text style={styles.timeframeText}>
                      {tf}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <PriceChart candles={selectedCandles} />

              <View style={styles.statsRow}>
                <Stat
                  title="Entry"
                  value={
                    selectedData?.entry
                      ? formatPrice(selectedData.entry)
                      : '--'
                  }
                  color={COLORS.green}
                />
                <Stat
                  title="Stop Loss"
                  value={
                    selectedData?.stopLoss
                      ? formatPrice(selectedData.stopLoss)
                      : '--'
                  }
                  color={COLORS.red}
                />
              </View>

              <View style={styles.statsRow}>
                <Stat
                  title="Target 1"
                  value={
                    selectedData?.target1
                      ? formatPrice(selectedData.target1)
                      : '--'
                  }
                  color={COLORS.green}
                />
                <Stat
                  title="Target 2"
                  value={
                    selectedData?.target2
                      ? formatPrice(selectedData.target2)
                      : '--'
                  }
                  color={COLORS.green}
                />
              </View>

              <SectionTitle title="TIMEFRAME CONFIRMATION" />

              {TIMEFRAMES.map(tf => {
                const trend =
                  selectedData?.trends?.[tf] || 'WAIT';

                const color =
                  trend === 'BULLISH' ? COLORS.green :
                  trend === 'BEARISH' ? COLORS.red :
                  COLORS.yellow;

                return (
                  <View
                    key={tf}
                    style={styles.trendRow}
                  >
                    <Text style={styles.coinName}>{tf}</Text>
                    <Text style={{
                      color,
                      fontWeight: 'bold',
                    }}>
                      {trend}
                    </Text>
                  </View>
                );
              })}

              <Text style={styles.muted}>
                Signals require complete candle data and technical
                confirmation.
              </Text>
            </>
          ) : (
            <Text style={styles.emptyText}>
              Select a coin to view its analysis.
            </Text>
          )}
        </Card>

        <Card>
          <SectionTitle title="SIGNAL HISTORY" />

          {history.length === 0 ? (
            <Text style={styles.emptyText}>
              Confirmed BUY signals will appear here after scanning.
            </Text>
          ) : (
            history.map((item, index) => (
              <View
                key={`${item.symbol}-${item.time}-${index}`}
                style={styles.historyRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.coinName}>
                    {item.name}
                  </Text>
                  <Text style={styles.muted}>
                    {item.time}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{
                    color: COLORS.green,
                    fontWeight: 'bold',
                  }}>
                    {item.signal}
                  </Text>
                  <Text style={styles.muted}>
                    Score {item.score}
                  </Text>
                </View>
              </View>
            ))
          )}
        </Card>

        <Text style={styles.footer}>
          FREEDOM AI TRADER · SPOT MARKET
        </Text>

        <Text style={styles.footerNote}>
          AI signals are technical indicators, not guaranteed price
          predictions. Always verify before trading.
        </Text>
      </ScrollView>

      <Modal
        visible={walletOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setWalletOpen(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.walletModal}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>
                MY WALLET
              </Text>

              <TouchableOpacity
                onPress={() => setWalletOpen(false)}
              >
                <Text style={styles.closeText}>CLOSE ✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.walletTabs}>
              {['WALLET', 'SEND', 'RECEIVE'].map(tab => (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setWalletTab(tab)}
                  style={[
                    styles.walletTab,
                    walletTab === tab &&
                      styles.walletTabActive,
                  ]}
                >
                  <Text style={styles.walletTabText}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ paddingVertical: 25 }}>
              {walletContent()}
            </View>

            <Text style={styles.footerNote}>
              Hardware wallet integration is pending.
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    padding: 18,
    paddingTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  logo: {
    color: COLORS.green,
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 1,
  },

  subtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4,
  },

  walletButton: {
    backgroundColor: COLORS.card2,
    borderWidth: 1,
    borderColor: COLORS.green,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 9,
  },

  walletButtonText: {
    color: COLORS.green,
    fontWeight: 'bold',
  },

  card: {
    backgroundColor: COLORS.card,
    marginHorizontal: 13,
    marginBottom: 13,
    padding: 15,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: 'bold',
  },

  cardHeading: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 15,
  },

  muted: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },

  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 8,
  },

  stat: {
    flex: 1,
    paddingRight: 5,
  },

  statValue: {
    fontSize: 15,
    fontWeight: 'bold',
    marginTop: 5,
  },

  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  button: {
    padding: 14,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 15,
  },

  buttonText: {
    color: '#07110D',
    fontSize: 14,
    fontWeight: '900',
  },

  progressBackground: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 16,
  },

  progressFill: {
    height: 8,
    backgroundColor: COLORS.green,
  },

  progressText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 6,
  },

  coinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  coinName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: 'bold',
  },

  coinPrice: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 13,
  },

  selectedCoin: {
    backgroundColor: COLORS.card2,
    paddingHorizontal: 8,
    borderRadius: 7,
  },

  emptyText: {
    color: COLORS.muted,
    fontSize: 13,
    paddingVertical: 12,
  },

  warningText: {
    color: COLORS.yellow,
    fontSize: 12,
    marginTop: 12,
  },

  errorText: {
    color: COLORS.red,
    fontSize: 12,
    marginTop: 10,
  },

  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  score: {
    color: COLORS.green,
    fontWeight: 'bold',
    fontSize: 16,
  },

  selectedName: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: 'bold',
    marginTop: 8,
  },

  bigPrice: {
    color: COLORS.green,
    fontSize: 25,
    fontWeight: 'bold',
    marginTop: 8,
  },

  signalText: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 8,
  },

  timeframes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 15,
  },

  timeframeButton: {
    backgroundColor: COLORS.card2,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 7,
  },

  activeTimeframe: {
    backgroundColor: COLORS.green,
  },

  timeframeText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: 'bold',
  },

  chart: {
    height: 145,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },

  chartColumn: {
    flex: 1,
    height: 125,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginHorizontal: 1,
  },

  chartBar: {
    width: '65%',
    minHeight: 3,
    borderRadius: 2,
  },

  chartEmpty: {
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 8,
  },

  trendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  footer: {
    color: COLORS.green,
    textAlign: 'center',
    fontWeight: 'bold',
    marginTop: 10,
  },

  footerNote: {
    color: COLORS.muted,
    fontSize: 10,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },

  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },

  walletModal: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    minHeight: 340,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  closeText: {
    color: COLORS.red,
    fontWeight: 'bold',
  },

  walletTabs: {
    flexDirection: 'row',
    marginTop: 22,
    backgroundColor: COLORS.background,
    borderRadius: 9,
    padding: 4,
  },

  walletTab: {
    flex: 1,
    padding: 11,
    alignItems: 'center',
    borderRadius: 7,
  },

  walletTabActive: {
    backgroundColor: COLORS.green,
  },

  walletTabText: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 11,
  },

  walletHeading: {
    color: COLORS.green,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },

  walletNotice: {
    color: COLORS.yellow,
    fontSize: 12,
    marginTop: 18,
    lineHeight: 18,
  },
});
