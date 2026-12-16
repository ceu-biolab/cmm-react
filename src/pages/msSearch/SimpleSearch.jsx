import { useState } from "react";
import axios from "axios";
import TextInput from "../../components/search/TextInput";
import AdductsCheckboxes from "../../components/search/AdductsCheckboxes";
import DatabasesCheckboxes from "../../components/search/DatabasesCheckboxes";
import GroupRadio from "../../components/search/GroupRadio";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup";
import ToleranceRadio from "../../components/search/ToleranceRadio";
import ResultsSummary from "../../components/search/ResultsSummary";
import FormErrorBanner from "../../components/search/FormErrorBanner";
import { buildValidationError, parseApiError } from "../../utils/apiError";
import { validateToleranceValue } from "../../utils/toleranceValidation";
import { normalizeAnnotation } from "../../utils/resultNormalization";
import {
  buildGroupedResultsView,
  resultMapToGroups,
} from "../../utils/resultsSummary";
import {
  DEFAULT_DATABASES,
  toggleDatabaseSelection,
} from "../../utils/databaseSelection";
import {
  CHEMICAL_ALPHABET_OPTIONS,
  DEFAULT_CHEMICAL_ALPHABET,
  toDeuteriumAwareAlphabet,
} from "../../utils/chemicalAlphabet";
import {
  DEFAULT_MZ_TOLERANCE,
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
} from "../../utils/searchOptions";
import { parseFlexibleNumber } from "../../utils/numberParsing";

const FIELD_KEY_MAP = {
  adducts: "adductsString",
  mzTolerance: "tolerance",
};

