const FormErrorBanner = ({ error, onDismiss, className = "" }) => {
  if (!error) {
    return null;
  }

  const normalized =
    typeof error === "string"
      ? { summary: error, details: [], supportLines: [] }
      : {
          summary: error.summary || "Please review the highlighted fields.",
          details: Array.isArray(error.details) ? error.details : [],
          supportLines: Array.isArray(error.supportLines)
            ? error.supportLines
            : [],
        };

  return (
    <div
      className={`form-error-banner ${className}`.trim()}
      role="alert"
      aria-live="assertive"
    >
      <div className="form-error-banner-header">
        <div className="form-error-banner-title">
          <span className="form-error-banner-icon" aria-hidden="true">
            !
          </span>
          <p className="form-error-banner-summary">{normalized.summary}</p>
        </div>

        {onDismiss ? (
          <button
            type="button"
            className="form-error-banner-dismiss"
            onClick={onDismiss}
            aria-label="Dismiss error message"
          >
            &times;
          </button>
        ) : null}
      </div>

      {normalized.details.length > 0 ? (
        <ul className="form-error-banner-list">
          {normalized.details.map((item, index) => (
            <li key={`${item.field || item.label || "detail"}-${index}`}>
              {item.label ? <strong>{item.label}: </strong> : null}
              <span>{item.message}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {normalized.supportLines.length > 0 ? (
        <details className="form-error-banner-support">
          <summary>Technical details for support</summary>
          <pre>{normalized.supportLines.join("\n")}</pre>
        </details>
      ) : null}
    </div>
  );
};

export default FormErrorBanner;
