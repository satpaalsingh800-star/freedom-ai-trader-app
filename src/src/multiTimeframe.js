
import { analyzeCandles } from './indicators';
import { TIMEFRAMES } from './candles';

function getTrend(result) {
  if (!result || result.signal === 'WAIT') return 'INSUFFICIENT DATA';

  if (result.ema7 > result.ema30 && result.price > result.ema200) {
    return 'BULLISH';
  }

  if (result.ema7 < result.ema30 && result.price < result.ema200) {
    return 'BEARISH';
  }

  return 'SIDEWAYS';
}

export function analyzeMultipleTimeframes(candleData, market = 'SPOT') {
  const results = {};
  const trends = {};

  for (const timeframe of TIMEFRAMES) {
    const candles = candleData?.[timeframe] || [];

    if (candles.length < 200) {
      return {
        signal: 'WAIT',
        message: `Insufficient ${timeframe} candle data`,
        missingTimeframes: [timeframe],
        results,
        trends,
        market
      };
    }

    results[timeframe] = analyzeCandles(candles);
    trends[timeframe] = getTrend(results[timeframe]);
  }

  const shortBullish =
    trends['1m'] === 'BULLISH' &&
    trends['5m'] === 'BULLISH';

  const mediumBullish = trends['15m'] === 'BULLISH';
  const higherBearish =
    trends['1h'] === 'BEARISH' &&
    trends['4h'] === 'BEARISH';

  const shortBearish =
    trends['1m'] === 'BEARISH' &&
    trends['5m'] === 'BEARISH';

  let signal = 'WAIT';
  let message = 'No confirmed multi-timeframe setup';

  if (higherBearish) {
    signal = 'SELL / EXIT WATCH';
    message = '1h and 4h trends are bearish';
  } else if (shortBearish) {
    signal = 'SELL / EXIT WATCH';
    message = 'Short-term momentum is bearish';
  } else if (shortBullish && mediumBullish && !higherBearish) {
    signal = 'EARLY BUY WATCH';
    message = '1m, 5m and 15m trends are aligned bullish';
  }

  const latest = results['1m'];

  return {
    signal,
    message,
    market,
    predictionHorizon: '15–30 minutes',
    trends,
    results,
    price: latest.price,
    entry: latest.entry,
    stopLoss: latest.stopLoss,
    target1: latest.target1,
    target2: latest.target2,
    score: latest.score,
    reasons: latest.reasons || [],
    riskWarning: market === 'FUTURES'
      ? 'Futures are high risk. Check leverage, liquidation price and funding before trading.'
      : 'Spot market analysis. No automatic order execution.',
    timeframes: TIMEFRAMES
  };
}
