import { useState } from "react";
import axios from "axios";
import TextInput from "../../components/search/TextInput";
import GroupRadio from "../../components/search/GroupRadio";
import DatabasesCheckboxes from "../../components/search/DatabasesCheckboxes";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup";
import ResultsSummary from "../../components/search/ResultsSummary";
import FormErrorBanner from "../../components/search/FormErrorBanner";
import { buildValidationError, parseApiError } from "../../utils/apiError";
import {
  CHEMICAL_ALPHABET_OPTIONS,
  DEFAULT_CHEMICAL_ALPHABET,
  toDeuteriumAwareAlphabet,
} from "../../utils/chemicalAlphabet";
import {
  DEFAULT_DATABASES,
  toggleDatabaseSelection,
} from "../../utils/databaseSelection";
import { METABOLITE_TYPE_OPTIONS } from "../../utils/searchOptions";
import { singleGroupResultMap } from "../../utils/resultsSummary";

const FIELD_KEY_MAP = {
  compoundName: "name",
};

const BrowseSearch = () => {
  const createInitialFormState = () => ({
    name: "",
    exactName: false,
    formula: "",
    metaboliteType: "ALL",
    formulaType: DEFAULT_CHEMICAL_ALPHABET,
    deuterium: false,
    databases: DEFAULT_DATABASES,
  });

  const [formState, setFormState] = useState(createInitialFormState);
  const [results, setResults] = useState([]);
  const [searchRunId, setSearchRunId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const clearFieldError = (fieldName) => {
    setFieldErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  const loadDemoData = () => {
    setFormError(null);
    setFieldErrors({});
    setFormState({
      name: "Choline",
      exactName: false,
      formula: "C5H14NO",
      metaboliteType: "ALL",
      formulaType: "CHNOPS",
      deuterium: false,
      databases: DEFAULT_DATABASES,
    });
  };

  const clearInput = () => {
    setFormState(createInitialFormState());
    setResults([]);
    setShowResults(false);
    setFormError(null);
    setFieldErrors({});
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    clearFieldError(name);
    if (name === "name" || name === "formula") {
      clearFieldError("name");
      clearFieldError("formula");
    }

    if (type === "checkbox") {
      if (name === "databases") {
        setFormState((prev) => ({
          ...prev,
          databases: toggleDatabaseSelection(prev.databases, value, checked),
        }));
      } else {
        setFormState((prev) => ({ ...prev, [name]: checked }));
      }
    } else {
      setFormState((prev) => ({ ...prev, [name]: value ?? "" }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const trimmedName = formState.name.trim();
    const trimmedFormula = formState.formula.trim();
    const nextErrors = {};

    if (!trimmedName && !trimmedFormula) {
      nextErrors.name = "Provide a compound name or a molecular formula.";
      nextErrors.formula = "Provide a compound name or a molecular formula.";
    } else if (trimmedName && trimmedName.length < 3) {
      nextErrors.name = "Compound name must contain at least 3 characters.";
    }

    if (!formState.databases.length) {
      nextErrors.databases = "Select at least one database.";
    }

    if (Object.keys(nextErrors).length > 0) {
      const built = buildValidationError(nextErrors, {
        fieldLabels: { name: "Compound Name", formula: "Molecular Formula" },
      });
      setFieldErrors(built.fieldErrors);
      setFormError(built);
      return;
    }

    setFormError(null);
    setFieldErrors({});
    setLoading(true);

    const formattedData = {
      compoundName: trimmedName || null,
      exactName: formState.exactName,
      formula: trimmedFormula || null,
      metaboliteType: formState.metaboliteType,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      databases: formState.databases,
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}browse-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data || {};
      setResults(
        Array.isArray(rawResults.compoundlist) ? rawResults.compoundlist : []
      );
      setSearchRunId((id) => id + 1);
      setShowResults(true);
    } catch (error) {
      const parsed = parseApiError(error, {
        action: "run browse search",
        fieldKeyMap: FIELD_KEY_MAP,
        fieldLabels: { name: "Compound Name" },
      });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const summaryResults = singleGroupResultMap("Results", results);
  const hasBrowseResults = results.length > 0;

  return (
    <div className="page">
      {loading && (
        <div className="spinner-overlay">
          <div className="spinner" />
        </div>
      )}

      <header className="title-header">
        <span className="title-text">Browse Search</span>
      </header>

      <div
        className="page outer-container"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="search-form-grid">
            <div className="field-stack">
              <TextInput
                label="Compound Name (optional)"
                name="name"
                value={formState.name}
                onChange={handleChange}
                placeholder="e.g. Choline"
                error={fieldErrors.name}
                helperText="Minimum 3 characters. Exact name match is case-sensitive."
              />
              <label className="form-checkbox-label">
                <input
                  type="checkbox"
                  name="exactName"
                  checked={formState.exactName}
                  onChange={handleChange}
                />
                Exact name match (case-sensitive)
              </label>
            </div>

            <TextInput
              label="Molecular Formula (optional)"
              name="formula"
              value={formState.formula}
              onChange={handleChange}
              placeholder="e.g. C5H14NO"
              error={fieldErrors.formula}
              helperText="Enter a molecular formula or a compound name above."
            />

            <GroupRadio
              label="Metabolites"
              name="metaboliteType"
              value={formState.metaboliteType}
              options={METABOLITE_TYPE_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.metaboliteType}
            />

            <GroupRadio
              label="Chemical Alphabet"
              name="formulaType"
              value={formState.formulaType}
              options={CHEMICAL_ALPHABET_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.formulaType}
            >
              <label className="box group-radio-deuterium">
                <input
                  type="checkbox"
                  name="deuterium"
                  checked={formState.deuterium}
                  onChange={handleChange}
                />
                Deuterium
              </label>
            </GroupRadio>

            <DatabasesCheckboxes
              selectedDatabases={formState.databases}
              onChange={handleChange}
              required
              error={fieldErrors.databases}
            />
          </div>

          <FormErrorBanner
            error={formError}
            onDismiss={() => setFormError(null)}
          />

          <div className="form-actions-bar">
            <button type="submit" className="btn-primary">
              Submit
            </button>
            <div className="form-secondary-actions">
              <button type="button" onClick={loadDemoData}>
                Load Demo Data
              </button>
              <button type="button" onClick={clearInput}>
                Clear Input
              </button>
            </div>
          </div>
        </form>

        {showResults && (
          <div className="results-div">
            <ResultsSummary
              results={summaryResults}
              compact
              hideProgressStat
              progressLabel="Browse matches"
              filename="browse_export.csv"
              hiddenExportKeys={["massErrorPpm"]}
            />
            {hasBrowseResults ? (
              <ResultsDropdownGroup
                key={`browse-${searchRunId}`}
                resetKey={searchRunId}
                adduct="Matching compounds"
                compounds={results}
                defaultOpen
                tableProps={{
                  hiddenColumns: ["massErrorPpm"],
                }}
              />
            ) : (
              <p className="no-results">No results found for this query.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BrowseSearch;
