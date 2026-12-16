import { useId, useMemo, useState } from "react";
import PropTypes from "prop-types";

const normalizeTextKey = (value) => String(value ?? "").trim().toLowerCase();

const uniqueOptions = (options) => {
  const seen = new Set();

  return (options || []).filter((option) => {
    const key = normalizeTextKey(option);

    if (!key || seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
};

const CeMsCompoundSelector = ({
  label,
  name,
  value,
  options = [],
  availableOptions = [],
  onChange,
  className = "",
  searchPlaceholder = "Search compounds",
  required = false,
  error = "",
  helperText = "",
}) => {
  const searchInputId = useId();
  const [searchTerm, setSearchTerm] = useState("");

  const allOptions = useMemo(() => uniqueOptions(options), [options]);

  const availableLookup = useMemo(
    () =>
      new Set(availableOptions.map((option) => normalizeTextKey(option))),
    [availableOptions]
  );

  const visibleOptions = useMemo(() => {
    const normalizedSearch = normalizeTextKey(searchTerm);
    const filteredOptions = allOptions.filter((option) =>
      !normalizedSearch || normalizeTextKey(option).includes(normalizedSearch)
    );
    const available = filteredOptions.filter((option) =>
      availableLookup.has(normalizeTextKey(option))
    );
    const unavailable = filteredOptions.filter(
      (option) => !availableLookup.has(normalizeTextKey(option))
    );

    return [...available, ...unavailable];
  }, [allOptions, availableLookup, searchTerm]);

  const handleSelection = (nextValue) => {
    if (!onChange) {
      return;
    }

    onChange({
      target: {
        name,
        value: nextValue,
        type: "text",
      },
    });
  };

  const emptyMessage = searchTerm
    ? "No compounds match this search."
    : "No compounds available for the current selection.";

  return (
    <div
      className={`field-group ${error ? "has-field-error" : ""} ${className}`.trim()}
    >
      <label className="inner-column-label" htmlFor={searchInputId}>
        {label}
        {required ? (
          <span className="required-indicator" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>

      <div
        className={`ce-ms-compound-selector ${error ? "input-invalid" : ""}`.trim()}
      >
        <input
          className="ce-ms-compound-selector-search"
          id={searchInputId}
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={`${label} search`}
        />

        <div className="ce-ms-compound-selector-list scrollable-checkboxes">
          {visibleOptions.length ? (
            visibleOptions.map((option) => {
              const optionKey = normalizeTextKey(option);
              const isAvailable = availableLookup.has(optionKey);
              const isSelected = normalizeTextKey(value) === optionKey;

              return (
                <button
                  key={option}
                  type="button"
                  className={`ce-ms-compound-option ${
                    isSelected ? "is-selected" : ""
                  } ${isAvailable ? "" : "is-unavailable"}`}
                  onClick={() => handleSelection(option)}
                  disabled={!isAvailable}
                  aria-pressed={isSelected}
                >
                  <span>{option}</span>
                </button>
              );
            })
          ) : (
            <p className="ce-ms-compound-selector-empty">{emptyMessage}</p>
          )}
        </div>
      </div>
      {helperText ? <div className="field-helper-text">{helperText}</div> : null}
      {error ? (
        <div className="field-error-text" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
};

CeMsCompoundSelector.propTypes = {
  availableOptions: PropTypes.arrayOf(PropTypes.string),
  className: PropTypes.string,
  error: PropTypes.string,
  helperText: PropTypes.string,
  label: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(PropTypes.string),
  required: PropTypes.bool,
  searchPlaceholder: PropTypes.string,
  value: PropTypes.string,
};

export default CeMsCompoundSelector;
