
const BINANCE_SPOT = 'https://api.binance.com';

export async function getMarketData() {
  const [infoResponse, tickerResponse] = await Promise.all([
    fetch(`${BINANCE_SPOT}/api/v3/exchangeInfo`),
    fetch(`${BINANCE_SPOT}/api/v3/ticker/24hr`)
  ]);

  if (!infoResponse.ok || !tickerResponse.ok) {
    throw new Error('Binance market API unavailable');
  }

  const info = await infoResponse.json();
  const tickers = await tickerResponse.json();

  const tradable = new Set(
    info.symbols
      .filter(s => s.status === 'TRADING' && s.quoteAsset === 'USDT' && s.isSpotTradingAllowed)
      .map(s => s.symbol)
  );

  return tickers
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
}
