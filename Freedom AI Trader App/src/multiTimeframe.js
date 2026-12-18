
import { analyzeCandles } from './indicators';
import { TIMEFRAMES } from './candles';

function getTrend(result) {
  if (
    !result ||
    !Number.isFinite(Number(result.ema7)) ||
    !Number.isFinite(Number(result.ema30)) ||
    !Number.isFinite(Number(result.ema200)) ||
    !Number.isFinite(Number(result.price))
  ) {
    return 'INSUFFICIENT DATA';
  }

  const ema7 = Number(result.ema7);
  const ema30 = Number(result.ema30);
  const ema200 = Number(result.ema200);
  const price = Number(result.price);

  if (ema7 > ema30 && price > ema200) {
    return 'BULLISH';
  }

  if (ema7 < ema30 && price < ema200) {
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
        message: `Insufficient ${timeframe} candle data`,
        score: 0,
        results,
        trends,
        missingTimeframes: [timeframe],
        market: 'SPOT',
        riskWarning: 'Insufficient market data. No trade signal.'
      };
    }

    const result = analyzeCandles(candles);

    if (!result || !Number.isFinite(Number(result.price))) {
      return {
        signal: 'WAIT',
        message: `Unable to analyze ${timeframe} candles`,
        score: 0,
        results,
        trends,
        market: 'SPOT',
        riskWarning: 'Analysis data is incomplete.'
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

  let signal = 'WAIT';
  let message = 'No confirmed multi-timeframe setup';

  if (higherBearish || shortBearish) {
    signal = 'SELL';
    message = 'Bearish momentum detected. Review exit risk.';
  } else if (
    shortBullish &&
    mediumBullish &&
    higherBullish &&
    Number(latest.score || 0) >= 75
  ) {
    signal = 'BUY';
    message = 'All five timeframes show bullish alignment.';
  } else if (
    shortBullish &&
    mediumBullish &&
    trends['1h'] !== 'BEARISH' &&
    trends['4h'] !== 'BEARISH'
  ) {
    signal = 'BUY';
    message = 'Short and medium timeframes show bullish alignment. Higher timeframe confirmation is developing.';
  } else {
    message = 'Wait for stronger trend confirmation.';
  }

  return {
    signal,
    message,
    market: 'SPOT',
    predictionHorizon: '15–30 minutes',
    score: Number(latest.score || 0),
    price: latest.price,
    entry: latest.entry,
    stopLoss: latest.stopLoss,
    target1: latest.target1,
    target2: latest.target2,
    reasons: latest.reasons || [],
    trends,
    results,
    timeframes: TIMEFRAMES,
    riskWarning:
      'Spot analysis only. Signals are estimates, not guaranteed pump predictions. No automatic orders are placed.'
  };
}
