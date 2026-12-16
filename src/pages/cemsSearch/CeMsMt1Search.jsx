import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import AdductsCheckboxes from "../../components/search/AdductsCheckboxes.jsx";
import CeMsCompoundSelector from "../../components/search/CeMsCompoundSelector.jsx";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup.jsx";
import ResultsSummary from "../../components/search/ResultsSummary.jsx";
import TextBoxInput from "../../components/search/TextBoxInput.jsx";
import TextInput from "../../components/search/TextInput.jsx";
import GroupRadio from "../../components/search/GroupRadio.jsx";
import ToleranceRadio from "../../components/search/ToleranceRadio.jsx";
import FormErrorBanner from "../../components/search/FormErrorBanner.jsx";
import FeatureTabsBar from "../../components/search/FeatureTabsBar.jsx";
import { buildValidationError, parseApiError } from "../../utils/apiError";
import { validateToleranceValue } from "../../utils/toleranceValidation";
import { defaultCeMsBuffers, getCeMsBuffers } from "../../utils/cemsBuffers";
import {
  getCeMsAllCompoundNames,
  getCeMsAvailableCompoundNames,
  getCeMsOptions,
  toCeMsApiPolarity,
  toCeMsMetadataIonizationMode,
} from "../../utils/ceMsOptions";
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
  IONIZATION_MODE_OPTIONS,
  MT_TOLERANCE_MODE_OPTIONS,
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

const normalizeTextKey = (value) => String(value ?? "").trim().toLowerCase();

