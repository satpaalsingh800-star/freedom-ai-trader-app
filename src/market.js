
const BASE_URL = 'https://suncrypto.in';

export async function getAllPairs() {
  try {
    const response = await fetch(`${BASE_URL}/public/pairs`);

    if (!response.ok) {
      throw new Error(`Pairs API error: ${response.status}`);
    }

    const data = await response.json();

    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.log('Pairs error:', error.message);
    return [];
  }
}

export async function getAllTickers() {
  try {
    const response = await fetch(`${BASE_URL}/public/tickers`);

    if (!response.ok) {
      throw new Error(`Ticker API error: ${response.status}`);
    }

    const data = await response.json();

    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.log('Ticker error:', error.message);
    return [];
  }
}

export async function getMarketData() {
  const tickers = await getAllTickers();

  return tickers
    .map((coin) => ({
      symbol: coin.ticker_id,
      name: coin.base_currency,
      price: Number(coin.last_price),
      change: Number(coin.priceChangePercent),
      volume: Number(coin.target_volume),
      high: Number(coin.high),
      low: Number(coin.low),
      bid: Number(coin.bid),
      ask: Number(coin.ask),
    }))
    .filter((coin) => Number.isFinite(coin.price) && coin.price > 0)
    .sort((a, b) => b.volume - a.volume);
}

export async function getTop10Coins() {
  const coins = await getMarketData();
  return coins.slice(0, 10);
}
  
