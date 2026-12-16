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
  CHROMATOGRAPHY_MODE_OPTIONS,
  DEFAULT_CCS_TOLERANCE,
  DEFAULT_CHROMATOGRAPHY_MODE,
  DEFAULT_MODIFIER_TYPE,
  DEFAULT_MZ_TOLERANCE,
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
  MODIFIER_OPTIONS,
} from "../../utils/searchOptions";
import {
  buildFeatureExportGroups,
  buildFeatureSummaryResults,
  buildGroupedResultsView,
  countMatchedGroups,
  flattenGroupCompounds,
} from "../../utils/resultsSummary";
import {
  parseCompositeSpectra,
  parseFlexibleNumber,
  parseNumberList,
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
    mzTolerance: DEFAULT_MZ_TOLERANCE,
    mzToleranceMode: "PPM",
    ccsTolerance: DEFAULT_CCS_TOLERANCE,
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
      mzValues: ["790.63203", "812.61397", "782.56943", "804.55137"].join("\n"),
      ccsValues: ["291.175", "299.553", "294.385", "300.53"].join("\n"),
      rtValues: ["6.0", "6.0", "5.0", "5.0"].join("\n"),
      compositeSpectrum: serializeCompositeSpectraForInput([
        { 790.63203: 100.0, 812.61397: 42.0 },
        { 812.61397: 100.0, 790.63203: 37.5 },
        { 782.56943: 100.0, 804.55137: 44.0 },
        { 804.55137: 100.0, 782.56943: 39.5 },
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
    const parsedRt = parseNumberList(formState.rtValues);
    const trimmedComposite = formState.compositeSpectrum.trim();
    const parsedComposite = trimmedComposite
      ? parseCompositeSpectra(trimmedComposite)
      : { spectra: [], invalids: [] };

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

    if (parsedRt.invalids.length) {
      nextErrors.rtValues = `Invalid RT entries: ${parsedRt.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedRt.values.length) {
      nextErrors.rtValues = "Enter at least one retention time.";
    } else if (parsedRt.values.some((v) => v < 0)) {
      nextErrors.rtValues = "Retention times cannot be negative.";
    }

    if (!nextErrors.mzValues) {
      if (
        !nextErrors.ccsValues &&
        parsedCcs.values.length !== parsedMz.values.length
      ) {
        nextErrors.ccsValues = `Entered ${parsedCcs.values.length} CCS values for ${parsedMz.values.length} m/z values — counts must match.`;
      }
      if (
        !nextErrors.rtValues &&
        parsedRt.values.length !== parsedMz.values.length
      ) {
        nextErrors.rtValues = `Entered ${parsedRt.values.length} RT values for ${parsedMz.values.length} m/z values — counts must match.`;
      }
    }

    if (parsedComposite.invalids.length) {
      nextErrors.compositeSpectrum =
        "Composite spectra must use m/z:intensity peaks separated by new lines or semicolons, with blank lines between features (use '-' for an empty spectrum).";
    } else if (
      trimmedComposite &&
      !nextErrors.mzValues &&
      parsedComposite.spectra.length !== parsedMz.values.length
    ) {
      nextErrors.compositeSpectrum = `Entered ${parsedComposite.spectra.length} composite spectra for ${parsedMz.values.length} features — counts must match (use '-' for features without spectra).`;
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
      rtValues: parsedRt.values,
      compositeSpectrum: parsedComposite.spectra,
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
      experimentParameters: {
        ionMode: formState.ionizationMode,
        modifierType: formState.modifierType,
        chromatographyMode: formState.chromatographyMode,
      },
    };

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
          feature: {
            ...feature.feature,
            rtValue:
              feature?.feature?.rtValue ??
              feature?.feature?.retentionTime ??
              parsedRt.values[featureIndex],
          },
          detectedAdduct: feature.detectedAdduct || null,
          adductGroups,
        };
      });

      setResults(normalizedFeatures);
      setSubmittedAdducts(adductsSnapshot);
      setActiveFeatureIndex(0);
      setSearchRunId((id) => id + 1);
      setShowResults(true);
    } catch (error) {
      const parsed = parseApiError(error, { action: "run LC-IM-MS search" });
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
      experimentalRt: feature.feature?.rtValue ?? feature.feature?.retentionTime,
      detectedAdduct: feature.detectedAdduct,
    }),
  });
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

  const featureTabItems = results.map((featureObj, featureIndex) => {
    const rtVal =
      featureObj.feature?.rtValue ?? featureObj.feature?.retentionTime;
    return {
      key: `lcim-feature-tab-${featureIndex}`,
      label: `Feature ${featureIndex + 1} | m/z ${formatFeatureNumber(
        featureObj.feature?.mzValue,
        4
      )} | CCS ${formatFeatureNumber(
        featureObj.feature?.ccsValue,
        2
      )} Å² | RT ${formatFeatureNumber(rtVal, 2)} min`,
      matchCount: flattenGroupCompounds(featureObj.adductGroups, "compounds")
        .length,
      detectedAdduct: featureObj.detectedAdduct,
    };
  });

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
            />

            <TextBoxInput
              label="Retention Times (min)"
              name="rtValues"
              value={formState.rtValues}
              onChange={handleChange}
              required
              error={fieldErrors.rtValues}
            />

            <TextBoxInput
              label="Composite Spectra (optional)"
              name="compositeSpectrum"
              value={formState.compositeSpectrum}
              onChange={handleChange}
              validationMode="compositeSpectrum"
              error={fieldErrors.compositeSpectrum}
              helperText="Separate feature blocks with a blank line; use '-' for features without a spectrum."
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
              label="Chromatography Mode"
              name="chromatographyMode"
              value={formState.chromatographyMode}
              options={CHROMATOGRAPHY_MODE_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.chromatographyMode}
            />

            <GroupRadio
              label="Modifiers"
              name="modifierType"
              value={formState.modifierType}
              options={MODIFIER_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.modifierType}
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
                  filename="lcimms_all_features_export.csv"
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
                    filename={`lcimms_feature_${activeFeatureIndex + 1}_export.csv`}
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
