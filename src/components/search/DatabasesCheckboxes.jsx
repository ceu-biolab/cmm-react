import {
  DATABASE_LABELS,
  DATABASE_OPTIONS,
} from "../../utils/databaseSelection";

const DatabasesSelection = ({
  selectedDatabases,
  onChange,
  className = "",
  label = "Databases",
  required = false,
  error = "",
  helperText = "",
}) => {
  const nonAllDatabases = DATABASE_OPTIONS.filter((db) => db !== "ALL");
  const allSelected = nonAllDatabases.every((db) =>
    selectedDatabases.includes(db)
  );

  return (
    <div
      className={`databases-div field-group ${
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
      <div className="checkboxes">
        {DATABASE_OPTIONS.map((db) => (
          <label key={db}>
            <input
              className="checkbox"
              type="checkbox"
              name="databases"
              value={db}
              checked={db === "ALL" ? allSelected : selectedDatabases.includes(db)}
              onChange={onChange}
            />
            {DATABASE_LABELS[db] || db}
          </label>
        ))}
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

export default DatabasesSelection;
