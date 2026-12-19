
import { analyzeCandles } from './indicators';

export const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h'];

function getTrend(result) {
  if (!result) return 'INSUFFICIENT DATA';

  if (
    Number.isFinite(result.ema7) &&
    Number.isFinite(result.ema30) &&
    Number.isFinite(result.ema200) &&
    result.ema7 > result.ema30 &&
    result.price > result.ema200
  ) {
    return 'BULLISH';
  }

  if (
    Number.isFinite(result.ema7) &&
    Number.isFinite(result.ema30) &&
    Number.isFinite(result.ema200) &&
    result.ema7 < result.ema30 &&
    result.price < result.ema200
  ) {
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
  return TIMEFRAMES.map(timeframe => {
    if (!results[timeframe]) {
      return `${timeframe}: candle data missing`;
    }

    return `${timeframe}: ${trends[timeframe]}`;
  });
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
    trends['5m'] === 'BULLISH';

  const mediumBullish =
    trends['15m'] === 'BULLISH';

  const higherNotBearish =
    trends['1h'] !== 'BEARISH' &&
    trends['4h'] !== 'BEARISH' &&
    trends['1h'] !== 'INSUFFICIENT DATA' &&
    trends['4h'] !== 'INSUFFICIENT DATA';

  const allDataAvailable = validResults.length === 5;

  const strongBuy =
    allDataAvailable &&
    shortBullish &&
    mediumBullish &&
    higherNotBearish &&
    score >= 70;

  const earlyWatch =
    allDataAvailable &&
    !strongBuy &&
    shortBullish &&
    mediumBullish &&
    higherNotBearish &&
    score >= 55;

  const shortBearish =
    trends['1m'] === 'BEARISH' &&
    trends['5m'] === 'BEARISH';

  const higherBearish =
    trends['1h'] === 'BEARISH' &&
    trends['4h'] === 'BEARISH';

  const strongSell =
    allDataAvailable &&
    (shortBearish || higherBearish) &&
    score >= 60;

  const signal = strongBuy
    ? 'BUY'
    : strongSell
      ? 'SELL'
      : 'WAIT';

  const base = results['1m'];
  const price = base?.price || 0;
  const atr = base?.atr || 0;

  const entry = price;
  const stopLoss = atr > 0 ? price - atr * 1.5 : 0;
  const target1 = atr > 0 ? price + atr * 2 : 0;
  const target2 = atr > 0 ? price + atr * 3 : 0;

  let pumpPotential = 'NONE';

  if (earlyWatch || strongBuy) {
    pumpPotential = score >= 80
      ? 'HIGH POTENTIAL'
      : 'EARLY PUMP SETUP';
  }

  const sellReasons = [];

  if (shortBearish) {
    sellReasons.push('1m and 5m bearish trend');
  }

  if (higherBearish) {
    sellReasons.push('1h and 4h bearish trend');
  }

  if (trends['15m'] === 'BEARISH') {
    sellReasons.push('15m bearish pressure');
  }

  return {
    signal,
    strongBuy,
    strongSell,
    earlyWatch,
    pumpPotential,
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
    sellReasons,
    validTimeframes: validResults.length,
    totalTimeframes: TIMEFRAMES.length
  };
}
