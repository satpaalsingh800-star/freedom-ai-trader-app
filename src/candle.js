
const BINANCE_SPOT = 'https://api.binance.com';
const BINANCE_FUTURES = 'https://fapi.binance.com';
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

async function fetchBinance(symbol, interval, market) {
  const base = market === 'FUTURES'
    ? BINANCE_FUTURES
    : BINANCE_SPOT;

  const path = market === 'FUTURES'
    ? '/fapi/v1/klines'
    : '/api/v3/klines';

  const url = `${base}${path}?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=210`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Binance ${market} candle error: ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data) || data.length < 200) {
    throw new Error(`Insufficient ${interval} candle data`);
  }

  return normalizeBinance(data);
}

async function fetchKucoin(symbol, interval) {
  const base = symbol.replace(/USDT$/, '-USDT');
  const type = KUCOIN_INTERVALS[interval];

  const url = `${KUCOIN}/api/v1/market/candles?symbol=${encodeURIComponent(base)}&type=${type}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`KuCoin candle error: ${response.status}`);
  }

  const result = await response.json();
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
    throw new Error('KuCoin returned insufficient candle data');
  }

  return candles;
}

export async function getCandles(symbol, interval, market = 'SPOT') {
  try {
    return await fetchBinance(symbol, interval, market);
  } catch (binanceError) {
    if (market === 'FUTURES') {
      throw binanceError;
    }

    return await fetchKucoin(symbol, interval);
  }
}

export async function getAllTimeframeCandles(symbol, market = 'SPOT') {
  const result = {};

  for (const timeframe of TIMEFRAMES) {
    result[timeframe] = await getCandles(symbol, timeframe, market);
  }

  return result;
}
