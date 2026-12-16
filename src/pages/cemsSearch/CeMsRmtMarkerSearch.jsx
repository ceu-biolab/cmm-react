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
  MZ_TOLERANCE_MODE_OPTIONS,
  RMT_TOLERANCE_MODE_OPTIONS,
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

const DEMO_ADDUCTS = [
  "[M+H]+",
  "[M+2H]2+",
  "[M+Na]+",
  "[M+K]+",
  "[M+NH4]+",
  "[M+H-H2O]+",
];

const formatFeatureNumber = (value, digits = 4) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(digits) : "N/A";
};

const normalizeTextKey = (value) => String(value ?? "").trim().toLowerCase();

const createInitialFormState = (markerCount) => ({
  mzValues: "",
  relativeMigrationTimes: "",
  mzTolerance: DEFAULT_MZ_TOLERANCE,
  mzToleranceMode: "PPM",
  rmtTolerance: DEFAULT_CEMS_TOLERANCE,
  rmtToleranceMode: "PERCENTAGE",
  bufferCode: "",
  temperature: "",
  polarity: "",
  rmtReference: "",
  marker: "",
  markerTime: "",
  marker1: "",
  marker1Time: "",
  marker2: "",
  marker2Time: "",
  capillaryLength: "",
  capillaryVoltage: "",
  formulaType: DEFAULT_CHEMICAL_ALPHABET,
  deuterium: false,
  ionizationMode: "POSITIVE",
  adducts: [],
  markerCount,
});

const createDemoFormState = (markerCount) => ({
  ...createInitialFormState(markerCount),
  mzValues: ["291.1299", "298.098", "308.094", "316.2488", "55.055"].join("\n"),
  relativeMigrationTimes: ["0.85", "0.86", "1.07", "0.93", "0.42"].join("\n"),
  mzTolerance: "10",
  mzToleranceMode: "PPM",
  rmtTolerance: "10",
  rmtToleranceMode: "PERCENTAGE",
  bufferCode: "FORMIC_ACID_1M",
  temperature: "20",
  polarity: "Direct",
  rmtReference: "L-Methionine sulfone",
  marker: markerCount === 1 ? "L-Methionine sulfone" : "",
  markerTime: markerCount === 1 ? "14.24" : "",
  marker1: markerCount === 2 ? "L-Methionine sulfone" : "",
  marker1Time: markerCount === 2 ? "14.24" : "",
  marker2: markerCount === 2 ? "Hippuric acid" : "",
  marker2Time: markerCount === 2 ? "25.29" : "",
  capillaryLength: markerCount === 1 ? "1000" : "",
  capillaryVoltage: markerCount === 1 ? "30" : "",
  formulaType: "CHNOPS",
  adducts: DEMO_ADDUCTS,
});

const getPageCopy = (markerCount) => {
  if (markerCount === 1) {
    return {
      title: "CE-MS RMT 1 Marker Search",
      endpoint: "cems-rmt-1-marker",
      tabKey: "cems-rmt1",
      allFeaturesFilename: "cems_rmt1_marker_all_features_export.csv",
      featureFilenamePrefix: "cems_rmt1_marker_feature",
    };
  }

  return {
    title: "CE-MS RMT 2 Markers Search",
    endpoint: "cems-rmt-2-marker",
    tabKey: "cems-rmt2",
    allFeaturesFilename: "cems_rmt2_markers_all_features_export.csv",
    featureFilenamePrefix: "cems_rmt2_markers_feature",
  };
};

