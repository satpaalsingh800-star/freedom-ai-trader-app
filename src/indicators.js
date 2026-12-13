
const average = (values) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

function emaSeries(values, period) {
  if (values.length < period) return [];

  const result = [];
  let current = average(values.slice(0, period));
  const multiplier = 2 / (period + 1);

  result.push(current);

  for (let i = period; i < values.length; i++) {
    current = (values[i] - current) * multiplier + current;
    result.push(current);
  }

  return result;
}

function rsi(values, period = 14) {
  if (values.length <= period) return null;

  let gain = 0;
  let loss = 0;

  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    gain += Math.max(change, 0);
    loss += Math.max(-change, 0);
  }

  let avgGain = gain / period;
  let avgLoss = loss / period;

  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];

    avgGain = (avgGain * (period - 1) +
      Math.max(change, 0)) / period;

    avgLoss = (avgLoss * (period - 1) +
      Math.max(-change, 0)) / period;
  }

  if (avgLoss === 0) return 100;

  return 100 - 100 / (1 + avgGain / avgLoss);
}

function calculateMACD(values) {
  if (values.length < 35) return null;

  const fast = emaSeries(values, 12);
  const slow = emaSeries(values, 26);

  const macdLine = fast
    .slice(fast.length - slow.length)
    .map((value, i) => value - slow[i]);

  const signalLine = emaSeries(macdLine, 9);

  if (!signalLine.length) return null;

  const line = macdLine[macdLine.length - 1];
  const signal = signalLine[signalLine.length - 1];

  return {
    line,
    signal,
    histogram: line - signal
  };
}

function calculateATR(candles, period = 14) {
  if (candles.length <= period) return null;

  const ranges = candles.map((c, i) => {
    if (i === 0) return c.high - c.low;

    const previous = candles[i - 1].close;

    return Math.max(
      c.high - c.low,
      Math.abs(c.high - previous),
      Math.abs(c.low - previous)
    );
  });

  let atr = average(ranges.slice(1, period + 1));

  for (let i = period + 1; i < ranges.length; i++) {
    atr = (atr * (period - 1) + ranges[i]) / period;
  }

  return atr;
}

function calculateBollinger(values, period = 20) {
  if (values.length < period) return null;

  const recent = values.slice(-period);
  const middle = average(recent);

  const variance = average(
    recent.map(value => Math.pow(value - middle, 2))
  );

  const deviation = Math.sqrt(variance);

  return {
    upper: middle + 2 * deviation,
    middle,
    lower: middle - 2 * deviation
  };
}

function calculateSupertrend(candles, period = 10, multiplier = 3) {
  if (candles.length < period + 2) return null;

  let atr = calculateATR(candles, period);
  if (!atr) return null;

  let upper = 0;
  let lower = 0;
  let direction = 1;

  for (let i = period; i < candles.length; i++) {
    const candle = candles[i];
    const middle = (candle.high + candle.low) / 2;

    const basicUpper = middle + multiplier * atr;
    const basicLower = middle - multiplier * atr;

    if (i === period) {
      upper = basicUpper;
      lower = basicLower;
      continue;
    }

    const previousClose = candles[i - 1].close;

    upper = basicUpper < upper || previousClose > upper
      ? basicUpper : upper;

    lower = basicLower > lower || previousClose < lower
      ? basicLower : lower;

    if (direction === 1 && candle.close < lower) {
      direction = -1;
    } else if (direction === -1 && candle.close > upper) {
      direction = 1;
    }
  }

  return {
    direction: direction === 1 ? 'BULLISH' : 'BEARISH',
    value: direction === 1 ? lower : upper
  };
}

export function analyzeCandles(candles) {
  if (!Array.isArray(candles) || candles.length < 200) {
    return {
      signal: 'WAIT',
      message: '200 candles required',
      score: 0
    };
  }

  const clean = candles.map(c => ({
    open: Number(c.open),
    high: Number(c.high),
    low: Number(c.low),
    close: Number(c.close),
    volume: Number(c.volume)
  }));

  const valid = clean.every(c =>
    Number.isFinite(c.open) &&
    Number.isFinite(c.high) &&
    Number.isFinite(c.low) &&
    Number.isFinite(c.close) &&
    Number.isFinite(c.volume) &&
    c.close > 0 &&
    c.high >= c.low &&
    c.volume >= 0
  );

  if (!valid) {
    return { signal: 'WAIT', message: 'Invalid candle data', score: 0 };
  }

  const closes = clean.map(c => c.close);
  const last = clean[clean.length - 1];

  const e7 = emaSeries(closes, 7);
  const e30 = emaSeries(closes, 30);
  const e200 = emaSeries(closes, 200);

  const ema7 = e7[e7.length - 1];
  const ema30 = e30[e30.length - 1];
  const ema200 = e200[e200.length - 1];

  const rsiValue = rsi(closes);
  const macd = calculateMACD(closes);
  const bands = calculateBollinger(closes);
  const atr = calculateATR(clean);
  const trend = calculateSupertrend(clean);

  const recentVolume = average(clean.slice(-5).map(c => c.volume));
  const previousVolume = average(clean.slice(-25, -5).map(c => c.volume));

  const volumeRatio = previousVolume > 0
    ? recentVolume / previousVolume
    : 0;

  const recentHigh = Math.max(...clean.slice(-20, -1).map(c => c.high));

  let score = 0;
  const reasons = [];

  if (ema7 > ema30) {
    score++;
    reasons.push('EMA bullish');
  }

  if (ema30 > ema200) {
    score++;
    reasons.push('Long trend bullish');
  }

  if (last.close > ema200) score++;

  if (rsiValue >= 50 && rsiValue < 70) {
    score++;
    reasons.push('RSI momentum positive');
  }

  if (macd && macd.histogram > 0) {
    score++;
    reasons.push('MACD bullish');
  }

  if (volumeRatio >= 1.5) {
    score++;
    reasons.push('Volume rising');
  }

  if (last.close > recentHigh) {
    score++;
    reasons.push('Recent high breakout');
  }

  if (trend && trend.direction === 'BULLISH') {
    score++;
    reasons.push('Supertrend bullish');
  }

  let signal = 'HOLD';

  if (score >= 6 && rsiValue < 75) {
    signal = 'EARLY BUY WATCH';
  } else if (score <= 2 || rsiValue >= 80) {
    signal = 'EXIT / SELL WATCH';
  }

  const stopLoss = atr ? last.close - atr * 1.5 : null;
  const target1 = atr ? last.close + atr * 2 : null;
  const target2 = atr ? last.close + atr * 3 : null;

  return {
    signal,
    score,
    maximumScore: 8,
    price: last.close,
    rsi: rsiValue,
    ema7,
    ema30,
    ema200,
    macd,
    volumeRatio,
    bollinger: bands,
    supertrend: trend,
    atr,
    entry: last.close,
    stopLoss,
    target1,
    target2,
    reasons,
    predictionHorizon: '15–30 minutes',
    message: 'Probability-based setup, not a guaranteed prediction'
  };
}
