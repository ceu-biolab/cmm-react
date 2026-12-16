import { parseFlexibleNumber } from "./numberParsing";
import { MZ_TOLERANCE_MODE_OPTIONS } from "./searchOptions";

export const DEFAULT_MAX_TOLERANCE_BY_MODE = {
  ppm: 100,
  mda: 100,
  da: 0.1,
  percentage: 100,
};

export const normalizeToleranceUnitOption = (option) => {
  if (option && typeof option === "object") {
    const value = String(option.value ?? "");
    return {
      value,
      label: String(option.label ?? value),
    };
  }
  const value = String(option ?? "");
  return {
    value,
    label: value,
  };
};

export const resolveMaxToleranceForMode = (mode, maxByMode = {}) => {
  const normalizedMode = String(mode || "").trim().toLowerCase();
  const normalizedOverrides = Object.entries(maxByMode || {}).reduce(
    (acc, [key, value]) => {
      acc[String(key).trim().toLowerCase()] = value;
      return acc;
    },
    {}
  );

  if (Object.hasOwn(normalizedOverrides, normalizedMode)) {
    return normalizedOverrides[normalizedMode];
  }

  if (Object.hasOwn(DEFAULT_MAX_TOLERANCE_BY_MODE, normalizedMode)) {
    return DEFAULT_MAX_TOLERANCE_BY_MODE[normalizedMode];
  }

  return null;
};

export const validateToleranceValue = (
  rawValue,
  mode,
  {
    maxByMode = {},
    required = true,
    unitOptions = MZ_TOLERANCE_MODE_OPTIONS,
  } = {}
) => {
  const stringValue = String(rawValue ?? "").trim();

  if (!stringValue) {
    return required ? "Tolerance is required." : "";
  }

  const numeric = parseFlexibleNumber(stringValue);
  if (numeric === null) {
    return "Enter a valid positive number.";
  }

  if (numeric <= 0) {
    return "Tolerance must be greater than 0.";
  }

  const maxTolerance = resolveMaxToleranceForMode(mode, maxByMode);
  if (maxTolerance !== null && numeric > maxTolerance) {
    const matchingUnit = (unitOptions || [])
      .map(normalizeToleranceUnitOption)
      .find((unit) => unit.value === mode);
    const unitLabel = matchingUnit?.label || mode || "";
    return `Maximum allowed tolerance is ${maxTolerance} ${unitLabel}.`.trim();
  }

  return "";
};