const CeMsRmtMarkerSearch = ({ markerCount }) => {
  const pageCopy = getPageCopy(markerCount);
  const [formState, setFormState] = useState(() =>
    createInitialFormState(markerCount)
  );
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
    setFormState(createDemoFormState(markerCount));
  };

  const clearInput = () => {
    setFormState(createInitialFormState(markerCount));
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
      return;
    }

    setFormState((prev) => ({ ...prev, [name]: value ?? "" }));
  };

  const handleAdductsChange = (adducts) => {
    clearFieldError("adducts");
    setFormState((prev) => ({ ...prev, adducts }));
  };

  const buildPayload = (mzValues, rmtValues, adductsSnapshot, tempVal) => {
    const payload = {
      mzValues,
      mzTolerance: parseFlexibleNumber(formState.mzTolerance),
      mzToleranceMode: formState.mzToleranceMode,
      relativeMigrationTimes: rmtValues,
      rmtTolerance: parseFlexibleNumber(formState.rmtTolerance),
      rmtToleranceMode: formState.rmtToleranceMode,
      bufferCode: formState.bufferCode,
      temperature: tempVal,
      polarity: toCeMsApiPolarity(formState.polarity),
      rmtReference: formState.rmtReference.trim(),
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      ionizationMode: formState.ionizationMode,
      adducts: adductsSnapshot,
    };

    if (markerCount === 1) {
      return {
        ...payload,
        marker: formState.marker.trim(),
        markerTime: parseFlexibleNumber(formState.markerTime),
        capillaryLength: parseFlexibleNumber(formState.capillaryLength),
        capillaryVoltage: parseFlexibleNumber(formState.capillaryVoltage),
      };
    }

    return {
      ...payload,
      marker1: formState.marker1.trim(),
      marker1Time: parseFlexibleNumber(formState.marker1Time),
      marker2: formState.marker2.trim(),
      marker2Time: parseFlexibleNumber(formState.marker2Time),
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const parsedMz = parseNumberList(formState.mzValues);
    const parsedRmt = parseNumberList(formState.relativeMigrationTimes);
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

    if (parsedRmt.invalids.length) {
      nextErrors.relativeMigrationTimes = `Invalid RMT entries: ${parsedRmt.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedRmt.values.length) {
      nextErrors.relativeMigrationTimes =
        "Enter at least one relative migration time (RMT).";
    } else if (parsedRmt.values.some((v) => v <= 0)) {
      nextErrors.relativeMigrationTimes =
        "All RMT values must be greater than 0.";
    }

    if (
      !nextErrors.mzValues &&
      !nextErrors.relativeMigrationTimes &&
      parsedMz.values.length !== parsedRmt.values.length
    ) {
      nextErrors.relativeMigrationTimes = `Entered ${parsedRmt.values.length} RMT values for ${parsedMz.values.length} m/z values — counts must match.`;
    }

    const mzTolErr = validateToleranceValue(
      formState.mzTolerance,
      formState.mzToleranceMode
    );
    if (mzTolErr) nextErrors.mzTolerance = mzTolErr;

    const rmtTolErr = validateToleranceValue(
      formState.rmtTolerance,
      formState.rmtToleranceMode,
      { unitOptions: RMT_TOLERANCE_MODE_OPTIONS }
    );
    if (rmtTolErr) nextErrors.rmtTolerance = rmtTolErr;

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

    if (!formState.rmtReference.trim()) {
      nextErrors.rmtReference = "Select an RMT reference compound.";
    }

    if (markerCount === 1) {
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
    } else {
      if (!formState.marker1.trim()) {
        nextErrors.marker1 = "Select Marker 1.";
      }
      if (!formState.marker2.trim()) {
        nextErrors.marker2 = "Select Marker 2.";
      } else if (
        formState.marker1.trim() &&
        normalizeTextKey(formState.marker1) ===
          normalizeTextKey(formState.marker2)
      ) {
        nextErrors.marker2 = "Marker 1 and Marker 2 must be different compounds.";
      }
      const m1Time = parseFlexibleNumber(formState.marker1Time);
      if (m1Time === null || m1Time <= 0) {
        nextErrors.marker1Time = "Enter a valid positive Marker 1 time (min).";
      }
      const m2Time = parseFlexibleNumber(formState.marker2Time);
      if (m2Time === null || m2Time <= 0) {
        nextErrors.marker2Time = "Enter a valid positive Marker 2 time (min).";
      } else if (m1Time !== null && m1Time === m2Time) {
        nextErrors.marker2Time = "Marker 1 and Marker 2 times must differ.";
      }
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

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}${pageCopy.endpoint}`,
        buildPayload(parsedMz.values, parsedRmt.values, adductsSnapshot, tempVal),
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
            feature: item.feature,
            submittedRmt: parsedRmt.values[featureIndex] ?? null,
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
        action: `run ${pageCopy.title}`,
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
    if (!ceMsOptions) {
      return;
    }

    const availableMarkerLookup = new Set(
      availableMarkerCompounds.map(normalizeTextKey)
    );

    setFormState((prev) => {
      const nextState = { ...prev };
      let changed = false;

      if (
        nextState.rmtReference &&
        !availableMarkerLookup.has(normalizeTextKey(nextState.rmtReference))
      ) {
        nextState.rmtReference = "";
        changed = true;
      }

      if (
        nextState.marker &&
        !availableMarkerLookup.has(normalizeTextKey(nextState.marker))
      ) {
        nextState.marker = "";
        changed = true;
      }

      if (
        nextState.marker1 &&
        !availableMarkerLookup.has(normalizeTextKey(nextState.marker1))
      ) {
        nextState.marker1 = "";
        changed = true;
      }

      if (
        nextState.marker2 &&
        !availableMarkerLookup.has(normalizeTextKey(nextState.marker2))
      ) {
        nextState.marker2 = "";
        changed = true;
      }

      return changed ? nextState : prev;
    });
  }, [availableMarkerCompounds, ceMsOptions]);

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
      experimentalRmt:
        feature.feature?.relativeMigrationTime ?? feature.submittedRmt,
      experimentalEffMob: feature.feature?.effectiveMobility,
    }),
  });
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

  const featureTabItems = results.map((featureObj, featureIndex) => ({
    key: `${pageCopy.tabKey}-feature-tab-${featureIndex}`,
    label: `Feature ${featureIndex + 1} | m/z ${formatFeatureNumber(
      featureObj.feature?.mzValue,
      4
    )} | RMT ${formatFeatureNumber(
      featureObj.feature?.relativeMigrationTime ?? featureObj.submittedRmt,
      3
    )}`,
    matchCount: flattenGroupCompounds(
      featureObj.annotationsByAdducts,
      "annotations"
    ).length,
  }));

  const renderReferenceSelector = () =>
    ceMsOptions && allMarkerCompounds.length && !ceMsOptionsError ? (
      <CeMsCompoundSelector
        label="RMT Reference Compound"
        name="rmtReference"
        value={formState.rmtReference}
        onChange={handleChange}
        options={allMarkerCompounds}
        availableOptions={availableMarkerCompounds}
        searchPlaceholder="Search reference compounds"
        required
        error={fieldErrors.rmtReference}
      />
    ) : (
      <TextInput
        label="RMT Reference Compound"
        name="rmtReference"
        value={formState.rmtReference}
        onChange={handleChange}
        placeholder="e.g. L-Methionine sulfone"
        required
        error={fieldErrors.rmtReference}
      />
    );

  const renderMarkerSelector = (label, name, placeholder) =>
    ceMsOptions && allMarkerCompounds.length && !ceMsOptionsError ? (
      <CeMsCompoundSelector
        label={label}
        name={name}
        value={formState[name]}
        onChange={handleChange}
        options={allMarkerCompounds}
        availableOptions={availableMarkerCompounds}
        searchPlaceholder="Search marker compounds"
        required
        error={fieldErrors[name]}
      />
    ) : (
      <TextInput
        label={label}
        name={name}
        value={formState[name]}
        onChange={handleChange}
        placeholder={placeholder}
        required
        error={fieldErrors[name]}
      />
    );

  return (
    <div className="page cemspage">
      {loading && (
        <div className="spinner-overlay">
          <div className="spinner" />
        </div>
      )}

      <header className="title-header">
        <span className="title-text">{pageCopy.title}</span>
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
              label="Relative Migration Times (RMT)"
              name="relativeMigrationTimes"
              value={formState.relativeMigrationTimes}
              onChange={handleChange}
              required
              error={fieldErrors.relativeMigrationTimes}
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
              label="RMT Tolerance"
              toleranceValue={formState.rmtTolerance}
              mzToleranceMode={formState.rmtToleranceMode}
              onChange={handleChange}
              unitOptions={RMT_TOLERANCE_MODE_OPTIONS}
              inputName="rmtTolerance"
              modeName="rmtToleranceMode"
              required
              error={fieldErrors.rmtTolerance}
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

            {renderReferenceSelector()}

            {markerCount === 1 ? (
              <>
                {renderMarkerSelector(
                  "Marker Compound",
                  "marker",
                  "e.g. L-Methionine sulfone"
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
              </>
            ) : (
              <>
                {renderMarkerSelector(
                  "Marker 1 Compound",
                  "marker1",
                  "e.g. L-Methionine sulfone"
                )}

                <TextInput
                  label="Marker 1 Time (min)"
                  name="marker1Time"
                  type="number"
                  value={formState.marker1Time}
                  onChange={handleChange}
                  placeholder="e.g. 14.24"
                  required
                  error={fieldErrors.marker1Time}
                />

                {renderMarkerSelector(
                  "Marker 2 Compound",
                  "marker2",
                  "e.g. Hippuric acid"
                )}

                <TextInput
                  label="Marker 2 Time (min)"
                  name="marker2Time"
                  type="number"
                  value={formState.marker2Time}
                  onChange={handleChange}
                  placeholder="e.g. 25.29"
                  required
                  error={fieldErrors.marker2Time}
                />
              </>
            )}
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
                  filename={pageCopy.allFeaturesFilename}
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
                    filename={`${pageCopy.featureFilenamePrefix}_${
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

export default CeMsRmtMarkerSearch;