const SimpleSearch = () => {
  const createInitialFormState = () => ({
    mz: "",
    mzToleranceMode: "PPM",
    tolerance: DEFAULT_MZ_TOLERANCE,
    ionizationMode: "POSITIVE",
    adductsString: [],
    databases: DEFAULT_DATABASES,
    metaboliteType: "ALL",
    formulaType: DEFAULT_CHEMICAL_ALPHABET,
    deuterium: false,
  });

  const [formState, setFormState] = useState(createInitialFormState);
  const [results, setResults] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [matchedAdductCount, setMatchedAdductCount] = useState(0);
  const [totalAdductCount, setTotalAdductCount] = useState(0);
  const [searchRunId, setSearchRunId] = useState(0);
  const [loading, setLoading] = useState(false);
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
      mz: "757.5667",
      mzToleranceMode: "PPM",
      tolerance: "10",
      ionizationMode: "POSITIVE",
      adductsString: [
        "[M+H]+",
        "[M+2H]2+",
        "[M+Na]+",
        "[M+K]+",
        "[M+NH4]+",
        "[M+H-H2O]+",
      ],
      databases: DEFAULT_DATABASES,
      metaboliteType: "ALL",
      formulaType: "CHNOPS",
      deuterium: false,
    });
  };

  const clearInput = () => {
    setFormState(createInitialFormState());
    setResults({});
    setShowResults(false);
    setMatchedAdductCount(0);
    setTotalAdductCount(0);
    setFormError(null);
    setFieldErrors({});
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    clearFieldError(name);

    if (type === "checkbox") {
      if (name === "databases") {
        setFormState((prev) => ({
          ...prev,
          databases: toggleDatabaseSelection(prev.databases, value, checked),
        }));
      } else if (name === "deuterium") {
        setFormState((prev) => ({ ...prev, deuterium: checked }));
      }
    } else {
      setFormState((prev) => ({ ...prev, [name]: value ?? "" }));
    }
  };

  const handleAdductsChange = (adducts) => {
    clearFieldError("adductsString");
    setFormState((prev) => ({ ...prev, adductsString: adducts }));
  };

  const validateForm = () => {
    const nextErrors = {};
    const mzVal = parseFlexibleNumber(formState.mz);
    if (mzVal === null || mzVal <= 0) {
      nextErrors.mz = "Enter a valid positive experimental m/z value.";
    }

    const tolError = validateToleranceValue(
      formState.tolerance,
      formState.mzToleranceMode
    );
    if (tolError) {
      nextErrors.tolerance = tolError;
    }

    if (!formState.adductsString.length) {
      nextErrors.adductsString = "Select at least one adduct.";
    }

    if (!formState.databases.length) {
      nextErrors.databases = "Select at least one database.";
    }

    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      const built = buildValidationError(validationErrors);
      setFieldErrors(built.fieldErrors);
      setFormError(built);
      return;
    }

    setFormError(null);
    setFieldErrors({});
    setLoading(true);

    const submittedAdducts = [...formState.adductsString];
    const formattedData = {
      mz: parseFlexibleNumber(formState.mz),
      tolerance: parseFlexibleNumber(formState.tolerance),
      mzToleranceMode: formState.mzToleranceMode,
      ionizationMode: formState.ionizationMode,
      metaboliteType: formState.metaboliteType,
      adductsString: submittedAdducts,
      databases: formState.databases,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}compounds/simple-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data || {};
      const adductGroups = [];

      if (Array.isArray(rawResults.msfeatures)) {
        rawResults.msfeatures.forEach((feature, featureIndex) => {
          const annotationsByAdducts = feature.annotationsByAdducts;
          if (Array.isArray(annotationsByAdducts)) {
            annotationsByAdducts.forEach(
              ({ adduct, annotations }, adductIndex) => {
                const compounds = Array.isArray(annotations)
                  ? annotations.map((annotation, annotationIndex) =>
                      normalizeAnnotation(
                        annotation,
                        `${featureIndex}-${adductIndex}-${annotationIndex}`
                      )
                    )
                  : [];

                adductGroups.push({ adduct, compounds });
              }
            );
          }
        });
      }

      const groupedByAdductView = buildGroupedResultsView(
        adductGroups,
        submittedAdducts,
        {
          labelKey: "adduct",
          compoundsKey: "compounds",
          fallbackLabel: "Adduct",
        }
      );

      setMatchedAdductCount(groupedByAdductView.matchedGroupCount);
      setTotalAdductCount(submittedAdducts.length);
      setResults(groupedByAdductView.summaryResults);
      setSearchRunId((id) => id + 1);
      setShowResults(true);
    } catch (error) {
      const parsed = parseApiError(error, {
        action: "run simple MS search",
        fieldKeyMap: FIELD_KEY_MAP,
      });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const resultGroups = resultMapToGroups(results, {
    labelKey: "adduct",
    compoundsKey: "compounds",
  }).filter(
    (group) => Array.isArray(group.compounds) && group.compounds.length > 0
  );
  const hasResultCompounds = resultGroups.length > 0;

  return (
    <div className="page">
      {loading && (
        <div className="spinner-overlay">
          <div className="spinner" />
        </div>
      )}

      <header className="title-header">
        <span className="title-text">Simple Search</span>
      </header>

      <div
        className="page outer-container"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="search-form-grid">
            <TextInput
              label="Experimental m/z"
              name="mz"
              type="number"
              value={formState.mz}
              onChange={handleChange}
              placeholder="e.g. 757.5667"
              required
              error={fieldErrors.mz}
            />

            <ToleranceRadio
              label="m/z Tolerance"
              toleranceValue={formState.tolerance}
              mzToleranceMode={formState.mzToleranceMode}
              inputName="tolerance"
              modeName="mzToleranceMode"
              onChange={handleChange}
              required
              error={fieldErrors.tolerance}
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

            <GroupRadio
              label="Ionization Mode"
              name="ionizationMode"
              value={formState.ionizationMode}
              options={IONIZATION_MODE_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.ionizationMode}
            />

            <AdductsCheckboxes
              selectedAdducts={formState.adductsString}
              onSelectionChange={handleAdductsChange}
              ionizationMode={formState.ionizationMode}
              required
              error={fieldErrors.adductsString}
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
              results={results}
              matchedAdductCount={matchedAdductCount}
              totalAdductCount={totalAdductCount}
              filename="simple_search_export.csv"
            />

            {!hasResultCompounds && (
              <p className="no-results">No results found for this query.</p>
            )}

            {resultGroups.map((group) => (
              <ResultsDropdownGroup
                key={`${searchRunId}-${group.adduct}`}
                resetKey={searchRunId}
                adduct={group.adduct}
                compounds={group.compounds}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SimpleSearch;
