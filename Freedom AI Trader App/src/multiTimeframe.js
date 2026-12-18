
import { analyzeCandles } from './indicators';
import { TIMEFRAMES } from './candles';

function getTrend(result) {
  if (!result || !Number.isFinite(result.price)) {
    return 'INSUFFICIENT DATA';
  }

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
  const trends = {};

  for (const timeframe of TIMEFRAMES) {
    const candles = candleData?.[timeframe];

    if (!Array.isArray(candles) || candles.length < 200) {
      return {
        signal: 'WAIT',
        strongBuy: false,
        score: 0,
        message: `Insufficient ${timeframe} candle data`,
        results,
        trends,
        missingTimeframes: [timeframe],
        market: 'SPOT',
        riskWarning: 'Insufficient market data. No trade signal.'
      };
    }

    const result = analyzeCandles(candles);

    if (!Number.isFinite(result.price)) {
      return {
        signal: 'WAIT',
        strongBuy: false,
        score: 0,
        message: `Unable to analyze ${timeframe}`,
        results,
        trends
      };
    }

    results[timeframe] = result;
    trends[timeframe] = getTrend(result);
  }

  const shortBullish =
    trends['1m'] === 'BULLISH' &&
    trends['5m'] === 'BULLISH';

  const mediumBullish =
    trends['15m'] === 'BULLISH';

  const higherBullish =
    trends['1h'] === 'BULLISH' &&
    trends['4h'] === 'BULLISH';

  const shortBearish =
    trends['1m'] === 'BEARISH' &&
    trends['5m'] === 'BEARISH';

  const higherBearish =
    trends['1h'] === 'BEARISH' &&
    trends['4h'] === 'BEARISH';

  const latest = results['1m'];
  const scoreValues = TIMEFRAMES.map(tf => results[tf].score);
  const averageScore = Math.round(
    scoreValues.reduce((sum, value) => sum + value, 0) /
    scoreValues.length
  );

  let signal = 'WAIT';
  let strongBuy = false;
  let message = 'No confirmed multi-timeframe setup';

  if (higherBearish || shortBearish) {
    signal = 'SELL';
    message = 'Bearish momentum detected. Review exit risk.';
  } else if (
    shortBullish &&
    mediumBullish &&
    higherBullish &&
    results['1m'].signal === 'BUY' &&
    results['5m'].signal === 'BUY' &&
    results['15m'].signal === 'BUY' &&
    averageScore >= 75
  ) {
    signal = 'BUY';
    strongBuy = true;
    message = 'All five timeframes show bullish alignment.';
  } else {
    message = 'Wait for stronger trend confirmation.';
  }

  const atr = latest.atr || 0;
  const price = latest.price;

  return {
    signal,
    strongBuy,
    message,
    market: 'SPOT',
    predictionHorizon: '15–30 minutes',
    score: averageScore,
    price,
    entry: price,
    stopLoss: price - atr * 1.5,
    target1: price + atr * 2,
    target2: price + atr * 3,
    reasons: latest.reasons || [],
    trends,
    results,
    timeframes: TIMEFRAMES,
    riskWarning:
      'Spot analysis only. Signals are estimates, not guaranteed pump predictions. No automatic orders are placed.'
  };
}
