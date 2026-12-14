import { useState, useEffect } from "react";
import axios from "axios";
import AdductsCheckboxes from "../../components/search/AdductsCheckboxes.jsx";
import DatabasesCheckboxes from "../../components/search/DatabasesCheckboxes.jsx";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup.jsx";
import ResultsSummary from "../../components/search/ResultsSummary.jsx";
import TextBoxInput from "../../components/search/TextBoxInput.jsx";
import GroupRadio from "../../components/search/GroupRadio.jsx";
import ToleranceRadio from "../../components/search/ToleranceRadio.jsx";
import { formatApiError } from "../../utils/apiError";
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
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
  RELATIVE_TOLERANCE_MODE_OPTIONS,
} from "../../utils/searchOptions";
import {
  buildGroupedResultsView,
  buildFeatureSummaryResults,
  countMatchedGroups,
  flattenGroupCompounds,
} from "../../utils/resultsSummary";
import { parseFlexibleNumber, parseRequiredNumberList } from "../../utils/numberParsing";

const formatFeatureNumber = (value, digits = 4) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(digits) : "N/A";
};

const ImMsSearch = () => {
  const createInitialFormState = () => ({
    mzValues: "",
    ccsValues: "",
    mzTolerance: "",
    mzToleranceMode: "PPM",
    ccsTolerance: "",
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

  const loadDemoData = () => {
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
  };

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);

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

  const handleAdductsChange = (adducts) => {
    setFormState((prev) => ({ ...prev, adducts }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const mzValues = parseRequiredNumberList(formState.mzValues);
    const ccsValues = parseRequiredNumberList(formState.ccsValues);

    if (!mzValues.length || !ccsValues.length) {
      alert("Experimental m/z values and CCS values are required.");
      return;
    }

    if (mzValues.length !== ccsValues.length) {
      alert("Experimental m/z values and CCS values must have the same length.");
      return;
    }

    setLoading(true);

    const formattedData = {
      mzValues,
      ccsValues,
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
      adducts: formState.adducts,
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
      console.log(rawResults);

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
      setActiveFeatureIndex(0);
      setShowResults(true);
    } catch (error) {
      console.error("Error submitting search:", error.response || error);
      alert(formatApiError(error, { action: "submit your search" }));
    } finally {
      setLoading(false);
    }
  };

  const activeFeature = results[activeFeatureIndex] || null;
  const activeFeatureView = buildGroupedResultsView(
    activeFeature?.adductGroups,
    formState.adducts,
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
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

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
        className="page outer-container row"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit}>
          <div className="grid-container-search-flow">
            <TextBoxInput
              label="Experimental m/z Values"
              name="mzValues"
              value={formState.mzValues}
              onChange={handleChange}
              required
            />

            <TextBoxInput
              label="CCS Values"
              name="ccsValues"
              value={formState.ccsValues}
              onChange={handleChange}
              required
            />

            <ToleranceRadio
              label="Tolerance"
              toleranceValue={formState.mzTolerance}
              mzToleranceMode={formState.mzToleranceMode}
              onChange={handleChange}
              inputName="mzTolerance"
              modeName="mzToleranceMode"
            />

            <ToleranceRadio
              label="CCS Tolerance"
              toleranceValue={formState.ccsTolerance}
              mzToleranceMode={formState.ccsToleranceMode}
              onChange={handleChange}
              unitOptions={RELATIVE_TOLERANCE_MODE_OPTIONS}
              inputName="ccsTolerance"
              modeName="ccsToleranceMode"
            />

            <GroupRadio
              label="Chemical Alphabet"
              name="formulaType"
              value={formState.formulaType}
              options={CHEMICAL_ALPHABET_OPTIONS}
              onChange={handleChange}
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
            />

            <GroupRadio
              label="Metabolites"
              name="metaboliteType"
              value={formState.metaboliteType}
              options={METABOLITE_TYPE_OPTIONS}
              onChange={handleChange}
            />

            <DatabasesCheckboxes
              selectedDatabases={formState.databases}
              onChange={handleChange}
            />

            <GroupRadio
              label="Ionization Mode"
              name="ionizationMode"
              value={formState.ionizationMode}
              options={IONIZATION_MODE_OPTIONS}
              onChange={handleChange}
            />

            <AdductsCheckboxes
              label="Adducts"
              selectedAdducts={formState.adducts}
              onSelectionChange={handleAdductsChange}
              ionizationMode={formState.ionizationMode}
              adductsEndpoint="metadata/ccs-adducts"
              name="adducts"
            />
          </div>

          <div className="form-buttons-container center-button">
            <button type="submit">
              Submit
            </button>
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
            {results.length > 0 ? (
              <>
                <ResultsSummary
                  results={allFeaturesSummaryResults}
                  matchedAdductCount={matchedFeatureCount}
                  totalAdductCount={results.length}
                  progressLabel="Features with matches"
                  filename="imms_all_features_export.csv"
                />

                <div className="feature-tabs" role="tablist">
                  {results.map((featureObj, featureIndex) => (
                    <button
                      key={`im-feature-tab-${featureIndex}`}
                      type="button"
                      className={`feature-tab ${
                        featureIndex === activeFeatureIndex ? "active" : ""
                      }`}
                      onClick={() => setActiveFeatureIndex(featureIndex)}
                    >
                      <span>
                        Feature {featureIndex + 1} | m/z{" "}
                        {formatFeatureNumber(featureObj.feature?.mzValue, 4)} |
                        CCS {formatFeatureNumber(featureObj.feature?.ccsValue, 2)}
                      </span>
                      {featureObj.detectedAdduct && (
                        <span className="feature-tab-detected">
                          Detected: {featureObj.detectedAdduct}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="feature-tab-panel">
                  <ResultsSummary
                    results={activeFeatureView.summaryResults}
                    matchedAdductCount={activeFeatureView.matchedGroupCount}
                    totalAdductCount={formState.adducts.length}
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
                      key={`${activeFeatureIndex}-${group.adduct}`}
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
