import { useId } from "react";
import { MZ_TOLERANCE_MODE_OPTIONS } from "../../utils/searchOptions";
import {
  normalizeToleranceUnitOption,
  resolveMaxToleranceForMode,
  validateToleranceValue,
} from "../../utils/toleranceValidation";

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
  required = false,
  error = "",
  helperText = "",
  placeholder = "",
}) => {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  const stringValue =
    toleranceValue === null || toleranceValue === undefined
      ? ""
      : String(toleranceValue);

  const liveError = stringValue.trim()
    ? validateToleranceValue(stringValue, mzToleranceMode, {
        maxByMode,
        required: false,
        unitOptions,
      })
    : "";

  const displayError = error || liveError;
  const maxTolerance = resolveMaxToleranceForMode(mzToleranceMode, maxByMode);
  const activeUnit = (unitOptions || [])
    .map(normalizeToleranceUnitOption)
    .find((unit) => unit.value === mzToleranceMode);

  const effectiveHelperText =
    helperText ||
    (maxTolerance !== null && activeUnit?.label
      ? `Range: > 0 up to ${maxTolerance} ${activeUnit.label}`
      : "");

  const describedBy = [
    effectiveHelperText ? helperId : null,
    displayError ? errorId : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={`tolerance-div field-group ${
        displayError ? "has-field-error" : ""
      } ${className}`.trim()}
    >
      <label className="inner-column-label" htmlFor={inputId}>
        {label}
        {required ? (
          <span className="required-indicator" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      <div className="tolerance-controls">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          name={inputName}
          value={stringValue}
          placeholder={placeholder}
          onChange={onChange}
          required={required}
          aria-invalid={displayError ? "true" : undefined}
          aria-describedby={describedBy || undefined}
          className={displayError ? "input-invalid" : undefined}
        />
        <div className="tolerance-unit-options">
          {unitOptions.map((option) => {
            const unit = normalizeToleranceUnitOption(option);
            return (
              <label key={unit.value} className="tolerance-unit-label">
                <input
                  className="radio"
                  type="radio"
                  name={modeName}
                  value={unit.value}
                  checked={mzToleranceMode === unit.value}
                  onChange={onChange}
                />
                {unit.label}
              </label>
            );
          })}
        </div>
      </div>
      {effectiveHelperText ? (
        <div id={helperId} className="field-helper-text">
          {effectiveHelperText}
        </div>
      ) : null}
      {displayError ? (
        <div id={errorId} className="field-error-text" role="alert">
          {displayError}
        </div>
      ) : null}
    </div>
  );
};

export default ToleranceRadio;
