
const MIN_CANDLES = 200;

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function emaSeries(values, period) {
  if (values.length < period) return [];

  const multiplier = 2 / (period + 1);
  const result = [];

  let current = average(values.slice(0, period));
  result[period - 1] = current;

  for (let i = period; i < values.length; i++) {
    current = values[i] * multiplier + current * (1 - multiplier);
    result[i] = current;
  }

  return result;
}

function calculateRSI(values, period = 14) {
  if (values.length <= period) return 50;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];

    if (change > 0) gains += change;
    else losses += Math.abs(change);
  }

  let averageGain = gains / period;
  let averageLoss = losses / period;

  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];

    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    averageGain =
      (averageGain * (period - 1) + gain) / period;

    averageLoss =
      (averageLoss * (period - 1) + loss) / period;
  }

  if (averageLoss === 0) return 100;
  if (averageGain === 0) return 0;

  const rs = averageGain / averageLoss;
  return 100 - 100 / (1 + rs);
}

function calculateMACD(values) {
  const fast = emaSeries(values, 12);
  const slow = emaSeries(values, 26);

  if (!fast.length || !slow.length) {
    return { macd: 0, signal: 0, histogram: 0 };
  }

  const macdValues = [];

  for (let i = 0; i < values.length; i++) {
    if (Number.isFinite(fast[i]) && Number.isFinite(slow[i])) {
      macdValues.push({
        index: i,
        value: fast[i] - slow[i]
      });
    }
  }

  const signalValues = emaSeries(
    macdValues.map(item => item.value),
    9
  );

  const lastMACD = macdValues[macdValues.length - 1].value;
  const lastSignal = signalValues[signalValues.length - 1];

  return {
    macd: lastMACD,
    signal: lastSignal,
    histogram: lastMACD - lastSignal
  };
}

function calculateATR(candles, period = 14) {
  if (candles.length < period + 1) return 0;

  const trueRanges = [];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    const range1 = current.high - current.low;
    const range2 = Math.abs(current.high - previous.close);
    const range3 = Math.abs(current.low - previous.close);

    trueRanges.push(
      Math.max(range1, range2, range3)
    );
  }

  return average(trueRanges.slice(-period));
}

function calculateBollinger(values, period = 20) {
  const recent = values.slice(-period);
  const middle = average(recent);

  const variance = average(
    recent.map(value => Math.pow(value - middle, 2))
  );

  const deviation = Math.sqrt(variance);

  return {
    upper: middle + deviation * 2,
    middle,
    lower: middle - deviation * 2
  };
}

function calculateSupertrend(candles, period = 10, multiplier = 3) {
  if (candles.length < period + 1) {
    return { value: 0, direction: 'NEUTRAL' };
  }

  const atr = calculateATR(candles, period);

  if (!Number.isFinite(atr) || atr <= 0) {
    return { value: 0, direction: 'NEUTRAL' };
  }

  let upperBand = 0;
  let lowerBand = 0;
  let direction = 'BULLISH';
  let supertrend = 0;

  for (let i = period; i < candles.length; i++) {
    const candle = candles[i];
    const previous = candles[i - 1];

    const middle = (candle.high + candle.low) / 2;
    const basicUpper = middle + multiplier * atr;
    const basicLower = middle - multiplier * atr;

    if (i === period) {
      upperBand = basicUpper;
      lowerBand = basicLower;
      direction =
        candle.close >= middle ? 'BULLISH' : 'BEARISH';
    } else {
      upperBand =
        basicUpper < upperBand || previous.close > upperBand
          ? basicUpper
          : upperBand;

      lowerBand =
        basicLower > lowerBand || previous.close < lowerBand
          ? basicLower
          : lowerBand;

      if (direction === 'BULLISH') {
        if (candle.close < lowerBand) {
          direction = 'BEARISH';
        }
      } else if (candle.close > upperBand) {
        direction = 'BULLISH';
      }
    }

    supertrend =
      direction === 'BULLISH' ? lowerBand : upperBand;
  }

  return {
    value: supertrend,
    direction
  };
}

function calculateVolumeRatio(candles, period = 20) {
  if (candles.length < period + 1) return 0;

  const previousVolumes = candles
    .slice(-(period + 1), -1)
    .map(candle => candle.volume);

  const averageVolume = average(previousVolumes);
  const currentVolume = candles[candles.length - 1].volume;

  if (averageVolume <= 0) return 0;

  return currentVolume / averageVolume;
}

function calculateBreakout(candles, period = 20) {
  if (candles.length < period + 1) {
    return {
      bullish: false,
      bearish: false
    };
  }

  const previous = candles.slice(-(period + 1), -1);

  const highest = Math.max(...previous.map(c => c.high));
  const lowest = Math.min(...previous.map(c => c.low));

  const current = candles[candles.length - 1];

  return {
    bullish: current.close > highest,
    bearish: current.close < lowest
  };
}

