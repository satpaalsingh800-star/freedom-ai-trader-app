
const BINANCE_ENDPOINTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com'
];

const KUCOIN_ENDPOINT = 'https://api.kucoin.com';

export const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h'];

const INTERVAL_SECONDS = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400
};

const KUCOIN_INTERVALS = {
  '1m': '1min',
  '5m': '5min',
  '15m': '15min',
  '1h': '1hour',
  '4h': '4hour'
};

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function normalizeBinance(rows) {
  return rows.map(row => ({
    time: Number(row[0]),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5])
  })).filter(validCandle)
    .sort((a, b) => a.time - b.time);
}

function validCandle(c) {
  return (
    Number.isFinite(c.time) &&
    Number.isFinite(c.open) &&
    Number.isFinite(c.high) &&
    Number.isFinite(c.low) &&
    Number.isFinite(c.close) &&
    Number.isFinite(c.volume) &&
    c.close > 0 &&
    c.high >= c.low &&
    c.high >= Math.max(c.open, c.close) &&
    c.low <= Math.min(c.open, c.close)
  );
}

async function fetchBinance(symbol, interval) {
  let lastError;

  for (const base of BINANCE_ENDPOINTS) {
    try {
      const url =
        `${base}/api/v3/klines?symbol=${encodeURIComponent(symbol)}` +
        `&interval=${interval}&limit=210`;

      const rows = await fetchJson(url);

      if (!Array.isArray(rows)) {
        throw new Error('Invalid candle response');
      }

      const candles = normalizeBinance(rows);

      if (candles.length < 200) {
        throw new Error(`Insufficient ${interval} candles`);
      }

      return candles;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error('Binance candle data unavailable');
}

async function fetchKucoin(symbol, interval) {
  const pair = symbol.replace(/USDT$/, '-USDT');
  const seconds = INTERVAL_SECONDS[interval];
  const type = KUCOIN_INTERVALS[interval];

  const endAt = Math.floor(Date.now() / 1000);
  const startAt = endAt - seconds * 220;

  const url =
    `${KUCOIN_ENDPOINT}/api/v1/market/candles` +
    `?symbol=${encodeURIComponent(pair)}` +
    `&type=${type}&startAt=${startAt}&endAt=${endAt}`;

  const result = await fetchJson(url);

  if (result.code !== '200000' || !Array.isArray(result.data)) {
    throw new Error('Invalid KuCoin response');
  }

  const candles = result.data.map(row => ({
    time: Number(row[0]) * 1000,
    open: Number(row[1]),
    close: Number(row[2]),
    high: Number(row[3]),
    low: Number(row[4]),
    volume: Number(row[5])
  })).filter(validCandle)
    .sort((a, b) => a.time - b.time);

  if (candles.length < 200) {
    throw new Error(`Insufficient KuCoin ${interval} candles`);
  }

  return candles.slice(-210);
}

export async function getCandles(symbol, interval) {
  try {
    return await fetchBinance(symbol, interval);
  } catch (binanceError) {
    try {
      return await fetchKucoin(symbol, interval);
    } catch (kucoinError) {
      throw new Error(
        `${symbol} ${interval}: candle data unavailable`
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
