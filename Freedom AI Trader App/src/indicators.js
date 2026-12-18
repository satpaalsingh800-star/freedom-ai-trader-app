
const MIN_CANDLES = 200;

const average = values =>
  values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0;

function emaSeries(values, period) {
  if (values.length < period) return [];

  const multiplier = 2 / (period + 1);
  const result = new Array(values.length).fill(null);

  let current = average(values.slice(0, period));
  result[period - 1] = current;

  for (let i = period; i < values.length; i++) {
    current = values[i] * multiplier +
      current * (1 - multiplier);
    result[i] = current;
  }

  return result;
}

function calculateRSI(values, period = 14) {
  if (values.length <= period) return 50;

  let gain = 0;
  let loss = 0;

  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    if (change >= 0) gain += change;
    else loss -= change;
  }

  let avgGain = gain / period;
  let avgLoss = loss / period;

  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(change, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-change, 0)) / period;
  }

  if (avgLoss === 0) return 100;

  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calculateMACD(values) {
  const fast = emaSeries(values, 12);
  const slow = emaSeries(values, 26);

  const macd = [];
  const validMacd = [];

  for (let i = 0; i < values.length; i++) {
    if (fast[i] == null || slow[i] == null) {
      macd.push(null);
    } else {
      const value = fast[i] - slow[i];
      macd.push(value);
      validMacd.push(value);
    }
  }

  const signalSeries = emaSeries(validMacd, 9);
  const signal = signalSeries[signalSeries.length - 1] ?? 0;
  const line = validMacd[validMacd.length - 1] ?? 0;

  return {
    line,
    signal,
    histogram: line - signal,
    bullish: line > signal && line > 0,
    bearish: line < signal && line < 0
  };
}

function calculateATR(candles, period = 14) {
  if (candles.length < period + 1) return 0;

  const trs = [];

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const previousClose = candles[i - 1].close;

    trs.push(Math.max(
      c.high - c.low,
      Math.abs(c.high - previousClose),
      Math.abs(c.low - previousClose)
    ));
  }

  let atr = average(trs.slice(0, period));

  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }

  return atr;
}

function calculateBollinger(values, period = 20) {
  const slice = values.slice(-period);
  const middle = average(slice);

  const variance = average(
    slice.map(value => (value - middle) ** 2)
  );

  const deviation = Math.sqrt(variance);

  return {
    middle,
    upper: middle + 2 * deviation,
    lower: middle - 2 * deviation
  };
}

function calculateSupertrend(candles, period = 10, multiplier = 3) {
  if (candles.length < period + 2) {
    return { direction: 'NEUTRAL', value: 0 };
  }

  const trs = [];

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const previous = candles[i - 1].close;

    trs.push(Math.max(
      c.high - c.low,
      Math.abs(c.high - previous),
      Math.abs(c.low - previous)
    ));
  }

  let atr = average(trs.slice(0, period));
  let upperBand = 0;
  let lowerBand = 0;
  let direction = 1;
  let supertrend = 0;

  for (let i = period; i < candles.length; i++) {
    if (i > period) {
      atr = (atr * (period - 1) + trs[i - 1]) / period;
    }

    const candle = candles[i];
    const middle = (candle.high + candle.low) / 2;

    const basicUpper = middle + multiplier * atr;
    const basicLower = middle - multiplier * atr;

    if (i === period) {
      upperBand = basicUpper;
      lowerBand = basicLower;
    } else {
      const previousClose = candles[i - 1].close;
      upperBand = basicUpper < upperBand || previousClose > upperBand
        ? basicUpper
        : upperBand;

      lowerBand = basicLower > lowerBand || previousClose < lowerBand
        ? basicLower
        : lowerBand;
    }

    if (direction === 1 && candle.close < lowerBand) {
      direction = -1;
    } else if (direction === -1 && candle.close > upperBand) {
      direction = 1;
    }

    supertrend = direction === 1 ? lowerBand : upperBand;
  }

  return {
    direction: direction === 1 ? 'BULLISH' : 'BEARISH',
    value: supertrend
  };
}

function calculateVolumeRatio(candles) {
  const current = candles[candles.length - 1];
  const previous = candles.slice(-21, -1);
  const averageVolume = average(previous.map(c => c.volume));

  if (!averageVolume) return 0;
  return current.volume / averageVolume;
}

