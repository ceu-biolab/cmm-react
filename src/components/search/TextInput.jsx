import { useEffect, useId, useState } from "react";
import { parseFlexibleNumber } from "../../utils/numberParsing";

const TextInput = ({
  label,
  name,
  value,
  onChange,
  placeholder,
  className = "",
  required = false,
  type,
  error = "",
  helperText = "",
  disabled = false,
  id,
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;
  const [localError, setLocalError] = useState("");
  const [touched, setTouched] = useState(false);

  const isNumericField =
    type === "number" ||
    ["mz", "tolerance", "mass", "temperature", "retentionIndex"].includes(name);

  const stringValue = value === null || value === undefined ? "" : String(value);

  useEffect(() => {
    const trimmed = stringValue.trim();
    if (!trimmed) {
      setLocalError("");
      return;
    }

    if (isNumericField && parseFlexibleNumber(trimmed) !== null) {
      setLocalError("");
    }
  }, [isNumericField, stringValue]);

  const validateNumeric = (rawValue) => {
    const trimmed = String(rawValue ?? "").trim();
    if (!trimmed) {
      setLocalError("");
      return;
    }

    if (isNumericField && parseFlexibleNumber(trimmed) === null) {
      setLocalError("Enter a valid number (e.g. 126.23 or 126,23).");
    } else {
      setLocalError("");
    }
  };

  const handleInputChange = (event) => {
    const nextValue = event.target.value;
    onChange(event);

    if (touched) {
      validateNumeric(nextValue);
    } else if (isNumericField && parseFlexibleNumber(nextValue) !== null) {
      setLocalError("");
    }
  };

  const handleBlur = (event) => {
    setTouched(true);
    validateNumeric(event.target.value);
  };

  const displayError = error || localError;
  const describedBy = [
    helperText ? helperId : null,
    displayError ? errorId : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={`field-group ${displayError ? "has-field-error" : ""} ${className}`.trim()}>
      <label className="inner-column-label" htmlFor={inputId}>
        {label}
        {required ? (
          <span className="required-indicator" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      <input
        id={inputId}
        type="text"
        inputMode={isNumericField ? "decimal" : undefined}
        name={name}
        value={stringValue}
        placeholder={placeholder}
        onChange={handleInputChange}
        onBlur={handleBlur}
        required={required}
        disabled={disabled}
        aria-invalid={displayError ? "true" : undefined}
        aria-describedby={describedBy || undefined}
        className={displayError ? "input-invalid" : undefined}
      />
      {helperText ? (
        <div id={helperId} className="field-helper-text">
          {helperText}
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

export default TextInput;
