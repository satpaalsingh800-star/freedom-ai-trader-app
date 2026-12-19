
const EXCHANGE_INFO_URL = 'https://api.binance.com/api/v3/exchangeInfo';
const TICKER_URL = 'https://api.binance.com/api/v3/ticker/24hr';

const STABLECOINS = new Set([
  'USDT', 'USDC', 'BUSD', 'FDUSD', 'TUSD',
  'USDP', 'DAI', 'USDE', 'UST', 'USTC'
]);

const LEVERAGED_SUFFIXES = [
  'UP', 'DOWN', 'BULL', 'BEAR'
];

const MEMECOINS = new Set([
  'DOGE', 'SHIB', 'PEPE', 'FLOKI', 'BONK',
  'WIF', 'MEME', 'BOME', 'BRETT', 'TURBO',
  'NEIRO', 'PENGU', 'PNUT', 'ACT', 'MOG',
  'BABYDOGE', '1000SATS', '1000PEPE'
]);

const PRIORITY_COINS = new Set([
  'BITWAY', 'PROM', 'PROMO', 'MARS'
]);

function isValidSpotSymbol(item) {
  if (!item || item.status !== 'TRADING') return false;
  if (item.quoteAsset !== 'USDT') return false;
  if (!item.baseAsset || STABLECOINS.has(item.baseAsset)) return false;

  if (item.isSpotTradingAllowed === false) return false;

  const base = item.baseAsset.toUpperCase();

  if (
    LEVERAGED_SUFFIXES.some((suffix) => base.endsWith(suffix)) &&
    base.length > suffix.length
  ) {
    return false;
  }

  return true;
}

function getCategory(baseAsset) {
  const base = String(baseAsset || '').toUpperCase();

  if (PRIORITY_COINS.has(base)) return 'PRIORITY';
  if (MEMECOINS.has(base)) return 'MEMECOIN';

  return 'ALTCOIN';
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Binance API error: ${response.status}`);
  }

  return response.json();
}

function normalizeTicker(ticker) {
  return {
    price: Number(ticker.lastPrice || 0),
    change: Number(ticker.priceChangePercent || 0),
    volume: Number(ticker.quoteVolume || 0),
    high: Number(ticker.highPrice || 0),
    low: Number(ticker.lowPrice || 0),
    open: Number(ticker.openPrice || 0)
  };
}

/**
 * Fetch all currently trading Binance Spot USDT pairs.
 */
export async function getBinanceSpotSymbols() {
  const data = await fetchJson(EXCHANGE_INFO_URL);

  if (!data || !Array.isArray(data.symbols)) {
    throw new Error('Invalid Binance exchange information');
  }

  return data.symbols
    .filter(isValidSpotSymbol)
    .map((item) => ({
      symbol: item.symbol,
      baseAsset: item.baseAsset,
      quoteAsset: item.quoteAsset,
      name: item.baseAsset,
      category: getCategory(item.baseAsset),
      source: 'BINANCE'
    }));
}

/**
 * Compare current Binance pairs with a previously saved baseline.
 *
 * First call:
 * Pass [] or no argument. This creates a baseline and intentionally
 * returns no new listings, preventing all existing coins from appearing new.
 *
 * Later calls:
 * Pass the previous result's currentSymbols array.
 */
export async function getNewListings(previousSymbols = []) {
  const currentCoins = await getBinanceSpotSymbols();

  const currentSymbols = currentCoins.map((coin) => coin.symbol);

  const hasBaseline =
    Array.isArray(previousSymbols) && previousSymbols.length > 0;

  if (!hasBaseline) {
    return {
      baselineRequired: true,
      detectedAt: new Date().toISOString(),
      currentSymbols,
      newListings: []
    };
  }

  const previousSet = new Set(previousSymbols);

  const newlyDetected = currentCoins.filter(
    (coin) => !previousSet.has(coin.symbol)
  );

  if (newlyDetected.length === 0) {
    return {
      baselineRequired: false,
      detectedAt: new Date().toISOString(),
      currentSymbols,
      newListings: []
    };
  }

  const tickers = await fetchJson(TICKER_URL);

  if (!Array.isArray(tickers)) {
    throw new Error('Invalid Binance ticker data');
  }

  const tickerMap = new Map(
    tickers.map((ticker) => [ticker.symbol, ticker])
  );

  const detectedAt = new Date().toISOString();

  const newListings = newlyDetected.map((coin) => {
    const ticker = tickerMap.get(coin.symbol);
    const market = ticker ? normalizeTicker(ticker) : null;

    return {
      ...coin,
      ...(market || {
        price: 0,
        change: 0,
        volume: 0,
        high: 0,
        low: 0,
        open: 0
      }),
      detectedAt,
      listingDate: null,
      listingStatus: 'TRADING',
      isNewListing: true
    };
  });

  return {
    baselineRequired: false,
    detectedAt,
    currentSymbols,
    newListings
  };
}