const CeMsMt1Search = () => {
  const createInitialFormState = () => ({
    mzValues: "",
    migrationTimes: "",
    mzTolerance: DEFAULT_MZ_TOLERANCE,
    mzToleranceMode: "PPM",
    migrationTimeTolerance: DEFAULT_CEMS_TOLERANCE,
    mtToleranceMode: "PERCENTAGE",
    bufferCode: "",
    temperature: "",
    polarity: "",
    marker: "",
    markerTime: "",
    capillaryLength: "",
    capillaryVoltage: "",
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
  const [ceMsOptions, setCeMsOptions] = useState(null);
  const [ceMsOptionsError, setCeMsOptionsError] = useState(false);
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
      mzTolerance: "10",
      mzToleranceMode: "PPM",
      migrationTimes: ["11.56", "13.65", "15.62", "12.59", "6.99"].join("\n"),
      migrationTimeTolerance: "10",
      mtToleranceMode: "PERCENTAGE",
      bufferCode: "FORMIC_ACID_1M",
      temperature: "20",
      polarity: "Direct",
      marker: "L-Methionine sulfone",
      markerTime: "14.24",
      capillaryLength: "1000",
      capillaryVoltage: "30",
      formulaType: "CHNOPS",
      deuterium: false,
      ionizationMode: "POSITIVE",
      adducts: [
        "[M+H]+",
        "[M+2H]2+",
        "[M+Na]+",
        "[M+K]+",
        "[M+NH4]+",
        "[M+H-H2O]+",
      ],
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

  useEffect(() => {
    let mounted = true;

    getCeMsOptions()
      .then((options) => {
        if (!mounted) return;
        setCeMsOptions(options);
        setCeMsOptionsError(false);
      })
      .catch(() => {
        if (!mounted) return;
        setCeMsOptionsError(true);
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
    const parsedMt = parseNumberList(formState.migrationTimes);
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

    if (parsedMt.invalids.length) {
      nextErrors.migrationTimes = `Invalid MT entries: ${parsedMt.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedMt.values.length) {
      nextErrors.migrationTimes = "Enter at least one migration time (min).";
    } else if (parsedMt.values.some((v) => v <= 0)) {
      nextErrors.migrationTimes =
        "All migration times must be greater than 0 min.";
    }

    if (
      !nextErrors.mzValues &&
      !nextErrors.migrationTimes &&
      parsedMz.values.length !== parsedMt.values.length
    ) {
      nextErrors.migrationTimes = `Entered ${parsedMt.values.length} MT values for ${parsedMz.values.length} m/z values — counts must match.`;
    }

    const mzTolErr = validateToleranceValue(
      formState.mzTolerance,
      formState.mzToleranceMode
    );
    if (mzTolErr) nextErrors.mzTolerance = mzTolErr;

    const mtTolErr = validateToleranceValue(
      formState.migrationTimeTolerance,
      formState.mtToleranceMode,
      { unitOptions: MT_TOLERANCE_MODE_OPTIONS }
    );
    if (mtTolErr) nextErrors.migrationTimeTolerance = mtTolErr;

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

    if (!formState.marker.trim()) {
      nextErrors.marker = "Select a marker compound.";
    }

    const markerTimeVal = parseFlexibleNumber(formState.markerTime);
    if (markerTimeVal === null || markerTimeVal <= 0) {
      nextErrors.markerTime = "Enter a valid positive marker time (min).";
    }

    const capLenVal = parseFlexibleNumber(formState.capillaryLength);
    if (capLenVal === null || capLenVal <= 0) {
      nextErrors.capillaryLength =
        "Enter a valid positive capillary length (mm).";
    }

    const capVoltVal = parseFlexibleNumber(formState.capillaryVoltage);
    if (capVoltVal === null || capVoltVal <= 0) {
      nextErrors.capillaryVoltage =
        "Enter a valid positive capillary voltage (kV).";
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
      migrationTimes: parsedMt.values,
      mzTolerance: parseFlexibleNumber(formState.mzTolerance),
      mzToleranceMode: formState.mzToleranceMode,
      migrationTimeTolerance: parseFlexibleNumber(
        formState.migrationTimeTolerance
      ),
      mtToleranceMode: formState.mtToleranceMode,
      bufferCode: formState.bufferCode,
      temperature: tempVal,
      polarity: toCeMsApiPolarity(formState.polarity),
      marker: formState.marker.trim(),
      markerTime: markerTimeVal,
      capillaryLength: capLenVal,
      capillaryVoltage: capVoltVal,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      ionizationMode: formState.ionizationMode,
      adducts: adductsSnapshot,
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}cems-1-marker`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );
      const rawResults = response.data || {};

      const features =
        rawResults.ceFeatures?.map((item, featureIndex) => {
          const annotationsByAdducts =
            item.annotationsByAdducts?.map((adductGroup, adductIndex) => {
              const annotations =
                adductGroup.annotations?.map((annotation, annotationIndex) =>
                  normalizeAnnotation(
                    annotation,
                    `${featureIndex}-${adductIndex}-${annotationIndex}`
                  )
                ) || [];

              return { adduct: adductGroup.adduct, annotations };
            }) || [];

          return {
            feature: item.feature,
            submittedMt: parsedMt.values[featureIndex] ?? null,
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
        action: "run CE-MS 1-marker search",
      });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const compoundFilters = useMemo(
    () => ({
      bufferCode: formState.bufferCode,
      temperature: formState.temperature
        ? parseFlexibleNumber(formState.temperature)
        : null,
      polarity: toCeMsApiPolarity(formState.polarity),
      ionizationMode: toCeMsMetadataIonizationMode(formState.ionizationMode),
    }),
    [
      formState.bufferCode,
      formState.temperature,
      formState.polarity,
      formState.ionizationMode,
    ]
  );

  const allMarkerCompounds = useMemo(
    () => getCeMsAllCompoundNames(ceMsOptions, "markerCompounds"),
    [ceMsOptions]
  );

  const availableMarkerCompounds = useMemo(
    () =>
      getCeMsAvailableCompoundNames(
        ceMsOptions,
        "markerCompounds",
        compoundFilters
      ),
    [ceMsOptions, compoundFilters]
  );

  useEffect(() => {
    if (!ceMsOptions || !formState.marker) {
      return;
    }

    const availableLookup = new Set(
      availableMarkerCompounds.map(normalizeTextKey)
    );
    if (availableLookup.has(normalizeTextKey(formState.marker))) {
      return;
    }

    setFormState((prev) => (prev.marker ? { ...prev, marker: "" } : prev));
  }, [availableMarkerCompounds, ceMsOptions, formState.marker]);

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
      experimentalMz: feature.feature?.mzValue,
      experimentalMt: feature.submittedMt,
      experimentalEffMob: feature.feature?.effectiveMobility,
    }),
  });
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

  const featureTabItems = results.map((featureObj, featureIndex) => ({
    key: `cems-mt1-feature-tab-${featureIndex}`,
    label: `Feature ${featureIndex + 1} | m/z ${formatFeatureNumber(
      featureObj.feature?.mzValue,
      4
    )} | MT ${formatFeatureNumber(featureObj.submittedMt, 2)} min`,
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
        <span className="title-text">CE-MS MT 1 Marker Search</span>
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
              label="Migration Times (min)"
              name="migrationTimes"
              value={formState.migrationTimes}
              onChange={handleChange}
              required
              error={fieldErrors.migrationTimes}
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
              label="MT Tolerance"
              toleranceValue={formState.migrationTimeTolerance}
              mzToleranceMode={formState.mtToleranceMode}
              onChange={handleChange}
              unitOptions={MT_TOLERANCE_MODE_OPTIONS}
              inputName="migrationTimeTolerance"
              modeName="mtToleranceMode"
              required
              error={fieldErrors.migrationTimeTolerance}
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

            {ceMsOptions && allMarkerCompounds.length && !ceMsOptionsError ? (
              <CeMsCompoundSelector
                label="Marker Compound"
                name="marker"
                value={formState.marker}
                onChange={handleChange}
                options={allMarkerCompounds}
                availableOptions={availableMarkerCompounds}
                searchPlaceholder="Search marker compounds"
                required
                error={fieldErrors.marker}
              />
            ) : (
              <TextInput
                label="Marker Compound"
                name="marker"
                value={formState.marker}
                onChange={handleChange}
                placeholder="e.g. L-Methionine sulfone"
                required
                error={fieldErrors.marker}
              />
            )}

            <TextInput
              label="Marker Time (min)"
              name="markerTime"
              type="number"
              value={formState.markerTime}
              onChange={handleChange}
              placeholder="e.g. 14.24"
              required
              error={fieldErrors.markerTime}
            />

            <TextInput
              label="Capillary Length (mm)"
              name="capillaryLength"
              type="number"
              value={formState.capillaryLength}
              onChange={handleChange}
              placeholder="e.g. 1000"
              required
              error={fieldErrors.capillaryLength}
            />

            <TextInput
              label="Capillary Voltage (kV)"
              name="capillaryVoltage"
              type="number"
              value={formState.capillaryVoltage}
              onChange={handleChange}
              placeholder="e.g. 30"
              required
              error={fieldErrors.capillaryVoltage}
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
            {Array.isArray(results) && results.length > 0 ? (
              <>
                <ResultsSummary
                  results={allFeaturesSummaryResults}
                  exportGroups={allFeaturesExportGroups}
                  matchedAdductCount={matchedFeatureCount}
                  totalAdductCount={results.length}
                  progressLabel="Features with matches"
                  filename="cems_mt1_all_features_export.csv"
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
                    filename={`cems_mt1_feature_${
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
                            header: "Relative MT",
                            key: "relativeMt",
                            type: "number",
                            digits: 4,
                          },
                          {
                            header: "Absolute MT (min)",
                            key: "absoluteMt",
                            type: "number",
                            digits: 4,
                          },
                          {
                            header: "RMT Error (%)",
                            key: "rmtErrorPct",
                            type: "number",
                            digits: 4,
                          },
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

export default CeMsMt1Search;
