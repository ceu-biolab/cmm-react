export const normalizeSpectrumPeaks = (peaks) => {
  if (!Array.isArray(peaks) || peaks.length === 0) {
    return [];
  }

  const validPeaks = peaks
    .map((peak) => ({
      mz: Number(peak?.mz ?? peak?.mzValue),
      intensity: Number(peak?.intensity),
    }))
    .filter(
      (peak) =>
        Number.isFinite(peak.mz) &&
        peak.mz > 0 &&
        Number.isFinite(peak.intensity) &&
        peak.intensity >= 0
    );

  if (!validPeaks.length) {
    return [];
  }

  const maxIntensity = validPeaks.reduce(
    (max, peak) => Math.max(max, peak.intensity),
    0
  );

  if (!maxIntensity) {
    return validPeaks.map((peak) => ({
      ...peak,
      rawIntensity: peak.intensity,
      intensity: 0,
    }));
  }

  return validPeaks.map((peak) => ({
    ...peak,
    rawIntensity: peak.intensity,
    intensity: (peak.intensity / maxIntensity) * 100,
  }));
};

export const computeMzDomain = (mzValues = [], precursorMz = null) => {
  const finiteValues = mzValues.filter((val) => Number.isFinite(val) && val >= 0);
  const parsedPrecursor = Number(precursorMz);
  if (
    precursorMz !== null &&
    precursorMz !== undefined &&
    precursorMz !== "" &&
    Number.isFinite(parsedPrecursor) &&
    parsedPrecursor > 0
  ) {
    finiteValues.push(parsedPrecursor);
  }

  if (!finiteValues.length) {
    return { minDomain: 0, maxDomain: 100 };
  }

  const minMz = Math.min(...finiteValues);
  const maxMz = Math.max(...finiteValues);
  const span = maxMz - minMz;
  const pad = span > 0 ? Math.max(span * 0.06, 1) : Math.max(minMz * 0.05, 5);

  return {
    minDomain: Math.max(0, minMz - pad),
    maxDomain: maxMz + pad,
  };
};

export const generateNiceTicks = (minValue, maxValue, desiredCount = 8) => {
  const span = maxValue - minValue;
  if (!Number.isFinite(span) || span <= 0) {
    return [minValue];
  }

  const roughStep = span / Math.max(desiredCount, 2);
  const exponent = Math.floor(Math.log10(roughStep));
  const magnitude = 10 ** exponent;
  const normalized = roughStep / magnitude;

  let niceNormalized = 1;
  if (normalized <= 1.5) niceNormalized = 1;
  else if (normalized <= 3) niceNormalized = 2;
  else if (normalized <= 7) niceNormalized = 5;
  else niceNormalized = 10;

  const step = niceNormalized * magnitude;
  const start = Math.ceil(minValue / step) * step;
  const ticks = [];

  for (let tick = start; tick <= maxValue + step * 1e-6; tick += step) {
    ticks.push(Number(tick.toFixed(6)));
    if (ticks.length > 25) break;
  }

  return ticks;
};

export const formatMzTickLabel = (value, span) => {
  if (!Number.isFinite(value)) return "";
  if (span < 2) return value.toFixed(2);
  if (span < 15) return value.toFixed(1);
  return Math.round(value).toString();
};

const isWithinMzTolerance = (mzA, mzB, tolerance, mode) => {
  const diff = Math.abs(mzA - mzB);
  const normalizedMode = String(mode || "PPM").trim().toUpperCase();

  if (normalizedMode === "MDA") {
    return diff <= tolerance / 1000;
  }

  if (normalizedMode === "DA") {
    return diff <= tolerance;
  }

  const reference = Math.max(Math.abs(mzA), Math.abs(mzB), 1e-9);
  return (diff / reference) * 1e6 <= tolerance;
};

export const computeMatchedPeakIndices = (
  experimentalPeaks = [],
  libraryPeaks = [],
  mzTolerance = null,
  mzToleranceMode = "PPM"
) => {
  const parsedTolerance = Number(mzTolerance);
  const hasTolerance =
    mzTolerance !== null &&
    mzTolerance !== undefined &&
    mzTolerance !== "" &&
    Number.isFinite(parsedTolerance) &&
    parsedTolerance > 0;

  const matchedExp = new Set();
  const matchedLib = new Set();

  if (!hasTolerance || !experimentalPeaks.length || !libraryPeaks.length) {
    return {
      enabled: false,
      matchedExp,
      matchedLib,
    };
  }

  experimentalPeaks.forEach((expPeak, expIndex) => {
    libraryPeaks.forEach((libPeak, libIndex) => {
      if (
        isWithinMzTolerance(
          expPeak.mz,
          libPeak.mz,
          parsedTolerance,
          mzToleranceMode
        )
      ) {
        matchedExp.add(expIndex);
        matchedLib.add(libIndex);
      }
    });
  });

  return {
    enabled: true,
    matchedExp,
    matchedLib,
  };
};
