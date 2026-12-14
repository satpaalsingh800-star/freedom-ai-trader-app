
import { analyzeCandles } from './indicators';

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h'];

function getTrend(result) {
  if (!result || result.signal === 'WAIT') return 'INSUFFICIENT DATA';

  if (
    result.ema7 > result.ema30 &&
    result.price > result.ema200
  ) {
    return 'BULLISH';
  }

  if (
    result.ema7 < result.ema30 &&
    result.price < result.ema200
  ) {
    return 'BEARISH';
  }

  return 'SIDEWAYS';
}

export function analyzeMultipleTimeframes(candleData) {
  const results = {};

  for (const timeframe of TIMEFRAMES) {
    const candles = candleData?.[timeframe];

    results[timeframe] = analyzeCandles(candles || []);
  }

  const trends = {};

  for (const timeframe of TIMEFRAMES) {
    trends[timeframe] = getTrend(results[timeframe]);
  }

  const missing = TIMEFRAMES.filter(
    timeframe => results[timeframe].signal === 'WAIT'
  );

  if (missing.length > 0) {
    return {
      signal: 'WAIT',
      message: 'Waiting for sufficient candle data',
      missingTimeframes: missing,
      results,
      trends
    };
  }

  const shortTermBullish =
    results['1m'].signal === 'EARLY BUY WATCH' &&
    results['5m'].signal === 'EARLY BUY WATCH';

  const fifteenMinuteConfirm =
    trends['15m'] === 'BULLISH';

  const higherTimeframesBearish =
    trends['1h'] === 'BEARISH' &&
    trends['4h'] === 'BEARISH';

  let signal = 'WAIT';
  let message = 'No strong multi-timeframe setup';

  if (
    shortTermBullish &&
    fifteenMinuteConfirm &&
    !higherTimeframesBearish
  ) {
    signal = 'EARLY BUY WATCH';
    message = 'Short-term momentum and 15m trend aligned';
  } else if (
    trends['1h'] === 'BEARISH' &&
    trends['4h'] === 'BEARISH'
  ) {
    signal = 'HIGHER TIMEFRAME BEARISH';
    message = '1h and 4h trends are bearish';
  } else if (
    trends['1m'] === 'BEARISH' &&
    trends['5m'] === 'BEARISH'
  ) {
    signal = 'SELL / EXIT WATCH';
    message = 'Short-term momentum is bearish';
  }

  return {
    signal,
    message,
    predictionHorizon: '15–30 minutes',
    spot: {
      signal,
      message
    },
    futures: {
      signal,
      message,
      leverageWarning:
        'Use separate leverage and liquidation risk checks before any futures trade'
    },
    trends,
    results,
    timeframes: TIMEFRAMES
  };
}
