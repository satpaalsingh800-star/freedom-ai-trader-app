
const BINANCE_ENDPOINTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com'
];

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

async function fetchMarketFromBinance(baseUrl) {
  const [exchangeInfo, tickers] = await Promise.all([
    fetchJson(`${baseUrl}/api/v3/exchangeInfo`),
    fetchJson(`${baseUrl}/api/v3/ticker/24hr`)
  ]);

  if (
    !Array.isArray(exchangeInfo.symbols) ||
    !Array.isArray(tickers)
  ) {
    throw new Error('Invalid Binance market response');
  }

  const tradableSymbols = new Set(
    exchangeInfo.symbols
      .filter(item =>
        item.status === 'TRADING' &&
        item.quoteAsset === 'USDT' &&
        item.isSpotTradingAllowed === true
      )
      .map(item => item.symbol)
  );

  const coins = tickers
    .filter(ticker => tradableSymbols.has(ticker.symbol))
    .map(ticker => ({
      symbol: ticker.symbol,
      name: ticker.symbol.replace(/USDT$/, ''),
      price: Number(ticker.lastPrice),
      change: Number(ticker.priceChangePercent),
      volume: Number(ticker.quoteVolume),
      high: Number(ticker.highPrice),
      low: Number(ticker.lowPrice),
      open: Number(ticker.openPrice),
      source: 'BINANCE SPOT'
    }))
    .filter(coin =>
      Number.isFinite(coin.price) &&
      coin.price > 0 &&
      Number.isFinite(coin.change) &&
      Number.isFinite(coin.volume) &&
      coin.volume > 0
    )
    .sort((a, b) => b.volume - a.volume);

  if (coins.length === 0) {
    throw new Error('No USDT Spot pairs received');
  }

  return coins;
}

export async function getMarketData() {
  let lastError;

  for (const endpoint of BINANCE_ENDPOINTS) {
    try {
      const coins = await fetchMarketFromBinance(endpoint);
      return coins;
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    `Market data unavailable: ${
      lastError?.message || 'Network error'
    }`
  );
}

export function filterMarketByVolume(coins, minimumVolume = 0) {
  if (!Array.isArray(coins)) return [];

  return coins
    .filter(coin =>
      Number.isFinite(Number(coin.volume)) &&
      Number(coin.volume) >= minimumVolume
    )
    .sort((a, b) => Number(b.volume) - Number(a.volume));
}

export function getTopVolumeCoins(coins, limit = 100) {
  return filterMarketByVolume(coins).slice(0, limit);
}
