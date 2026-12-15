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
import { formatApiError } from "../../utils/apiError";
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
  IONIZATION_MODE_OPTIONS,
  MZ_TOLERANCE_MODE_OPTIONS,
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

const CeMsMt1Search = () => {
  const createInitialFormState = () => ({
    mzValues: "",
    migrationTimes: "",
    mzTolerance: "",
    mzToleranceMode: "PPM",
    migrationTimeTolerance: "",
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

  const loadDemoData = () => {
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
  };

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [bufferOptions, setBufferOptions] = useState(defaultCeMsBuffers);
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);
  const [ceMsOptions, setCeMsOptions] = useState(null);
  const [ceMsOptionsError, setCeMsOptionsError] = useState(false);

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

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (type === "checkbox") {
      setFormState((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormState((prev) => ({ ...prev, [name]: value ?? "" }));
    }
  };

  const handleAdductsChange = (adducts) => {
    setFormState((prev) => ({ ...prev, adducts }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const formattedData = {
      mzValues: parseRequiredNumberList(formState.mzValues),
      migrationTimes: parseRequiredNumberList(formState.migrationTimes),
      mzTolerance: parseFlexibleNumber(formState.mzTolerance),
      mzToleranceMode: formState.mzToleranceMode,
      migrationTimeTolerance: parseFlexibleNumber(
        formState.migrationTimeTolerance
      ),
      mtToleranceMode: formState.mtToleranceMode,
      bufferCode: formState.bufferCode,
      temperature: formState.temperature
        ? parseFlexibleNumber(formState.temperature)
        : null,
      polarity: toCeMsApiPolarity(formState.polarity),
      marker: formState.marker,
      markerTime: formState.markerTime
        ? parseFlexibleNumber(formState.markerTime)
        : null,
      capillaryLength: formState.capillaryLength
        ? parseFlexibleNumber(formState.capillaryLength)
        : null,
      capillaryVoltage: formState.capillaryVoltage
        ? parseFlexibleNumber(formState.capillaryVoltage)
        : null,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      ionizationMode: formState.ionizationMode,
      adducts: formState.adducts,
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}cems-1-marker`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );
      const rawResults = response.data;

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

              return {
                adduct: adductGroup.adduct,
                annotations,
              };
            }) || [];

          return {
            feature: item.feature,
            annotationsByAdducts,
          };
        }) || [];

      setResults(features);
      setActiveFeatureIndex(0);
      setShowResults(true);
    } catch (error) {
      console.error("Error submitting search:", error.response || error);
      alert(formatApiError(error, { action: "submit your search" }));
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

    const availableLookup = new Set(availableMarkerCompounds);
    if (availableLookup.has(formState.marker)) {
      return;
    }

    setFormState((prev) =>
      prev.marker
        ? {
            ...prev,
            marker: "",
          }
        : prev
    );
  }, [availableMarkerCompounds, ceMsOptions, formState.marker]);

  const activeFeatureView = buildGroupedResultsView(
    results[activeFeatureIndex]?.annotationsByAdducts,
    formState.adducts,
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
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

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
        className="page outer-container row"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit}>
          <div className="grid-container-ce-ms-markers">
            <TextBoxInput
              label="Experimental m/z Values"
              name="mzValues"
              value={formState.mzValues}
              onChange={handleChange}
              className="masses-text-im-ms"
            />

            <TextBoxInput
              label="Migration Times (MT)"
              name="migrationTimes"
              value={formState.migrationTimes}
              onChange={handleChange}
              className="ccs-values-im-ms"
            />

            <ToleranceRadio
              label="Tolerance"
              toleranceValue={formState.mzTolerance}
              mzToleranceMode={formState.mzToleranceMode}
              onChange={handleChange}
              unitOptions={MZ_TOLERANCE_MODE_OPTIONS}
              inputName="mzTolerance"
              modeName="mzToleranceMode"
              className="tolerance-im-ms"
            />

            <ToleranceRadio
              label="MT Tolerance"
              toleranceValue={formState.migrationTimeTolerance}
              mzToleranceMode={formState.mtToleranceMode}
              onChange={handleChange}
              unitOptions={RELATIVE_TOLERANCE_MODE_OPTIONS}
              inputName="migrationTimeTolerance"
              modeName="mtToleranceMode"
              className="ccs-tolerance-im-ms"
            />

            <GroupRadio
              label="Chemical Alphabet"
              name="formulaType"
              value={formState.formulaType}
              options={CHEMICAL_ALPHABET_OPTIONS}
              onChange={handleChange}
              className="chem-alph-im-ms"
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
            />

            <GroupRadio
              label="Polarity"
              name="polarity"
              value={formState.polarity}
              options={["Direct", "Inverse"]}
              onChange={handleChange}
              className="polarity-group-im-ms"
            />

            <GroupRadio
              label="Ionization Mode"
              name="ionizationMode"
              value={formState.ionizationMode}
              options={IONIZATION_MODE_OPTIONS}
              onChange={handleChange}
              className="ion-mode-group-im-ms"
            />

            <AdductsCheckboxes
              label="Adducts"
              selectedAdducts={formState.adducts}
              onSelectionChange={handleAdductsChange}
              ionizationMode={formState.ionizationMode}
              name="adducts"
              className="adducts-im-ms"
            />

            <TextInput
              label="Temperature (°C)"
              name="temperature"
              type="number"
              value={formState.temperature}
              onChange={handleChange}
              placeholder="e.g. 20"
              className="temperature-input-im-ms"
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
                className="marker-input-im-ms"
              />
            ) : (
              <TextInput
                label="Marker Compound"
                name="marker"
                value={formState.marker}
                onChange={handleChange}
                placeholder="e.g. L-Methionine sulfone"
                className="marker-input-im-ms"
              />
            )}

            <TextInput
              label="Marker Time (min)"
              name="markerTime"
              type="number"
              value={formState.markerTime}
              onChange={handleChange}
              placeholder="e.g. 14.24"
              className="marker-time-input-im-ms"
            />

            <TextInput
              label="Capillary Length (mm)"
              name="capillaryLength"
              type="number"
              value={formState.capillaryLength}
              onChange={handleChange}
              placeholder="e.g. 1000"
              className="capillary-length-input-im-ms"
            />

            <TextInput
              label="Capillary Voltage (kV)"
              name="capillaryVoltage"
              type="number"
              value={formState.capillaryVoltage}
              onChange={handleChange}
              placeholder="e.g. 30"
              className="capillary-voltage-input-im-ms"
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
            {Array.isArray(results) && results.length > 0 ? (
              <>
                <ResultsSummary
                  results={allFeaturesSummaryResults}
                  matchedAdductCount={matchedFeatureCount}
                  totalAdductCount={results.length}
                  progressLabel="Features with matches"
                  filename="cems_mt1_all_features_export.csv"
                />

                <div className="feature-tabs" role="tablist">
                  {results.map((featureObj, featureIndex) => (
                    <button
                      key={`cems-mt1-feature-tab-${featureIndex}`}
                      type="button"
                      className={`feature-tab ${
                        featureIndex === activeFeatureIndex ? "active" : ""
                      }`}
                      onClick={() => setActiveFeatureIndex(featureIndex)}
                    >
                      Feature {featureIndex + 1} | m/z{" "}
                      {formatFeatureNumber(featureObj.feature?.mzValue, 4)} |
                      Mobility{" "}
                      {formatFeatureNumber(featureObj.feature?.effectiveMobility, 2)}
                    </button>
                  ))}
                </div>

                <div className="feature-tab-panel">
                  <ResultsSummary
                    results={activeFeatureView.summaryResults}
                    matchedAdductCount={activeFeatureView.matchedGroupCount}
                    totalAdductCount={formState.adducts.length}
                    filename={`cems_mt1_feature_${activeFeatureIndex + 1}_export.csv`}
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
                      tableProps={{
                        extraColumns: [
                          {
                            header: "Relative MT",
                            key: "relativeMt",
                            type: "number",
                            digits: 4,
                          },
                          {
                            header: "Absolute MT",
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
