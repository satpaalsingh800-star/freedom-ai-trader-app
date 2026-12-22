
const BINANCE_ENDPOINTS = [
  'https://data-api.binance.vision',
  'https://api.binance.com',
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
  'USELESS', 'BAN', 'TROLL', 'WHY', 'CATDOG', 'MOTHER',
]);

const PRIORITY_SYMBOLS = new Set([
  'BITWAY',
  'PROM',
  'PROMO',
  'MARS',
]);

// Stablecoins ko coin list se exclude karte hain.
// BTC ko exclude nahi kiya gaya hai.
const EXCLUDED_BASES = new Set([
  'USDC', 'BUSD', 'TUSD', 'FDUSD',
  'USDP', 'DAI', 'USDE', 'USDS',
  'USTC', 'EUR', 'USDT',
]);

const MEME_KEYWORDS = [
  'DOGE', 'SHIB', 'PEPE', 'BONK', 'FLOKI',
  'MEME', 'WOJAK', 'PONKE', 'MOODENG',
  'FROG', 'TURBO', 'NEIRO', 'FART',
  'PENGU', 'CHILLGUY',
];

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

function isLeveraged(baseAsset) {
  return /(UP|DOWN|BULL|BEAR)$/.test(
    String(baseAsset).toUpperCase()
  );
}

function getCategoryFromBase(baseAsset) {
  const base = String(baseAsset).toUpperCase();

  if (PRIORITY_SYMBOLS.has(base)) {
    return 'PRIORITY';
  }

  if (MEME_SYMBOLS.has(base)) {
    return 'MEME';
  }

  if (MEME_KEYWORDS.some(word => base.includes(word))) {
    return 'MEME';
  }

  return 'ALTCOIN';
}

function sortByVolume(list) {
  return [...list].sort(
    (a, b) => (b.volume || 0) - (a.volume || 0)
  );
}

async function fetchFromBinance(baseUrl) {
  const [info, tickers] = await Promise.all([
    fetchJson(`${baseUrl}/api/v3/exchangeInfo`),
    fetchJson(`${baseUrl}/api/v3/ticker/24hr`),
  ]);

  if (
    !Array.isArray(info.symbols) ||
    !Array.isArray(tickers)
  ) {
    throw new Error('Invalid Binance market response');
  }

  // Sirf actual Binance Spot USDT trading pairs.
  const allowedPairs = new Map();

  info.symbols.forEach(item => {
    if (
      item.status === 'TRADING' &&
      item.quoteAsset === 'USDT' &&
      item.isSpotTradingAllowed !== false
    ) {
      const base = String(item.baseAsset || '').toUpperCase();

      if (
        !base ||
        EXCLUDED_BASES.has(base) ||
        isLeveraged(base)
      ) {
        return;
      }

      allowedPairs.set(item.symbol, {
        base,
        name: item.baseAsset,
      });
    }
  });

  const coins = [];

  for (const ticker of tickers) {
    const pair = allowedPairs.get(ticker.symbol);

    if (!pair) continue;

    const price = Number(ticker.lastPrice);
    const change = Number(ticker.priceChangePercent);
    const volume = Number(ticker.quoteVolume);
    const high = Number(ticker.highPrice);
    const low = Number(ticker.lowPrice);
    const open = Number(ticker.openPrice);

    // Invalid price wale pairs ko hi reject karna hai.
    // Zero volume ki wajah se valid coin remove nahi hoga.
    if (!Number.isFinite(price) || price <= 0) {
      continue;
    }

    coins.push({
      symbol: ticker.symbol,
      name: pair.name,
      price,
      change: Number.isFinite(change) ? change : 0,
      volume: Number.isFinite(volume) ? volume : 0,
      high: Number.isFinite(high) ? high : 0,
      low: Number.isFinite(low) ? low : 0,
      open: Number.isFinite(open) ? open : 0,
      category: getCategoryFromBase(pair.base),
      source: 'BINANCE SPOT',
    });
  }

  if (!coins.length) {
    throw new Error('No eligible Spot coins found');
  }

  // Complete list ko volume ke order mein rakho.
  return sortByVolume(coins);
}

export async function getMarketData() {
  let lastError;

  for (const endpoint of BINANCE_ENDPOINTS) {
    try {
      const coins = await fetchFromBinance(endpoint);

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

export function getMemeCoins(coins) {
  if (!Array.isArray(coins)) return [];

  return coins.filter(
    coin => coin.category === 'MEME'
  );
}

export function getAltcoins(coins) {
  if (!Array.isArray(coins)) return [];

  return coins.filter(
    coin => coin.category === 'ALTCOIN'
  );
}

export function getPriorityCoins(coins) {
  if (!Array.isArray(coins)) return [];

  return coins.filter(
    coin => coin.category === 'PRIORITY'
  );
}

// Scanner ke liye balanced selection.
// Full coin list par iska koi effect nahi padega.
export function getScannerCandidates(coins) {
  if (!Array.isArray(coins)) return [];

  const priority = sortByVolume(
    coins.filter(c => c.category === 'PRIORITY')
  );

  const memes = sortByVolume(
    coins.filter(c => c.category === 'MEME')
  );

  const altcoins = sortByVolume(
    coins.filter(c => c.category === 'ALTCOIN')
  );

  const groups = [priority, memes, altcoins];

  const positions = [0, 0, 0];
  const selected = [];
  const seen = new Set();

  while (selected.length < 10) {
    let added = false;

    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];

      while (positions[i] < group.length) {
        const coin = group[positions[i]];
        positions[i] += 1;

        if (seen.has(coin.symbol)) {
          continue;
        }

        seen.add(coin.symbol);
        selected.push(coin);
        added = true;
        break;
      }

      if (selected.length >= 10) {
        break;
      }
    }

    if (!added) {
      break;
    }
  }

  return selected;
}
