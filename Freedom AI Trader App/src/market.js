
const BINANCE_ENDPOINTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com'
];

const MEME_SYMBOLS = new Set([
  'DOGE', 'SHIB', 'PEPE', 'BONK', 'FLOKI', 'WIF',
  'BABYDOGE', 'BOME', 'BRETT', 'POPCAT', 'MEW',
  'TURBO', 'NEIRO', 'GOAT', 'PNUT', 'ACT', 'MOODENG',
  'TRUMP', 'MELANIA', 'FARTCOIN', 'PENGU', 'NOT',
  'DOGS', 'MEME', 'LADYS', 'ELON', 'SAMO', 'MYRO',
  'SNEK', 'COQ', 'WOJAK', 'TOSHI', 'MOG', 'ANDY',
  'DEGEN', 'SPX', 'GIGA', 'FWOG', 'MICHI', 'HIPPO',
  'PONKE', 'SLERF', 'PORK', 'KISHU', 'AKITA', 'HOGE',
  'CHEEMS', 'CATE', 'JELLYJELLY', 'CHILLGUY',
  'USELESS', 'BAN', 'TROLL', 'WHY', 'CATDOG', 'MOTHER'
]);

const PRIORITY_SYMBOLS = new Set([
  'BITWAY', 'PROM', 'PROMO', 'MARS'
]);

const EXCLUDED_BASES = new Set([
  'BTC', 'USDC', 'BUSD', 'TUSD', 'FDUSD',
  'USDP', 'DAI', 'USDE', 'USDS', 'USTC',
  'EUR', 'USDT'
]);

const MEME_KEYWORDS = [
  'DOGE', 'SHIB', 'PEPE', 'BONK', 'FLOKI',
  'MEME', 'WOJAK', 'PONKE', 'MOODENG',
  'FROG', 'TURBO', 'NEIRO', 'FART',
  'PENGU', 'CHILLGUY'
];

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

function isLeveraged(symbol) {
  return /(UP|DOWN|BULL|BEAR)USDT$/.test(symbol);
}

function getCategory(symbol) {
  const base = symbol.replace(/USDT$/, '').toUpperCase();

  if (PRIORITY_SYMBOLS.has(base)) return 'PRIORITY';
  if (MEME_SYMBOLS.has(base)) return 'MEME';

  if (MEME_KEYWORDS.some(word => base.includes(word))) {
    return 'MEME';
  }

  return 'ALTCOIN';
}

async function fetchFromBinance(baseUrl) {
  const [info, tickers] = await Promise.all([
    fetchJson(`${baseUrl}/api/v3/exchangeInfo`),
    fetchJson(`${baseUrl}/api/v3/ticker/24hr`)
  ]);

  if (!Array.isArray(info.symbols) || !Array.isArray(tickers)) {
    throw new Error('Invalid Binance market response');
  }

  const allowed = new Set(
    info.symbols
      .filter(item =>
        item.status === 'TRADING' &&
        item.quoteAsset === 'USDT' &&
        item.isSpotTradingAllowed === true
      )
      .map(item => item.symbol)
  );

  const coins = tickers
    .filter(t => allowed.has(t.symbol))
    .filter(t => !isLeveraged(t.symbol))
    .filter(t => {
      const base = t.symbol.replace(/USDT$/, '');
      return !EXCLUDED_BASES.has(base);
    })
    .map(t => {
      const symbol = t.symbol;
      const name = symbol.replace(/USDT$/, '');

      return {
        symbol,
        name,
        price: Number(t.lastPrice),
        change: Number(t.priceChangePercent),
        volume: Number(t.quoteVolume),
        high: Number(t.highPrice),
        low: Number(t.lowPrice),
        open: Number(t.openPrice),
        category: getCategory(symbol),
        source: 'BINANCE SPOT'
      };
    })
    .filter(c =>
      Number.isFinite(c.price) &&
      c.price > 0 &&
      Number.isFinite(c.volume) &&
      c.volume > 0 &&
      Number.isFinite(c.change)
    )
    .sort((a, b) => b.volume - a.volume);

  if (!coins.length) {
    throw new Error('No eligible Spot coins found');
  }

  return coins;
}

export async function getMarketData() {
  let lastError;

  for (const endpoint of BINANCE_ENDPOINTS) {
    try {
      return await fetchFromBinance(endpoint);
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    `Market data unavailable: ${lastError?.message || 'Network error'}`
  );
}

export function getMemeCoins(coins) {
  return Array.isArray(coins)
    ? coins.filter(c => c.category === 'MEME')
    : [];
}

export function getAltcoins(coins) {
  return Array.isArray(coins)
    ? coins.filter(c => c.category === 'ALTCOIN')
    : [];
}

export function getPriorityCoins(coins) {
  return Array.isArray(coins)
    ? coins.filter(c => c.category === 'PRIORITY')
    : [];
}

export function getScannerCandidates(coins) {
  if (!Array.isArray(coins)) return [];

  const priority = coins.filter(c => c.category === 'PRIORITY');
  const memes = coins.filter(c => c.category === 'MEME');
  const altcoins = coins.filter(c => c.category === 'ALTCOIN');

  const sortVolume = list =>
    [...list].sort((a, b) => b.volume - a.volume);

  // Include meme and priority coins instead of allowing
  // high-volume altcoins to occupy the entire shortlist.
  const combined = [
    ...sortVolume(priority),
    ...sortVolume(memes),
    ...sortVolume(altcoins)
  ];

  const unique = [];
  const seen = new Set();

  for (const coin of combined) {
    if (!seen.has(coin.symbol)) {
      seen.add(coin.symbol);
      unique.push(coin);
    }
  }

  return unique.slice(0, 80);
}