function isBreakout(candles) {
  const current = candles[candles.length - 1];
  const previous = candles.slice(-21, -1);

  if (previous.length < 20) return false;

  const previousHigh = Math.max(...previous.map(c => c.high));
  return current.close > previousHigh;
}

export function analyzeCandles(input) {
  if (!Array.isArray(input)) {
    return { signal: 'WAIT', score: 0, reasons: [] };
  }

  const candles = input.filter(c =>
    c &&
    Number.isFinite(Number(c.open)) &&
    Number.isFinite(Number(c.high)) &&
    Number.isFinite(Number(c.low)) &&
    Number.isFinite(Number(c.close)) &&
    Number.isFinite(Number(c.volume)) &&
    Number(c.close) > 0 &&
    Number(c.high) >= Number(c.low)
  );

  if (candles.length < MIN_CANDLES) {
    return {
      signal: 'WAIT',
      score: 0,
      message: 'Insufficient candle history',
      reasons: []
    };
  }

  const closes = candles.map(c => Number(c.close));
  const price = closes[closes.length - 1];

  const ema7Series = emaSeries(closes, 7);
  const ema30Series = emaSeries(closes, 30);
  const ema200Series = emaSeries(closes, 200);

  const ema7 = ema7Series[ema7Series.length - 1];
  const ema30 = ema30Series[ema30Series.length - 1];
  const ema200 = ema200Series[ema200Series.length - 1];

  const rsi = calculateRSI(closes);
  const macd = calculateMACD(closes);
  const atr = calculateATR(candles);
  const bands = calculateBollinger(closes);
  const supertrend = calculateSupertrend(candles);
  const volumeRatio = calculateVolumeRatio(candles);
  const breakout = isBreakout(candles);

  const bullish = [];
  const bearish = [];

  if (ema7 > ema30) bullish.push('EMA 7 above EMA 30');
  if (ema7 < ema30) bearish.push('EMA 7 below EMA 30');

  if (price > ema200) bullish.push('Price above EMA 200');
  if (price < ema200) bearish.push('Price below EMA 200');

  if (rsi >= 52 && rsi <= 70) bullish.push('RSI bullish');
  if (rsi < 45) bearish.push('RSI weak');
  if (rsi >= 80) bearish.push('RSI overbought');

  if (macd.bullish) bullish.push('MACD bullish');
  if (macd.bearish) bearish.push('MACD bearish');

  if (supertrend.direction === 'BULLISH') {
    bullish.push('Supertrend bullish');
  } else {
    bearish.push('Supertrend bearish');
  }

  if (volumeRatio >= 1.2 &&
      candles[candles.length - 1].close >
      candles[candles.length - 1].open) {
    bullish.push('Volume expansion');
  }

  if (volumeRatio >= 1.2 &&
      candles[candles.length - 1].close <
      candles[candles.length - 1].open) {
    bearish.push('Selling volume expansion');
  }

  if (price > bands.middle && price < bands.upper) {
    bullish.push('Above Bollinger middle');
  }

  if (price < bands.middle && price > bands.lower) {
    bearish.push('Below Bollinger middle');
  }

  if (breakout) bullish.push('20-candle high breakout');

  const score = Math.round((bullish.length / 8) * 100);

  let signal = 'WAIT';

  if (
    bullish.length >= 6 &&
    bearish.length <= 2 &&
    rsi < 75 &&
    price > ema200
  ) {
    signal = 'BUY';
  } else if (
    bearish.length >= 5 ||
    (rsi >= 80 && bearish.length >= 2)
  ) {
    signal = 'SELL';
  }

  const entry = price;
  const stopLoss = price - atr * 1.5;
  const target1 = price + atr * 2;
  const target2 = price + atr * 3;

  return {
    signal,
    score,
    price,
    entry,
    stopLoss,
    target1,
    target2,
    ema7,
    ema30,
    ema200,
    rsi,
    macd,
    atr,
    bands,
    supertrend,
    volumeRatio,
    breakout,
    bullishPoints: bullish.length,
    bearishPoints: bearish.length,
    reasons: [...bullish, ...bearish],
    message: signal === 'BUY'
      ? 'Bullish setup detected'
      : signal === 'SELL'
        ? 'Bearish momentum detected. Review exit risk.'
        : 'Wait for stronger confirmation.'
  };
}
