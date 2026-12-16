import { useState } from "react";
import axios from "axios";
import AdductsCheckboxes from "../../components/search/AdductsCheckboxes.jsx";
import DatabasesCheckboxes from "../../components/search/DatabasesCheckboxes.jsx";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup.jsx";
import ResultsSummary from "../../components/search/ResultsSummary.jsx";
import TextBoxInput from "../../components/search/TextBoxInput.jsx";
import GroupRadio from "../../components/search/GroupRadio.jsx";
import ToleranceRadio from "../../components/search/ToleranceRadio.jsx";
import FormErrorBanner from "../../components/search/FormErrorBanner.jsx";
import FeatureTabsBar from "../../components/search/FeatureTabsBar.jsx";
import { buildValidationError, parseApiError } from "../../utils/apiError";
import { validateToleranceValue } from "../../utils/toleranceValidation";
import { normalizeAnnotation } from "../../utils/resultNormalization";
import {
  CHEMICAL_ALPHABET_OPTIONS,
  DEFAULT_CHEMICAL_ALPHABET,
  toDeuteriumAwareAlphabet,
} from "../../utils/chemicalAlphabet";
import {
  DEFAULT_DATABASES,
  toggleDatabaseSelection,
} from "../../utils/databaseSelection";
import {
  CCS_TOLERANCE_MODE_OPTIONS,
  DEFAULT_CCS_TOLERANCE,
  DEFAULT_MZ_TOLERANCE,
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
} from "../../utils/searchOptions";
import {
  buildFeatureExportGroups,
  buildFeatureSummaryResults,
  buildGroupedResultsView,
  countMatchedGroups,
  flattenGroupCompounds,
} from "../../utils/resultsSummary";
import {
  parseFlexibleNumber,
  parseNumberList,
} from "../../utils/numberParsing";

const formatFeatureNumber = (value, digits = 4) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(digits) : "N/A";
};

