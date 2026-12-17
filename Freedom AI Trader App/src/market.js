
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

async function getFromEndpoint(baseUrl) {
  const [info, tickers] = await Promise.all([
    fetchJson(`${baseUrl}/api/v3/exchangeInfo`),
    fetchJson(`${baseUrl}/api/v3/ticker/24hr`)
  ]);

  if (!info.symbols || !Array.isArray(tickers)) {
    throw new Error('Invalid Binance API response');
  }

  const tradable = new Set(
    info.symbols
      .filter(
        s =>
          s.status === 'TRADING' &&
          s.quoteAsset === 'USDT' &&
          s.isSpotTradingAllowed
      )
      .map(s => s.symbol)
  );

  const coins = tickers
    .filter(t => tradable.has(t.symbol))
    .map(t => ({
      symbol: t.symbol,
      name: t.symbol.replace('USDT', ''),
      price: Number(t.lastPrice),
      change: Number(t.priceChangePercent),
      volume: Number(t.quoteVolume),
      high: Number(t.highPrice),
      low: Number(t.lowPrice),
      source: 'BINANCE SPOT'
    }))
    .filter(c => Number.isFinite(c.price) && c.price > 0)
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
      return await getFromEndpoint(endpoint);
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    `All Binance endpoints failed: ${lastError?.message || 'Network error'}`
  );
}
