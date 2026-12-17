
const BINANCE_ENDPOINTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com'
];

const KUCOIN = 'https://api.kucoin.com';

export const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h'];

const KUCOIN_INTERVALS = {
  '1m': '1min',
  '5m': '5min',
  '15m': '15min',
  '1h': '1hour',
  '4h': '4hour'
};

function normalizeBinance(rows) {
  return rows.map(row => ({
    time: Number(row[0]),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5])
  }));
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

async function fetchBinance(symbol, interval) {
  let lastError;

  for (const base of BINANCE_ENDPOINTS) {
    try {
      const url =
        `${base}/api/v3/klines?symbol=${encodeURIComponent(symbol)}` +
        `&interval=${interval}&limit=210`;

      const rows = await fetchJson(url);

      if (!Array.isArray(rows) || rows.length < 200) {
        throw new Error(`Insufficient ${interval} candles`);
      }

      return normalizeBinance(rows);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error('Binance candle data unavailable');
}

async function fetchKucoin(symbol, interval) {
  const pair = symbol.replace(/USDT$/, '-USDT');
  const type = KUCOIN_INTERVALS[interval];

  const url =
    `${KUCOIN}/api/v1/market/candles?symbol=${encodeURIComponent(pair)}` +
    `&type=${type}`;

  const result = await fetchJson(url);
  const rows = result.data || [];

  const candles = rows.map(row => ({
    time: Number(row[0]) * 1000,
    open: Number(row[1]),
    close: Number(row[2]),
    high: Number(row[3]),
    low: Number(row[4]),
    volume: Number(row[5])
  })).reverse();

  if (candles.length < 200) {
    throw new Error(`Insufficient KuCoin ${interval} candles`);
  }

  return candles;
}

export async function getCandles(symbol, interval) {
  try {
    return await fetchBinance(symbol, interval);
  } catch (binanceError) {
    try {
      return await fetchKucoin(symbol, interval);
    } catch (kucoinError) {
      throw new Error(
        `${symbol} ${interval}: Binance and KuCoin candle data unavailable`
      );
    }
  }
}

export async function getAllTimeframeCandles(symbol) {
  const result = {};

  for (const timeframe of TIMEFRAMES) {
    result[timeframe] = await getCandles(symbol, timeframe);
  }

  return result;
}