const ImMsSearch = () => {
  const createInitialFormState = () => ({
    mzValues: "",
    ccsValues: "",
    mzTolerance: DEFAULT_MZ_TOLERANCE,
    mzToleranceMode: "PPM",
    ccsTolerance: DEFAULT_CCS_TOLERANCE,
    ccsToleranceMode: "PERCENTAGE",
    deuterium: false,
    ionizationMode: "POSITIVE",
    bufferGas: "N2",
    adducts: [],
    formulaType: DEFAULT_CHEMICAL_ALPHABET,
    databases: DEFAULT_DATABASES,
    metaboliteType: "ALL",
  });

  const [formState, setFormState] = useState(createInitialFormState);
  const [results, setResults] = useState([]);
  const [submittedAdducts, setSubmittedAdducts] = useState([]);
  const [searchRunId, setSearchRunId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);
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
      mzValues: ["400.3432", "281.24765"].join("\n"),
      ccsValues: ["202.881", "178.546"].join("\n"),
      mzTolerance: "10",
      mzToleranceMode: "PPM",
      ccsTolerance: "2",
      ccsToleranceMode: "PERCENTAGE",
      formulaType: "CHNOPS",
      deuterium: false,
      bufferGas: "N2",
      ionizationMode: "POSITIVE",
      adducts: ["[M+H]+"],
      databases: DEFAULT_DATABASES,
      metaboliteType: "ALL",
    });
  };

  const clearInput = () => {
    setFormState(createInitialFormState());
    setResults([]);
    setSubmittedAdducts([]);
    setActiveFeatureIndex(0);
    setShowResults(false);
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
      } else {
        setFormState((prev) => ({ ...prev, [name]: checked }));
      }
    } else {
      setFormState((prev) => ({ ...prev, [name]: value ?? "" }));
    }
  };

  const handleAdductsChange = (adducts) => {
    clearFieldError("adducts");
    setFormState((prev) => ({ ...prev, adducts }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const parsedMz = parseNumberList(formState.mzValues);
    const parsedCcs = parseNumberList(formState.ccsValues);
    const nextErrors = {};

    if (parsedMz.invalids.length) {
      nextErrors.mzValues = `Invalid m/z entries: ${parsedMz.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedMz.values.length) {
      nextErrors.mzValues = "Enter at least one experimental m/z value.";
    } else if (parsedMz.values.some((v) => v <= 0)) {
      nextErrors.mzValues = "All experimental m/z values must be greater than 0.";
    }

    if (parsedCcs.invalids.length) {
      nextErrors.ccsValues = `Invalid CCS entries: ${parsedCcs.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedCcs.values.length) {
      nextErrors.ccsValues = "Enter at least one CCS value.";
    } else if (parsedCcs.values.some((v) => v <= 0)) {
      nextErrors.ccsValues = "All CCS values must be greater than 0.";
    }

    if (
      !nextErrors.mzValues &&
      !nextErrors.ccsValues &&
      parsedMz.values.length !== parsedCcs.values.length
    ) {
      nextErrors.ccsValues = `Entered ${parsedCcs.values.length} CCS values for ${parsedMz.values.length} m/z values — counts must match.`;
    }

    const mzTolErr = validateToleranceValue(
      formState.mzTolerance,
      formState.mzToleranceMode
    );
    if (mzTolErr) nextErrors.mzTolerance = mzTolErr;

    const ccsTolErr = validateToleranceValue(
      formState.ccsTolerance,
      formState.ccsToleranceMode,
      { unitOptions: CCS_TOLERANCE_MODE_OPTIONS }
    );
    if (ccsTolErr) nextErrors.ccsTolerance = ccsTolErr;

    if (!formState.adducts.length) {
      nextErrors.adducts = "Select at least one adduct.";
    }
    if (!formState.databases.length) {
      nextErrors.databases = "Select at least one database.";
    }

    if (Object.keys(nextErrors).length > 0) {
      const built = buildValidationError(nextErrors);
      setFieldErrors(built.fieldErrors);
      setFormError(built);
      return;
    }

    setFormError(null);
    setFieldErrors({});
    setLoading(true);

    const adductsSnapshot = [...formState.adducts];
    const formattedData = {
      mzValues: parsedMz.values,
      ccsValues: parsedCcs.values,
      mzTolerance: parseFlexibleNumber(formState.mzTolerance),
      mzToleranceMode: formState.mzToleranceMode,
      ccsTolerance: parseFlexibleNumber(formState.ccsTolerance),
      ccsToleranceMode: formState.ccsToleranceMode,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      ionizationMode: formState.ionizationMode,
      bufferGas: formState.bufferGas,
      adducts: adductsSnapshot,
      databases: formState.databases,
      metaboliteType: formState.metaboliteType,
      deuterium: formState.deuterium,
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}imms-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data;
      const features = Array.isArray(rawResults?.imFeatures)
        ? rawResults.imFeatures
        : Array.isArray(rawResults)
        ? rawResults
        : [];

      const normalizedFeatures = features.map((featureObj, featureIndex) => {
        const featureCcsValue = Number(featureObj.feature?.ccsValue);
        const adductGroups = (featureObj.annotationsByAdducts || []).map(
          (adductGroup, adductIndex) => {
            const compounds = (adductGroup.annotations || []).map(
              (annotation, annotationIndex) => {
                const normalized = normalizeAnnotation(
                  annotation,
                  `${featureIndex}-${adductIndex}-${annotationIndex}`
                );
                const dbCcs = normalized.dbCcs;
                const fallbackCcsError =
                  Number.isFinite(featureCcsValue) && Number.isFinite(dbCcs)
                    ? featureCcsValue - dbCcs
                    : null;
                const ccsError = normalized.ccsError ?? fallbackCcsError;
                const ccsErrorPct =
                  normalized.ccsErrorPct ??
                  (ccsError !== null && Number.isFinite(dbCcs) && dbCcs !== 0
                    ? (ccsError / dbCcs) * 100
                    : null);

                return {
                  ...normalized,
                  ccsError,
                  ccsErrorPct,
                };
              }
            );

            return {
              adduct: adductGroup.adduct,
              detected: Boolean(adductGroup.detected),
              compounds,
            };
          }
        );

        return {
          feature: featureObj.feature,
          detectedAdduct: featureObj.detectedAdduct || null,
          adductGroups,
        };
      });

      setResults(normalizedFeatures);
      setSubmittedAdducts(adductsSnapshot);
      setActiveFeatureIndex(0);
      setSearchRunId((id) => id + 1);
      setShowResults(true);
    } catch (error) {
      const parsed = parseApiError(error, { action: "run IM-MS search" });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const activeFeature = results[activeFeatureIndex] || null;
  const activeFeatureView = buildGroupedResultsView(
    activeFeature?.adductGroups,
    submittedAdducts,
    {
      labelKey: "adduct",
      compoundsKey: "compounds",
      fallbackLabel: "Adduct",
      detectedLabel: activeFeature?.detectedAdduct || null,
    }
  );
  const allFeaturesSummaryResults = buildFeatureSummaryResults(results, {
    getFeatureLabel: (_, featureIndex) => `Feature ${featureIndex + 1}`,
    getFeatureCompounds: (feature) =>
      flattenGroupCompounds(feature.adductGroups, "compounds"),
  });
  const allFeaturesExportGroups = buildFeatureExportGroups(results, {
    getFeatureLabel: (_, featureIndex) => `Feature ${featureIndex + 1}`,
    getFeatureCompounds: (feature) =>
      flattenGroupCompounds(feature.adductGroups, "compounds"),
    getFeatureMeta: (feature) => ({
      experimentalMz: feature.feature?.mzValue,
      experimentalCcs: feature.feature?.ccsValue,
      detectedAdduct: feature.detectedAdduct,
    }),
  });
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

  const featureTabItems = results.map((featureObj, featureIndex) => ({
    key: `im-feature-tab-${featureIndex}`,
    label: `Feature ${featureIndex + 1} | m/z ${formatFeatureNumber(
      featureObj.feature?.mzValue,
      4
    )} | CCS ${formatFeatureNumber(featureObj.feature?.ccsValue, 2)} Å²`,
    matchCount: flattenGroupCompounds(featureObj.adductGroups, "compounds")
      .length,
    detectedAdduct: featureObj.detectedAdduct,
  }));

  return (
    <div className="page">
      {loading && (
        <div className="spinner-overlay">
          <div className="spinner" />
        </div>
      )}

      <header className="title-header">
        <span className="title-text">IM-MS Search</span>
      </header>

      <div
        className="page outer-container"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="search-form-grid">
            <TextBoxInput
              label="Experimental m/z Values"
              name="mzValues"
              value={formState.mzValues}
              onChange={handleChange}
              required
              error={fieldErrors.mzValues}
            />

            <TextBoxInput
              label="CCS Values (Å²)"
              name="ccsValues"
              value={formState.ccsValues}
              onChange={handleChange}
              required
              error={fieldErrors.ccsValues}
              helperText="One CCS value per m/z entry (same order)."
            />

            <ToleranceRadio
              label="m/z Tolerance"
              toleranceValue={formState.mzTolerance}
              mzToleranceMode={formState.mzToleranceMode}
              onChange={handleChange}
              inputName="mzTolerance"
              modeName="mzToleranceMode"
              required
              error={fieldErrors.mzTolerance}
            />

            <ToleranceRadio
              label="CCS Tolerance"
              toleranceValue={formState.ccsTolerance}
              mzToleranceMode={formState.ccsToleranceMode}
              onChange={handleChange}
              unitOptions={CCS_TOLERANCE_MODE_OPTIONS}
              inputName="ccsTolerance"
              modeName="ccsToleranceMode"
              required
              error={fieldErrors.ccsTolerance}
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

            <GroupRadio
              label="Buffer Gas"
              name="bufferGas"
              value={formState.bufferGas}
              options={["N2", "He"]}
              onChange={handleChange}
              error={fieldErrors.bufferGas}
            />

            <GroupRadio
              label="Metabolites"
              name="metaboliteType"
              value={formState.metaboliteType}
              options={METABOLITE_TYPE_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.metaboliteType}
            />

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
              label="Adducts"
              selectedAdducts={formState.adducts}
              onSelectionChange={handleAdductsChange}
              ionizationMode={formState.ionizationMode}
              adductsEndpoint="metadata/ccs-adducts"
              name="adducts"
              required
              error={fieldErrors.adducts}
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
            {results.length > 0 ? (
              <>
                <ResultsSummary
                  results={allFeaturesSummaryResults}
                  exportGroups={allFeaturesExportGroups}
                  matchedAdductCount={matchedFeatureCount}
                  totalAdductCount={results.length}
                  progressLabel="Features with matches"
                  filename="imms_all_features_export.csv"
                />

                <FeatureTabsBar
                  items={featureTabItems}
                  activeIndex={activeFeatureIndex}
                  onSelect={setActiveFeatureIndex}
                />

                <div className="feature-tab-panel">
                  <ResultsSummary
                    results={activeFeatureView.summaryResults}
                    matchedAdductCount={activeFeatureView.matchedGroupCount}
                    totalAdductCount={submittedAdducts.length}
                    detectedLabel={activeFeatureView.detectedAdduct}
                    filename={`imms_feature_${activeFeatureIndex + 1}_export.csv`}
                  />

                  {!activeFeatureView.hasCompounds && (
                    <p className="no-results">
                      No results found for this feature.
                    </p>
                  )}

                  {activeFeatureView.displayGroups.map((group) => (
                    <ResultsDropdownGroup
                      key={`${searchRunId}-${activeFeatureIndex}-${group.adduct}`}
                      resetKey={`${searchRunId}-${activeFeatureIndex}`}
                      adduct={group.adduct}
                      compounds={group.compounds}
                      detected={group.detected}
                      tableProps={{
                        forceColumns: ["dbCcs", "ccsError", "ccsErrorPct"],
                      }}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="no-results">No features returned.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ImMsSearch;
