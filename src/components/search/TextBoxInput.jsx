import { useEffect, useId, useRef, useState } from "react";
import {
  parseCompositeSpectra,
  parseNumberList,
  parsePeakList,
  serializeNumberListForInput,
  serializePeakListForInput,
} from "../../utils/numberParsing";

const DEFAULT_PLACEHOLDERS = {
  mz: "e.g. 400.3432\n422.3234\n316.2495",
  mzValues: "e.g. 400.3432\n422.3234\n316.2495",
  masses: "e.g. 291.1299\n298.0980\n308.0940",
  mz_values: "e.g. 291.1299\n298.0980\n308.0940",
  retentionTimes: "e.g. 18.8425\n18.8425\n8.1449",
  rtValues: "e.g. 8.50\n6.20\n17.40",
  migrationTimes: "e.g. 11.56\n13.65\n15.62",
  mt: "e.g. 11.56\n13.65\n15.62",
  ccsValues: "e.g. 202.881\n178.546\n190.314",
  effectiveMobilities: "e.g. 1174\n1060\n646",
  effective_mobilities: "e.g. 1174\n1060\n646",
  relativeMigrationTimes: "e.g. 0.85\n0.86\n1.07",
  rmt: "e.g. 0.85\n0.86\n1.07",
  spectrum: "e.g. 115.0376:100\n55.0177:40.3126\n59.0128:18.1033",
  "fragmentsMZsIntensities.peaks":
    "e.g. 55.301:12.753\n67.237:14.611\n69.204:39.189",
  compositeSpectrum:
    "e.g. 400.3432:307034.88\n401.34576:73205.016\n\n422.32336:1562.73\n423.3237:564.08",
};

const getDefaultPlaceholder = (name, label, validationMode) => {
  if (DEFAULT_PLACEHOLDERS[name]) {
    return DEFAULT_PLACEHOLDERS[name];
  }

  if (validationMode === "json" || validationMode === "compositeSpectrum") {
    return DEFAULT_PLACEHOLDERS.compositeSpectrum;
  }

  if (validationMode === "mzIntensityPairs" || validationMode === "spectrum") {
    return DEFAULT_PLACEHOLDERS["fragmentsMZsIntensities.peaks"];
  }

  const normalizedLabel = String(label || "").toLowerCase();

  if (normalizedLabel.includes("spectrum")) {
    return DEFAULT_PLACEHOLDERS.spectrum;
  }

  if (normalizedLabel.includes("retention")) {
    return DEFAULT_PLACEHOLDERS.retentionTimes;
  }

  if (normalizedLabel.includes("migration")) {
    return DEFAULT_PLACEHOLDERS.mt;
  }

  if (normalizedLabel.includes("ccs")) {
    return DEFAULT_PLACEHOLDERS.ccsValues;
  }

  if (normalizedLabel.includes("mobility")) {
    return DEFAULT_PLACEHOLDERS.effective_mobilities;
  }

  return "e.g. 400.3432\n422.3234\n316.2495";
};

