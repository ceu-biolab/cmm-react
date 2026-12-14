import { useState, useEffect } from "react";
import axios from "axios";
import TextInput from "../../components/search/TextInput";
import GroupRadio from "../../components/search/GroupRadio";
import DatabasesCheckboxes from "../../components/search/DatabasesCheckboxes";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup";
import ResultsSummary from "../../components/search/ResultsSummary";
import { formatApiError } from "../../utils/apiError";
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
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [errors, setErrors] = useState({});

  const loadDemoData = () => {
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
  };

  useEffect(() => {
    console.log("Updated searchData:", formState);
  }, [formState]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const trimmedName = formState.name?.trim();
    const trimmedFormula = formState.formula?.trim();

    if (!trimmedName && !trimmedFormula) {
      setErrors({
        name: "Provide a name or a formula.",
        formula: "Provide a name or a formula.",
      });
      setLoading(false);
      return;
    }

    setErrors({});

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

    console.log("Sending to backend:", JSON.stringify(formattedData, null, 2));

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}browse-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data || {};
      console.log("Raw results:", rawResults);
      setResults(
        Array.isArray(rawResults.compoundlist) ? rawResults.compoundlist : []
      );
      setShowResults(true);
    } catch (error) {
      console.error("Error submitting search:", error.response || error);
      alert(formatApiError(error, { action: "submit your search" }));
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
        className="page outer-container row outer-container-browse"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit}>
          <div className="grid-container-browse">
            <div className="compound-name-div">
              <TextInput
                label="Name (optional)"
                name="name"
                value={formState.name}
                onChange={handleChange}
                placeholder="Compound name"
              />
              <label className="form-checkbox-label" style={{ marginTop: "0.5rem" }}>
                <input
                  type="checkbox"
                  name="exactName"
                  checked={formState.exactName}
                  onChange={handleChange}
                />
                Exact name match
              </label>
              {errors.name && (
                <div style={{ color: "red", fontSize: "0.9em" }}>
                  {errors.name}
                </div>
              )}
            </div>

            <div className="compound-formula-div">
              <TextInput
                label="Formula (optional)"
                name="formula"
                value={formState.formula}
                onChange={handleChange}
                placeholder="Compound formula"
              />
              {errors.formula && (
                <div style={{ color: "red", fontSize: "0.9em" }}>
                  {errors.formula}
                </div>
              )}
            </div>

            <GroupRadio
              label="Metabolites"
              name="metaboliteType"
              value={formState.metaboliteType}
              options={METABOLITE_TYPE_OPTIONS}
              onChange={handleChange}
              className="metabolites-browse-div"
            />

            <GroupRadio
              label="Chemical Alphabet"
              name="formulaType"
              value={formState.formulaType}
              options={CHEMICAL_ALPHABET_OPTIONS}
              onChange={handleChange}
              className="chemical-alphabet-browse-div"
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
              className="databases-browse-div"
            />
          </div>

          <div className="form-buttons-container center-button">
            <button type="submit">Submit</button>
          </div>
        </form>

        <div className="align-buttons-container">
          <div className="other-buttons">
            <div className="form-buttons-container">
              <button type="button" onClick={loadDemoData}>
                Load Demo Data
              </button>
            </div>
            <div className="form-buttons-container">
              <button type="button" onClick={clearInput}>
                Clear Input
              </button>
            </div>
          </div>
        </div>

        {showResults && (
          <div className="results-div">
            <ResultsSummary
              results={summaryResults}
              matchedAdductCount={hasBrowseResults ? 1 : 0}
              totalAdductCount={1}
              progressLabel="Result groups"
              filename="browse_export.csv"
            />
            {hasBrowseResults ? (
              <ResultsDropdownGroup compounds={results} />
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
