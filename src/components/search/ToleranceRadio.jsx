import { parseFlexibleNumber } from "../../utils/numberParsing";
import { MZ_TOLERANCE_MODE_OPTIONS } from "../../utils/searchOptions";

const DEFAULT_MAX_BY_MODE = {
  ppm: 100,
  mda: 100,
  da: 0.1,
  percentage: 100,
};

const normalizeUnitOption = (option) => {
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

const ToleranceRadio = ({
  label = "Tolerance",
  toleranceValue,
  mzToleranceMode,
  onChange,
  inputName = "tolerance",
  modeName = "mzToleranceMode",
  unitOptions = MZ_TOLERANCE_MODE_OPTIONS,
  maxByMode = {},
  className = "",
}) => {
  const resolveMaxTolerance = (mode) => {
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

    if (Object.hasOwn(DEFAULT_MAX_BY_MODE, normalizedMode)) {
      return DEFAULT_MAX_BY_MODE[normalizedMode];
    }

    return null;
  };

  const emitValueChange = (name, value) => {
    onChange({
      target: {
        name,
        value,
      },
    });
  };

  const clampToleranceValue = (rawValue, mode) => {
    const maxTolerance = resolveMaxTolerance(mode);
    if (maxTolerance === null || rawValue === "") {
      return rawValue;
    }

    const numeric = parseFlexibleNumber(rawValue);
    if (numeric === null) {
      return rawValue;
    }

    return numeric > maxTolerance ? String(maxTolerance) : rawValue;
  };

  const handleToleranceChange = (event) => {
    const nextValue = clampToleranceValue(event.target.value, mzToleranceMode);
    if (nextValue !== event.target.value) {
      emitValueChange(inputName, nextValue);
      return;
    }
    onChange(event);
  };

  const handleModeChange = (event) => {
    onChange(event);

    const limitedValue = clampToleranceValue(toleranceValue, event.target.value);
    if (limitedValue !== toleranceValue) {
      emitValueChange(inputName, limitedValue);
    }
  };

  return (
    <div className={`tolerance-div ${className}`}>
      <label className="inner-column-label">{label}</label>
      <input
        type="text"
        name={inputName}
        value={toleranceValue}
        onChange={handleToleranceChange}
      />
      {unitOptions.map((option) => {
        const unit = normalizeUnitOption(option);
        return (
          <label key={unit.value}>
            <input
              className="radio"
              type="radio"
              name={modeName}
              value={unit.value}
              checked={mzToleranceMode === unit.value}
              onChange={handleModeChange}
            />
            {unit.label}
          </label>
        );
      })}
    </div>
  );
};

export default ToleranceRadio;
