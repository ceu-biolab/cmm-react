import { useEffect, useState } from "react";
import axios from "axios";
import AdductsCheckboxes from "../../components/search/AdductsCheckboxes.jsx";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup.jsx";
import ResultsSummary from "../../components/search/ResultsSummary.jsx";
import TextInput from "../../components/search/TextInput.jsx";
import TextBoxInput from "../../components/search/TextBoxInput.jsx";
import GroupRadio from "../../components/search/GroupRadio.jsx";
import ToleranceRadio from "../../components/search/ToleranceRadio.jsx";
import FormErrorBanner from "../../components/search/FormErrorBanner.jsx";
import FeatureTabsBar from "../../components/search/FeatureTabsBar.jsx";
import { buildValidationError, parseApiError } from "../../utils/apiError";
import { validateToleranceValue } from "../../utils/toleranceValidation";
import { defaultCeMsBuffers, getCeMsBuffers } from "../../utils/cemsBuffers";
import { toCeMsApiPolarity } from "../../utils/ceMsOptions";
import { normalizeAnnotation } from "../../utils/resultNormalization";
import {
  CHEMICAL_ALPHABET_OPTIONS,
  DEFAULT_CHEMICAL_ALPHABET,
  toDeuteriumAwareAlphabet,
} from "../../utils/chemicalAlphabet";
import {
  CEMS_POLARITY_OPTIONS,
  DEFAULT_CEMS_TOLERANCE,
  DEFAULT_MZ_TOLERANCE,
  EFF_MOB_TOLERANCE_MODE_OPTIONS,
  IONIZATION_MODE_OPTIONS,
  MZ_TOLERANCE_MODE_OPTIONS,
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

const CeMsEffMobSearch = () => {
  const createInitialFormState = () => ({
    mzValues: "",
    effectiveMobilities: "",
    mzTolerance: DEFAULT_MZ_TOLERANCE,
    mzToleranceMode: "PPM",
    effectiveMobilityTolerance: DEFAULT_CEMS_TOLERANCE,
    effectiveMobilityToleranceMode: "PERCENTAGE",
    bufferCode: "",
    temperature: "",
    polarity: "",
    formulaType: DEFAULT_CHEMICAL_ALPHABET,
    deuterium: false,
    ionizationMode: "POSITIVE",
    adducts: [],
  });

  const [formState, setFormState] = useState(createInitialFormState);
  const [results, setResults] = useState([]);
  const [submittedAdducts, setSubmittedAdducts] = useState([]);
  const [searchRunId, setSearchRunId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [bufferOptions, setBufferOptions] = useState(defaultCeMsBuffers);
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
      mzValues: ["291.1299", "298.098", "308.094", "316.2488", "55.055"].join(
        "\n"
      ),
      effectiveMobilities: ["1174", "1060", "646", "931", "3192"].join("\n"),
      mzTolerance: "10",
      mzToleranceMode: "PPM",
      effectiveMobilityTolerance: "10",
      effectiveMobilityToleranceMode: "PERCENTAGE",
      bufferCode: "FORMIC_ACID_1M",
      temperature: "20",
      polarity: "Direct",
      formulaType: "CHNOPS",
      deuterium: false,
      ionizationMode: "POSITIVE",
      adducts: ["[M+H]+", "[M+2H]2+", "[M+Na]+", "[M+K]+", "[M+NH4]+"],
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

  useEffect(() => {
    let mounted = true;
    getCeMsBuffers().then((buffers) => {
      if (!mounted) return;
      setBufferOptions(buffers && buffers.length ? buffers : defaultCeMsBuffers);
    });

    return () => {
      mounted = false;
    };
  }, []);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    clearFieldError(name);

    if (type === "checkbox") {
      setFormState((prev) => ({ ...prev, [name]: checked }));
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
    const parsedMob = parseNumberList(formState.effectiveMobilities);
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

    if (parsedMob.invalids.length) {
      nextErrors.effectiveMobilities = `Invalid effective mobility entries: ${parsedMob.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedMob.values.length) {
      nextErrors.effectiveMobilities =
        "Enter at least one effective mobility value.";
    }

    if (
      !nextErrors.mzValues &&
      !nextErrors.effectiveMobilities &&
      parsedMz.values.length !== parsedMob.values.length
    ) {
      nextErrors.effectiveMobilities = `Entered ${parsedMob.values.length} mobility values for ${parsedMz.values.length} m/z values — counts must match.`;
    }

    const mzTolErr = validateToleranceValue(
      formState.mzTolerance,
      formState.mzToleranceMode
    );
    if (mzTolErr) nextErrors.mzTolerance = mzTolErr;

    const mobTolErr = validateToleranceValue(
      formState.effectiveMobilityTolerance,
      formState.effectiveMobilityToleranceMode,
      { unitOptions: EFF_MOB_TOLERANCE_MODE_OPTIONS }
    );
    if (mobTolErr) nextErrors.effectiveMobilityTolerance = mobTolErr;

    if (!formState.bufferCode) {
      nextErrors.bufferCode = "Select a background electrolyte buffer.";
    }

    const tempVal = parseFlexibleNumber(formState.temperature);
    if (tempVal === null || tempVal <= 0) {
      nextErrors.temperature = "Enter a valid positive temperature (°C).";
    }

    if (!formState.polarity) {
      nextErrors.polarity = "Select a separation polarity.";
    }

    if (!formState.adducts.length) {
      nextErrors.adducts = "Select at least one adduct.";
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
      effectiveMobilities: parsedMob.values,
      mzTolerance: parseFlexibleNumber(formState.mzTolerance),
      mzToleranceMode: formState.mzToleranceMode,
      effectiveMobilityTolerance: parseFlexibleNumber(
        formState.effectiveMobilityTolerance
      ),
      effectiveMobilityToleranceMode: formState.effectiveMobilityToleranceMode,
      bufferCode: formState.bufferCode,
      temperature: tempVal,
      polarity: toCeMsApiPolarity(formState.polarity),
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      ionizationMode: formState.ionizationMode,
      adducts: adductsSnapshot,
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}cems-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data || {};
      const features =
        rawResults.ceFeatures?.map((item, featureIndex) => {
          const annotationsByAdducts =
            item.annotationsByAdducts?.map((adductGroup, adductIndex) => ({
              adduct: adductGroup.adduct,
              annotations:
                adductGroup.annotations?.map((annotation, annotationIndex) =>
                  normalizeAnnotation(
                    annotation,
                    `${featureIndex}-${adductIndex}-${annotationIndex}`
                  )
                ) || [],
            })) || [];

          return {
            mzValue: item.feature?.mzValue,
            effectiveMobility: item.feature?.effectiveMobility,
            annotationsByAdducts,
          };
        }) || [];

      setResults(features);
      setSubmittedAdducts(adductsSnapshot);
      setActiveFeatureIndex(0);
      setSearchRunId((id) => id + 1);
      setShowResults(true);
    } catch (error) {
      const parsed = parseApiError(error, {
        action: "run CE-MS effective mobility search",
      });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const activeFeatureView = buildGroupedResultsView(
    results[activeFeatureIndex]?.annotationsByAdducts,
    submittedAdducts,
    {
      labelKey: "adduct",
      compoundsKey: "annotations",
      fallbackLabel: "Adduct",
    }
  );
  const allFeaturesSummaryResults = buildFeatureSummaryResults(results, {
    getFeatureLabel: (_, featureIndex) => `Feature ${featureIndex + 1}`,
    getFeatureCompounds: (feature) =>
      flattenGroupCompounds(feature.annotationsByAdducts, "annotations"),
  });
  const allFeaturesExportGroups = buildFeatureExportGroups(results, {
    getFeatureLabel: (_, featureIndex) => `Feature ${featureIndex + 1}`,
    getFeatureCompounds: (feature) =>
      flattenGroupCompounds(feature.annotationsByAdducts, "annotations"),
    getFeatureMeta: (feature) => ({
      experimentalMz: feature.mzValue,
      experimentalEffMob: feature.effectiveMobility,
    }),
  });
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

  const featureTabItems = results.map((featureObj, featureIndex) => ({
    key: `cems-eff-feature-tab-${featureIndex}`,
    label: `Feature ${featureIndex + 1} | m/z ${formatFeatureNumber(
      featureObj.mzValue,
      4
    )} | μeff ${formatFeatureNumber(
      featureObj.effectiveMobility,
      2
    )} mm²/(kV·min)`,
    matchCount: flattenGroupCompounds(
      featureObj.annotationsByAdducts,
      "annotations"
    ).length,
  }));

  return (
    <div className="page cemspage">
      {loading && (
        <div className="spinner-overlay">
          <div className="spinner" />
        </div>
      )}

      <header className="title-header">
        <span className="title-text">CE-MS Effective Mobility Search</span>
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
              label="Effective Mobilities (mm² / (kV·min))"
              name="effectiveMobilities"
              value={formState.effectiveMobilities}
              onChange={handleChange}
              required
              error={fieldErrors.effectiveMobilities}
              helperText="Enter values in mm² / (kV·min) (e.g. 646 to 3192), not SI m²/(V·s)."
            />

            <ToleranceRadio
              label="m/z Tolerance"
              toleranceValue={formState.mzTolerance}
              mzToleranceMode={formState.mzToleranceMode}
              onChange={handleChange}
              unitOptions={MZ_TOLERANCE_MODE_OPTIONS}
              inputName="mzTolerance"
              modeName="mzToleranceMode"
              required
              error={fieldErrors.mzTolerance}
            />

            <ToleranceRadio
              label="Effective Mobility Tolerance"
              toleranceValue={formState.effectiveMobilityTolerance}
              mzToleranceMode={formState.effectiveMobilityToleranceMode}
              onChange={handleChange}
              unitOptions={EFF_MOB_TOLERANCE_MODE_OPTIONS}
              inputName="effectiveMobilityTolerance"
              modeName="effectiveMobilityToleranceMode"
              required
              error={fieldErrors.effectiveMobilityTolerance}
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
              label="Buffer"
              name="bufferCode"
              value={formState.bufferCode}
              options={bufferOptions}
              onChange={handleChange}
              className="buffer-group-cems"
              required
              error={fieldErrors.bufferCode}
            />

            <GroupRadio
              label="Polarity"
              name="polarity"
              value={formState.polarity}
              options={CEMS_POLARITY_OPTIONS}
              onChange={handleChange}
              required
              error={fieldErrors.polarity}
            />

            <TextInput
              label="Temperature (°C)"
              name="temperature"
              type="number"
              value={formState.temperature}
              onChange={handleChange}
              placeholder="e.g. 20"
              required
              error={fieldErrors.temperature}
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
                  filename="cems_effmob_all_features_export.csv"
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
                    filename={`cems_effmob_feature_${
                      activeFeatureIndex + 1
                    }_export.csv`}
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
                      tableProps={{
                        extraColumns: [
                          {
                            header: "Mobility Error (%)",
                            key: "mobilityErrorPct",
                            type: "number",
                            digits: 4,
                          },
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

export default CeMsEffMobSearch;
