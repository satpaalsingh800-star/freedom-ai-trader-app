
import { analyzeCandles } from './indicators';

export const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h'];

function getTrend(result) {
  if (!result || result.signal === 'WAIT') {
    return 'INSUFFICIENT DATA';
  }

  if (result.ema7 > result.ema30 && result.price > result.ema200) {
    return 'BULLISH';
  }

  if (result.ema7 < result.ema30 && result.price < result.ema200) {
    return 'BEARISH';
  }

  return 'SIDEWAYS';
}

function averageScore(results) {
  const valid = Object.values(results).filter(
    item => item && Number.isFinite(item.score)
  );

  if (!valid.length) return 0;

  return Math.round(
    valid.reduce((sum, item) => sum + item.score, 0) / valid.length
  );
}

function getReasons(results, trends) {
  const reasons = [];

  for (const timeframe of TIMEFRAMES) {
    const result = results[timeframe];

    if (!result) {
      reasons.push(`${timeframe}: candle data missing`);
      continue;
    }

    if (trends[timeframe] === 'BULLISH') {
      reasons.push(`${timeframe}: bullish trend`);
    } else if (trends[timeframe] === 'BEARISH') {
      reasons.push(`${timeframe}: bearish trend`);
    } else if (trends[timeframe] === 'SIDEWAYS') {
      reasons.push(`${timeframe}: sideways trend`);
    } else {
      reasons.push(`${timeframe}: insufficient data`);
    }
  }

  return reasons;
}

function getWaitReason(results, trends, score) {
  const reasons = [];

  if (score < 70) {
    reasons.push('Overall score below 70');
  }

  if (trends['1m'] !== 'BULLISH') {
    reasons.push('1m bullish confirmation missing');
  }

  if (trends['5m'] !== 'BULLISH') {
    reasons.push('5m bullish confirmation missing');
  }

  if (trends['15m'] !== 'BULLISH') {
    reasons.push('15m trend not confirmed');
  }

  if (trends['1h'] === 'BEARISH' || trends['4h'] === 'BEARISH') {
    reasons.push('Higher timeframe bearish pressure');
  }

  if (
    results['1m']?.signal !== 'BUY' ||
    results['5m']?.signal !== 'BUY'
  ) {
    reasons.push('Short-term BUY signal not confirmed');
  }

  return reasons.length ? reasons : ['Waiting for stronger confirmation'];
}

export function analyzeMultipleTimeframes(candlesByTimeframe) {
  const results = {};
  const trends = {};

  for (const timeframe of TIMEFRAMES) {
    const candles = candlesByTimeframe?.[timeframe];

    if (!Array.isArray(candles) || candles.length < 200) {
      results[timeframe] = null;
      trends[timeframe] = 'INSUFFICIENT DATA';
      continue;
    }

    try {
      results[timeframe] = analyzeCandles(candles);
      trends[timeframe] = getTrend(results[timeframe]);
    } catch (error) {
      results[timeframe] = null;
      trends[timeframe] = 'INSUFFICIENT DATA';
    }
  }

  const validResults = Object.values(results).filter(Boolean);
  const score = averageScore(results);

  const shortBullish =
    trends['1m'] === 'BULLISH' &&
    trends['5m'] === 'BULLISH' &&
    results['1m']?.signal === 'BUY' &&
    results['5m']?.signal === 'BUY';

  const mediumBullish =
    trends['15m'] === 'BULLISH';

  const higherNotBearish =
    trends['1h'] !== 'BEARISH' &&
    trends['4h'] !== 'BEARISH' &&
    trends['1h'] !== 'INSUFFICIENT DATA' &&
    trends['4h'] !== 'INSUFFICIENT DATA';

  const strongBuy =
    shortBullish &&
    mediumBullish &&
    higherNotBearish &&
    score >= 70 &&
    validResults.length === 5;

  const earlyWatch =
    !strongBuy &&
    shortBullish &&
    mediumBullish &&
    higherNotBearish &&
    score >= 55;

  const higherBearish =
    trends['1h'] === 'BEARISH' &&
    trends['4h'] === 'BEARISH';

  const shortBearish =
    trends['1m'] === 'BEARISH' &&
    trends['5m'] === 'BEARISH';

  const sellSignal = higherBearish || shortBearish;

  const signal = strongBuy
    ? 'BUY'
    : sellSignal
      ? 'SELL'
      : 'WAIT';

  const base = results['1m'];
  const price = base?.price || 0;
  const atr = base?.atr || 0;

  const entry = price;
  const stopLoss = atr > 0 ? price - atr * 1.5 : 0;
  const target1 = atr > 0 ? price + atr * 2 : 0;
  const target2 = atr > 0 ? price + atr * 3 : 0;

  const waitReasons = getWaitReason(results, trends, score);

  return {
    signal,
    strongBuy,
    earlyWatch,
    score,
    price,
    entry,
    stopLoss,
    target1,
    target2,
    atr,
    results,
    trends,
    reasons: getReasons(results, trends),
    waitReasons,
    validTimeframes: validResults.length,
    totalTimeframes: TIMEFRAMES.length
  };
}
