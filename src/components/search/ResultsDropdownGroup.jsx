import { useEffect, useState } from "react";
import ResultsTable from "./ResultsTable";

const ResultsDropdownGroup = ({
  adduct,
  compounds,
  defaultOpen = false,
  detected = false,
  tableProps = {},
  resetKey = null,
}) => {
  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen || detected));

  useEffect(() => {
    setIsOpen(Boolean(defaultOpen || detected));
  }, [defaultOpen, detected, resetKey]);

  const normalizedCompounds = Array.isArray(compounds) ? compounds : [];
  if (normalizedCompounds.length === 0) {
    return null;
  }

  const title = adduct || "Results";

  return (
    <div
      className={`dropdown-container${
        detected ? " dropdown-container--detected" : ""
      }`}
    >
      <div className="dropdown-group">
        <button
          type="button"
          className="dropdown-toggle"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
        >
          <span className="dropdown-toggle-title">{title}</span>
          {detected && (
            <span className="detected-adduct-badge">Detected</span>
          )}
          <span>
            ({normalizedCompounds.length} compound
            {normalizedCompounds.length !== 1 ? "s" : ""}) {isOpen ? "▲" : "▼"}
          </span>
        </button>
      </div>
      {isOpen && <ResultsTable results={normalizedCompounds} {...tableProps} />}
    </div>
  );
};

export default ResultsDropdownGroup;
