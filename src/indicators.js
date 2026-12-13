
// FREEDOM AI TRADER - Technical Analysis Engine

function ema(values, period) {
  if (values.length < period) return null;

  const multiplier = 2 / (period + 1);
  let result = values.slice(0, period)
    .reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < values.length; i++) {
    result = (values[i] - result) * multiplier + result;
  }

  return result;
}

function rsi(values, period = 14) {
  if (values.length <= period) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];

    avgGain = (avgGain * (period - 1) + Math.max(change, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-change, 0)) / period;
  }

  if (avgLoss === 0) return 100;

  return 100 - (100 / (1 + avgGain / avgLoss));
}

function macd(values) {
  if (values.length < 35) return null;

  const fast = ema(values, 12);
  const slow = ema(values, 26);

  return {
    line: fast - slow,
    signal: null
  };
}

function bollinger(values, period = 20) {
  if (values.length < period) return null;

  const recent = values.slice(-period);
  const middle = recent.reduce((a, b) => a + b, 0) / period;

  const variance = recent.reduce(
    (sum, value) => sum + Math.pow(value - middle, 2), 0
  ) / period;

  const deviation = Math.sqrt(variance);

  return {
    upper: middle + 2 * deviation,
    middle,
    lower: middle - 2 * deviation
  };
}

function supertrend(candles, period = 10, multiplier = 3) {
  if (candles.length < period + 1) return null;

  const ranges = candles.map((c, i) => {
    if (i === 0) return c.high - c.low;

    const previous = candles[i - 1].close;

    return Math.max(
      c.high - c.low,
      Math.abs(c.high - previous),
      Math.abs(c.low - previous)
    );
  });

  let atr = ranges.slice(0, period)
    .reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < ranges.length; i++) {
    atr = ((atr * (period - 1)) + ranges[i]) / period;
  }

  const last = candles[candles.length - 1];
  const middle = (last.high + last.low) / 2;
  const upper = middle + multiplier * atr;
  const lower = middle - multiplier * atr;

  return {
    upper,
    lower,
    direction: last.close >= lower ? 'BULLISH' : 'BEARISH'
  };
}

export function analyzeCandles(candles) {
  if (!Array.isArray(candles) || candles.length < 200) {
    return {
      signal: 'WAIT',
      message: 'At least 200 candles required',
      score: 0
    };
  }

  const closes = candles.map(c => Number(c.close));
  const last = closes[closes.length - 1];

  if (closes.some(v => !Number.isFinite(v) || v <= 0)) {
    return {
      signal: 'WAIT',
      message: 'Invalid candle data',
      score: 0
    };
  }

  const ema7 = ema(closes, 7);
  const ema30 = ema(closes, 30);
  const ema200 = ema(closes, 200);
  const rsi14 = rsi(closes, 14);
  const macdData = macd(closes);
  const bands = bollinger(closes);
  const trend = supertrend(candles);

  let score = 0;

  if (ema7 > ema30) score++;
  if (ema30 > ema200) score++;
  if (last > ema200) score++;
  if (rsi14 > 50 && rsi14 < 70) score++;
  if (macdData && macdData.line > 0) score++;
  if (bands && last > bands.middle) score++;
  if (trend && trend.direction === 'BULLISH') score++;

  let signal = 'HOLD';

  if (score >= 5 && rsi14 < 70) signal = 'BUY';
  if (score <= 2 || rsi14 >= 75) signal = 'SELL';

  return {
    signal,
    score,
    price: last,
    ema7,
    ema30,
    ema200,
    rsi: rsi14,
    macd: macdData,
    bollinger: bands,
    supertrend: trend,
    message: 'Indicator-based analysis, not a guaranteed prediction'
  };
}
