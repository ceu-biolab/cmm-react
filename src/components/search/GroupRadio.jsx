const normalizeOption = (option) => {
  if (typeof option === "string" || typeof option === "number") {
    const normalizedValue = String(option);
    return {
      value: normalizedValue,
      label: normalizedValue,
    };
  }

  if (option && typeof option === "object") {
    const rawValue =
      option.value ?? option.code ?? option.bufferCode ?? option.name ?? "";
    const normalizedValue = String(rawValue);
    const rawLabel =
      option.label ?? option.description ?? option.displayName ?? rawValue;

    return {
      value: normalizedValue,
      label: String(rawLabel),
    };
  }

  return {
    value: "",
    label: "",
  };
};

const GroupRadio = ({
  label,
  name,
  value,
  options = [],
  onChange,
  className = "",
  children = null,
  required = false,
  error = "",
  helperText = "",
}) => (
  <div
    className={`radio-group-div field-group ${
      error ? "has-field-error" : ""
    } ${className}`.trim()}
  >
    <label className="inner-column-label">
      {label}
      {required ? (
        <span className="required-indicator" aria-hidden="true">
          {" "}
          *
        </span>
      ) : null}
    </label>
    <div className="group-radio-options">
      {options.map((option, index) => {
        const normalizedOption = normalizeOption(option);
        const selectedValue = String(value ?? "");

        return (
          <label
            key={`${normalizedOption.value}-${index}`}
            className="box"
          >
            <input
              className="radio"
              type="radio"
              name={name}
              value={normalizedOption.value}
              checked={selectedValue === normalizedOption.value}
              onChange={onChange}
            />
            {normalizedOption.label}
          </label>
        );
      })}
    </div>
    {children ? <div className="group-radio-aux">{children}</div> : null}
    {helperText ? <div className="field-helper-text">{helperText}</div> : null}
    {error ? (
      <div className="field-error-text" role="alert">
        {error}
      </div>
    ) : null}
  </div>
);

export default GroupRadio;