const TextBoxInput = ({
  value,
  onChange,
  name = "mz",
  label = "Experimental m/z Values",
  className: customClassName = "",
  placeholder: customPlaceholder = "",
  required = false,
  validationMode = "numbers",
  error = "",
  helperText = "",
}) => {
  const textareaId = useId();
  const fileInputId = `${textareaId}-file`;
  const errorId = `${textareaId}-error`;
  const helperId = `${textareaId}-helper`;

  const [localError, setLocalError] = useState("");
  const typingTimeout = useRef(null);
  const lastUserValueRef = useRef(null);

  const stringValue = value === null || value === undefined ? "" : String(value);

  useEffect(
    () => () => {
      clearTimeout(typingTimeout.current);
    },
    []
  );

  useEffect(() => {
    if (stringValue !== lastUserValueRef.current) {
      clearTimeout(typingTimeout.current);
      setLocalError("");
    }
  }, [stringValue]);

  const validateInput = (val) => {
    const trimmed = String(val ?? "").trim();
    if (!trimmed) {
      if (required) setLocalError("This field is required.");
      else setLocalError("");
      return;
    }

    if (validationMode === "json") {
      try {
        JSON.parse(trimmed);
        setLocalError("");
      } catch {
        setLocalError("Invalid JSON.");
      }
      return;
    }

    const invalids =
      validationMode === "mzIntensityPairs" || validationMode === "spectrum"
        ? parsePeakList(trimmed).invalids
        : validationMode === "compositeSpectrum"
        ? parseCompositeSpectra(trimmed).invalids
        : parseNumberList(trimmed).invalids;

    if (invalids.length > 0) {
      const preview = invalids.slice(0, 4).join(", ");
      const suffix = invalids.length > 4 ? ` (+${invalids.length - 4} more)` : "";
      setLocalError(`Invalid entries: ${preview}${suffix}`);
    } else {
      setLocalError("");
    }
  };

  const handleInputChange = (event) => {
    const val = event.target.value;
    lastUserValueRef.current = val;
    onChange(event);

    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => validateInput(val), 450);
  };

  const handleBlur = (event) => {
    clearTimeout(typingTimeout.current);
    validateInput(event.target.value);
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const text = String(loadEvent.target?.result ?? "");

      if (validationMode === "json") {
        lastUserValueRef.current = text;
        onChange({ target: { name, value: text } });
        validateInput(text);
        return;
      }

      if (
        validationMode === "mzIntensityPairs" ||
        validationMode === "spectrum"
      ) {
        const { peaks, invalids } = parsePeakList(text);
        if (!peaks.length || invalids.length) {
          setLocalError(
            invalids.length
              ? `Invalid entries: ${invalids.slice(0, 4).join(", ")}`
              : "No valid spectrum peaks found in file."
          );
          return;
        }

        const serialized = serializePeakListForInput(peaks);
        lastUserValueRef.current = serialized;
        onChange({ target: { name, value: serialized } });
        setLocalError("");
        return;
      }

      if (validationMode === "compositeSpectrum") {
        const { invalids } = parseCompositeSpectra(text);
        if (invalids.length) {
          setLocalError(`Invalid entries: ${invalids.slice(0, 4).join(", ")}`);
          return;
        }

        lastUserValueRef.current = text;
        onChange({ target: { name, value: text } });
        setLocalError("");
        return;
      }

      const { values: numbers, invalids } = parseNumberList(text);
      if (!numbers.length || invalids.length) {
        setLocalError(
          invalids.length
            ? `Invalid entries in file: ${invalids.slice(0, 4).join(", ")}`
            : "No valid numeric values found in file."
        );
        return;
      }

      const serialized = serializeNumberListForInput(numbers);
      lastUserValueRef.current = serialized;
      onChange({ target: { name, value: serialized } });
      setLocalError("");
    };
    reader.readAsText(file);
  };

  const displayError = error || localError;
  const describedBy = [
    helperText ? helperId : null,
    displayError ? errorId : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={`inner-column field-group ${
        displayError ? "has-field-error" : ""
      } ${customClassName}`.trim()}
    >
      <div className="textbox-label-row">
        <label className="inner-column-label" htmlFor={textareaId}>
          {label}
          {required ? (
            <span className="required-indicator" aria-hidden="true">
              {" "}
              *
            </span>
          ) : null}
        </label>

        <label
          htmlFor={fileInputId}
          className="custom-file-upload"
          title="Load values from a plain-text file (.txt, .csv, .tsv, .json)"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="currentColor"
            className="bi bi-file-earmark-arrow-up-fill"
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path d="M9.293 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.707A1 1 0 0 0 13.707 4L10 .293A1 1 0 0 0 9.293 0M9.5 3.5v-2l3 3h-2a1 1 0 0 1-1-1M6.354 9.854a.5.5 0 0 1-.708-.708l2-2a.5.5 0 0 1 .708 0l2 2a.5.5 0 0 1-.708.708L8.5 8.707V12.5a.5.5 0 0 1-1 0V8.707z" />
          </svg>
          <span>Upload</span>
        </label>
      </div>

      <textarea
        id={textareaId}
        name={name}
        className={`experimental-masses ${displayError ? "input-invalid" : ""}`.trim()}
        value={stringValue}
        onChange={handleInputChange}
        onBlur={handleBlur}
        placeholder={
          customPlaceholder ||
          getDefaultPlaceholder(name, label, validationMode)
        }
        rows="6"
        required={required}
        aria-invalid={displayError ? "true" : undefined}
        aria-describedby={describedBy || undefined}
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

      <input
        type="file"
        id={fileInputId}
        accept=".txt,.csv,.tsv,.json"
        onChange={handleFileUpload}
        style={{ display: "none" }}
      />
    </div>
  );
};

export default TextBoxInput;
