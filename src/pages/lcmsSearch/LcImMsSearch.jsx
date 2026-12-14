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
  CHROMATOGRAPHY_MODE_OPTIONS,
  DEFAULT_CHROMATOGRAPHY_MODE,
  DEFAULT_MODIFIER_TYPE,
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
  MODIFIER_OPTIONS,
  RELATIVE_TOLERANCE_MODE_OPTIONS,
} from "../../utils/searchOptions";
import {
  buildGroupedResultsView,
  buildFeatureSummaryResults,
  countMatchedGroups,
  flattenGroupCompounds,
} from "../../utils/resultsSummary";
import {
  parseCompositeSpectra,
  parseFlexibleNumber,
  parseRequiredNumberList,
  serializeCompositeSpectraForInput,
} from "../../utils/numberParsing";

const formatFeatureNumber = (value, digits = 4) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(digits) : "N/A";
};

const LcImMsSearch = () => {
  const createInitialFormState = () => ({
    mzValues: "",
    ccsValues: "",
    rtValues: "",
    compositeSpectrum: "",
    mzTolerance: "",
    mzToleranceMode: "PPM",
    ccsTolerance: "",
    ccsToleranceMode: "PERCENTAGE",
    formulaType: DEFAULT_CHEMICAL_ALPHABET,
    deuterium: false,
    bufferGas: "N2",
    modifierType: DEFAULT_MODIFIER_TYPE,
    chromatographyMode: DEFAULT_CHROMATOGRAPHY_MODE,
    metaboliteType: "ALL",
    databases: DEFAULT_DATABASES,
    ionizationMode: "POSITIVE",
    adducts: [],
  });

  const [formState, setFormState] = useState(createInitialFormState);

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);

  const loadDemoData = () => {
    setFormState({
      mzValues: ["790.63203", "812.61397", "782.56943", "804.55137"].join(
        "\n"
      ),
      ccsValues: ["291.175", "299.553", "294.385", "300.53"].join("\n"),
      rtValues: ["6.0", "6.0", "5.0", "5.0"].join("\n"),
      compositeSpectrum: serializeCompositeSpectraForInput([
        {
          790.63203: 100.0,
          812.61397: 42.0,
        },
        {
          812.61397: 100.0,
          790.63203: 37.5,
        },
        {
          782.56943: 100.0,
          804.55137: 44.0,
        },
        {
          804.55137: 100.0,
          782.56943: 39.5,
        },
      ]),
      mzTolerance: "5",
      mzToleranceMode: "PPM",
      ccsTolerance: "1.5",
      ccsToleranceMode: "PERCENTAGE",
      formulaType: "CHNOPS",
      deuterium: false,
      bufferGas: "N2",
      modifierType: DEFAULT_MODIFIER_TYPE,
      chromatographyMode: DEFAULT_CHROMATOGRAPHY_MODE,
      metaboliteType: "ALL",
      databases: DEFAULT_DATABASES,
      ionizationMode: "POSITIVE",
      adducts: ["[M+H]+", "[M+Na]+"],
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
      setFormState((prev) => ({ ...prev, [name]: value || "" }));
    }
  };

  const handleAdductsChange = (adducts) => {
    setFormState((prev) => ({ ...prev, adducts }));
  };

  const parseCompositeSpectrum = (value) => {
    const trimmed = value?.trim();
    if (!trimmed) return [];

    const { spectra, invalids } = parseCompositeSpectra(trimmed);
    if (invalids.length) {
      throw new Error("Composite spectra contain invalid peak entries.");
    }
    return spectra;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const mzValues = parseRequiredNumberList(formState.mzValues);
    const ccsValues = parseRequiredNumberList(formState.ccsValues);
    const rtValues = parseRequiredNumberList(formState.rtValues);
    let compositeSpectrum = [];

    try {
      compositeSpectrum = parseCompositeSpectrum(formState.compositeSpectrum);
    } catch (error) {
      console.error("Invalid composite spectra:", error);
      alert(
        "Composite spectra must use m/z:intensity peaks separated by new lines or semicolons, with blank lines between feature spectra."
      );
      return;
    }

    if (!mzValues.length || !ccsValues.length || !rtValues.length) {
      alert("Experimental m/z values, CCS values, and RT values are all required.");
      return;
    }

    if (
      mzValues.length !== ccsValues.length ||
      mzValues.length !== rtValues.length
    ) {
      alert("Experimental m/z values, CCS values, and RT values must have the same length.");
      return;
    }

    const formattedData = {
      mzValues,
      ccsValues,
      rtValues,
      compositeSpectrum,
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
      experimentParameters: {
        ionMode: formState.ionizationMode,
        modifierType: formState.modifierType,
        chromatographyMode: formState.chromatographyMode,
      },
    };

    setLoading(true);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}lcimms-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data;
      const features = Array.isArray(rawResults?.imFeatures)
        ? rawResults.imFeatures
        : Array.isArray(rawResults)
        ? rawResults
        : [];

      const normalizedFeatures = features.map((feature, featureIndex) => {
        const featureCcsValue = Number(feature?.feature?.ccsValue);

        const adductGroups = (feature.annotationsByAdducts || []).map(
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
          feature: feature.feature,
          detectedAdduct: feature.detectedAdduct || null,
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
        <span className="title-text">LC-IM-MS Search</span>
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

            <TextBoxInput
              label="RT Values"
              name="rtValues"
              value={formState.rtValues}
              onChange={handleChange}
              required
            />

            <TextBoxInput
              label="Composite Spectra (optional)"
              name="compositeSpectrum"
              value={formState.compositeSpectrum}
              onChange={handleChange}
              validationMode="compositeSpectrum"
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
              label="Chromatography Mode"
              name="chromatographyMode"
              value={formState.chromatographyMode}
              options={CHROMATOGRAPHY_MODE_OPTIONS}
              onChange={handleChange}
            />

            <GroupRadio
              label="Modifiers"
              name="modifierType"
              value={formState.modifierType}
              options={MODIFIER_OPTIONS}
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
                  filename="lcimms_all_features_export.csv"
                />

                <div className="feature-tabs" role="tablist">
                  {results.map((featureObj, featureIndex) => (
                    <button
                      key={`lcim-feature-tab-${featureIndex}`}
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
                    filename={`lcimms_feature_${activeFeatureIndex + 1}_export.csv`}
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
                        forceColumns: [
                          "rtScore",
                          "adductScore",
                          "ionizationScore",
                          "dbCcs",
                          "ccsError",
                          "ccsErrorPct",
                        ],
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

export default LcImMsSearch;
