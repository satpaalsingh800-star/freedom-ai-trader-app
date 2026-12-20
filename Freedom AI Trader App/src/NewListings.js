
import React, { useCallback, useEffect, useState } from 'react';

import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { checkAndSaveNewListings } from './listingStorage';

const COLORS = {
  background: '#10131B',
  card: '#191E2A',
  border: '#303747',
  text: '#FFFFFF',
  muted: '#9BA5B5',
  green: '#20C982',
  red: '#F06464',
  gold: '#E6B84A',
};

function formatPrice(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return '--';

  return number.toLocaleString('en-US', {
    maximumFractionDigits: 8,
  });
}

function formatVolume(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return '--';

  if (number >= 1000000) {
    return (number / 1000000).toFixed(2) + 'M';
  }

  if (number >= 1000) {
    return (number / 1000).toFixed(2) + 'K';
  }

  return number.toFixed(2);
}

export default function NewListings() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [baselineRequired, setBaselineRequired] = useState(false);
  const [lastChecked, setLastChecked] = useState('');

  const checkListings = useCallback(async () => {
    try {
      setError('');

      const result = await checkAndSaveNewListings();

      if (!result.success) {
        throw new Error(
          result.error || 'Unable to load new listings'
        );
      }

      setListings(
        Array.isArray(result.newListings)
          ? result.newListings
          : []
      );

      setBaselineRequired(
        Boolean(result.baselineRequired)
      );

      setLastChecked(
        result.detectedAt || new Date().toISOString()
      );
    } catch (err) {
      setError(
        err?.message || 'Something went wrong'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    checkListings();
  }, [checkListings]);

  const onRefresh = () => {
    setRefreshing(true);
    checkListings();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>NEW BINANCE LISTINGS</Text>
          <Text style={styles.subtitle}>
            Newly detected USDT Spot trading pairs
          </Text>
        </View>

        <TouchableOpacity
          style={styles.refreshButton}
          onPress={onRefresh}
          disabled={loading || refreshing}
        >
          <Text style={styles.refreshText}>
            REFRESH
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator
            size="large"
            color={COLORS.gold}
          />
          <Text style={styles.muted}>
            Checking Binance listings...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.messageCard}>
          <Text style={styles.errorTitle}>
            Listing check failed
          </Text>
          <Text style={styles.muted}>{error}</Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={onRefresh}
          >
            <Text style={styles.retryText}>
              TRY AGAIN
            </Text>
          </TouchableOpacity>
        </View>
      ) : baselineRequired ? (
        <View style={styles.messageCard}>
          <Text style={styles.goldTitle}>
            INITIAL BASELINE SAVED
          </Text>
          <Text style={styles.muted}>
            Existing Binance USDT Spot pairs have been
            saved. Newly detected pairs will appear
            during future checks.
          </Text>
        </View>
      ) : listings.length === 0 ? (
        <View style={styles.messageCard}>
          <Text style={styles.titleSmall}>
            No new pairs detected
          </Text>
          <Text style={styles.muted}>
            No newly detected Binance USDT Spot pairs
            were found in this check.
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {listings.map((coin, index) => (
            <View
              key={coin.symbol || String(index)}
              style={styles.coinCard}
            >
              <View style={styles.coinTop}>
                <View style={styles.coinName}>
                  <Text style={styles.symbol}>
                    {coin.baseAsset || coin.name}
                  </Text>
                  <Text style={styles.pair}>
                    {coin.symbol}
                  </Text>
                </View>

                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryText}>
                    {coin.category || 'ALTCOIN'}
                  </Text>
                </View>
              </View>

              <View style={styles.details}>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>
                    PRICE
                  </Text>
                  <Text style={styles.detailValue}>
                    ${formatPrice(coin.price)}
                  </Text>
                </View>

                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>
                    24H CHANGE
                  </Text>
                  <Text
                    style={[
                      styles.detailValue,
                      {
                        color:
                          Number(coin.change) >= 0
                            ? COLORS.green
                            : COLORS.red,
                      },
                    ]}
                  >
                    {Number(coin.change || 0).toFixed(2)}%
                  </Text>
                </View>

                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>
                    VOLUME
                  </Text>
                  <Text style={styles.detailValue}>
                    ${formatVolume(coin.volume)}
                  </Text>
                </View>
              </View>

              <Text style={styles.detected}>
                Detected: {coin.detectedAt || '--'}
              </Text>
            </View>
          ))}
        </ScrollView>
      )}

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Source: Binance Spot API
        </Text>

        {lastChecked ? (
          <Text style={styles.footerText}>
            Last checked: {new Date(lastChecked).toLocaleTimeString()}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginVertical: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  headerText: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    color: COLORS.gold,
    fontSize: 16,
    fontWeight: 'bold',
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },
  refreshButton: {
    backgroundColor: COLORS.gold,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 7,
  },
  refreshText: {
    color: '#111111',
    fontSize: 11,
    fontWeight: 'bold',
  },
  center: {
    alignItems: 'center',
    padding: 25,
  },
  muted: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
  },
  messageCard: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 15,
    marginBottom: 8,
  },
  goldTitle: {
    color: COLORS.gold,
    fontWeight: 'bold',
    fontSize: 14,
  },
  errorTitle: {
    color: COLORS.red,
    fontSize: 14,
    fontWeight: 'bold',
  },
  titleSmall: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: 'bold',
  },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.gold,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 7,
    marginTop: 12,
  },
  retryText: {
    color: '#111111',
    fontWeight: 'bold',
    fontSize: 11,
  },
  list: {
    maxHeight: 350,
  },
  coinCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  coinTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coinName: {
    flex: 1,
  },
  symbol: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: 'bold',
  },
  pair: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 3,
  },
  categoryBadge: {
    backgroundColor: '#34303A',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 6,
  },
  categoryText: {
    color: COLORS.gold,
    fontSize: 9,
    fontWeight: 'bold',
  },
  details: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    color: COLORS.muted,
    fontSize: 9,
    marginBottom: 5,
  },
  detailValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: 'bold',
  },
  detected: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 12,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    marginTop: 8,
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 3,
  },
});