export function analyzeCandles(candles) {
  if (!Array.isArray(candles) || candles.length < MIN_CANDLES) {
    return {
      signal: 'WAIT',
      score: 0,
      message: 'Insufficient candle data'
    };
  }

  const validCandles = candles.filter(candle =>
    Number.isFinite(Number(candle.open)) &&
    Number.isFinite(Number(candle.high)) &&
    Number.isFinite(Number(candle.low)) &&
    Number.isFinite(Number(candle.close)) &&
    Number.isFinite(Number(candle.volume)) &&
    Number(candle.close) > 0 &&
    Number(candle.high) >= Number(candle.low)
  ).map(candle => ({
    open: Number(candle.open),
    high: Number(candle.high),
    low: Number(candle.low),
    close: Number(candle.close),
    volume: Number(candle.volume)
  }));

  if (validCandles.length < MIN_CANDLES) {
    return {
      signal: 'WAIT',
      score: 0,
      message: 'Invalid or insufficient candle data'
    };
  }

  const closes = validCandles.map(candle => candle.close);
  const current = validCandles[validCandles.length - 1];

  const ema7Series = emaSeries(closes, 7);
  const ema30Series = emaSeries(closes, 30);
  const ema200Series = emaSeries(closes, 200);

  const ema7 = ema7Series[ema7Series.length - 1];
  const ema30 = ema30Series[ema30Series.length - 1];
  const ema200 = ema200Series[ema200Series.length - 1];

  const price = current.close;
  const rsi = calculateRSI(closes);
  const macd = calculateMACD(closes);
  const atr = calculateATR(validCandles);
  const bollinger = calculateBollinger(closes);
  const supertrend = calculateSupertrend(validCandles);
  const volumeRatio = calculateVolumeRatio(validCandles);
  const breakout = calculateBreakout(validCandles);

  let bullishPoints = 0;
  let bearishPoints = 0;

  const reasons = [];

  // EMA trend
  if (ema7 > ema30) {
    bullishPoints++;
    reasons.push('EMA 7 is above EMA 30');
  } else if (ema7 < ema30) {
    bearishPoints++;
    reasons.push('EMA 7 is below EMA 30');
  }

  // Long-term trend
  if (price > ema200) {
    bullishPoints++;
    reasons.push('Price is above EMA 200');
  } else if (price < ema200) {
    bearishPoints++;
    reasons.push('Price is below EMA 200');
  }

  // RSI momentum
  if (rsi >= 50 && rsi <= 70) {
    bullishPoints++;
    reasons.push('RSI shows positive momentum');
  } else if (rsi < 45) {
    bearishPoints++;
    reasons.push('RSI shows weak momentum');
  }

  // MACD
  if (macd.histogram > 0 && macd.macd > macd.signal) {
    bullishPoints++;
    reasons.push('MACD bullish momentum');
  } else if (macd.histogram < 0 && macd.macd < macd.signal) {
    bearishPoints++;
    reasons.push('MACD bearish momentum');
  }

  // Supertrend
  if (supertrend.direction === 'BULLISH') {
    bullishPoints++;
    reasons.push('Supertrend is bullish');
  } else if (supertrend.direction === 'BEARISH') {
    bearishPoints++;
    reasons.push('Supertrend is bearish');
  }

  // Volume confirmation
  if (volumeRatio >= 1.2 && current.close > current.open) {
    bullishPoints++;
    reasons.push('Buying volume is above average');
  } else if (volumeRatio >= 1.2 && current.close < current.open) {
    bearishPoints++;
    reasons.push('Selling volume is above average');
  }

  // Bollinger position
  if (price > bollinger.middle && price < bollinger.upper) {
    bullishPoints++;
    reasons.push('Price is in upper half of Bollinger Bands');
  } else if (price < bollinger.middle && price > bollinger.lower) {
    bearishPoints++;
    reasons.push('Price is in lower half of Bollinger Bands');
  }

  // Recent breakout
  if (breakout.bullish) {
    bullishPoints++;
    reasons.push('Price broke above recent high');
  } else if (breakout.bearish) {
    bearishPoints++;
    reasons.push('Price broke below recent low');
  }

  const score = Math.round(
    (bullishPoints / 8) * 100
  );

  let signal = 'WAIT';

  if (bullishPoints >= 6 && rsi < 75) {
    signal = 'BUY';
  } else if (bearishPoints >= 6 || rsi >= 80) {
    signal = 'SELL';
  }

  const entry = price;
  const stopLoss = atr > 0 ? price - atr * 1.5 : null;
  const target1 = atr > 0 ? price + atr * 2 : null;
  const target2 = atr > 0 ? price + atr * 3 : null;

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
    macd: macd.macd,
    macdSignal: macd.signal,
    macdHistogram: macd.histogram,
    atr,
    bollinger,
    supertrend: supertrend.value,
    supertrendDirection: supertrend.direction,
    volumeRatio,
    bullishPoints,
    bearishPoints,
    reasons,
    message:
      signal === 'BUY'
        ? 'Bullish indicator confirmation detected'
        : signal === 'SELL'
          ? 'Bearish indicator confirmation detected'
          : 'No strong confirmation. Wait for a clearer setup.'
  };
}
