import { useEffect, useState } from "react";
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
  buildFeatureExportGroups,
  buildFeatureSummaryResults,
  buildGroupedResultsView,
  countMatchedGroups,
  flattenGroupCompounds,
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
  CHROMATOGRAPHY_MODE_OPTIONS,
  DEFAULT_CHROMATOGRAPHY_MODE,
  DEFAULT_MODIFIER_TYPE,
  DEFAULT_MZ_TOLERANCE,
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
  MODIFIER_OPTIONS,
  MZ_TOLERANCE_MODE_OPTIONS,
} from "../../utils/searchOptions";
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

const FIELD_KEY_MAP = {
  mzValues: "mz",
  adducts: "adductsString",
  mzTolerance: "tolerance",
  rtValues: "retentionTimes",
};

const LcMsSearch = () => {
  const createInitialFormState = () => ({
    mz: "",
    retentionTimes: "",
    compositeSpectrum: "",
    tolerance: DEFAULT_MZ_TOLERANCE,
    mzToleranceMode: "PPM",
    formulaType: DEFAULT_CHEMICAL_ALPHABET,
    deuterium: false,
    modifiersType: DEFAULT_MODIFIER_TYPE,
    chromatographyMode: DEFAULT_CHROMATOGRAPHY_MODE,
    ionizationMode: "POSITIVE",
    metaboliteType: "ALL",
    adductsString: [],
    databases: DEFAULT_DATABASES,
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
      mz: [
        400.3432, 422.32336, 316.24945, 338.2299, 281.24765, 288.2174, 496.3427,
        518.3226, 548.37054, 572.3718, 570.3551, 568.3401, 590.321, 482.324,
        478.29312, 500.27457, 502.29303, 526.2927, 548.27484, 512.33417,
      ].join("\n"),

      mzToleranceMode: "PPM",
      tolerance: "10",
      ionizationMode: "POSITIVE",

      adductsString: ["[M+H]+", "[M+2H]2+", "[M+Na]+", "[M+K]+", "[M+H-H2O]+"],

      databases: DEFAULT_DATABASES,
      metaboliteType: "ONLYLIPIDS",

      retentionTimes: [
        18.842525, 18.842525, 8.144917, 8.144917, 28.269503, 4.021555, 19.46886,
        19.46886, 21.503885, 20.90083, 18.852442, 17.863642, 17.863642,
        17.41639, 16.68847, 16.68847, 17.76522, 17.698446, 17.698446, 16.254662,
      ].join("\n"),

      compositeSpectrum: serializeCompositeSpectraForInput([
        {
          400.3432: 307034.88,
          401.34576: 73205.016,
          402.3504: 15871.166,
          403.35446: 2379.5325,
          404.3498: 525.92053,
        },
        {
          422.32336: 1562.7301,
          423.3237: 564.0795,
          424.33255: 292.2923,
        },
        {
          631.4875: 367.90726,
          632.4899: 261.73,
          316.24945: 569921.25,
          317.2518: 100396.53,
          318.25354: 13153.248,
          319.2558: 1834.3552,
          320.25305: 241.56665,
        },
        {
          338.2299: 1832.6085,
          339.2322: 468.8131,
        },
        {
          561.4858: 236.35,
          141.1306: 297.12,
          281.24765: 8532.774,
          263.23685: 2734.8223,
          264.24228: 616.6557,
          265.2474: 97.63,
          303.2296: 3154.6785,
          304.2393: 718.22534,
          305.23438: 272.0783,
        },
        {
          575.422: 339.64,
          288.2174: 204084.69,
          289.22003: 32914.242,
          290.22226: 5089.2285,
          291.2198: 723.9824,
          292.2142: 86.07,
          310.19937: 1059.77,
          311.20145: 400.03336,
        },
        {
          991.674: 336133.72,
          992.67676: 173852.98,
          993.6781: 51292.195,
          994.6797: 11841.43,
          995.6813: 2720.4565,
          996.6789: 674.16394,
          496.3427: 2282350.8,
          497.34558: 627602.9,
          498.3469: 105371.484,
          499.34842: 15081.279,
          500.35052: 2490.545,
          501.3458: 489.87,
        },
        {
          518.32263: 116812.14,
          519.3252: 30485.719,
          520.3284: 5558.731,
          521.32385: 1256.6665,
        },
        {
          548.37054: 8616.517,
          549.3739: 2817.4402,
          550.3746: 667.2553,
        },
        {
          572.3718: 3261.4624,
          573.3752: 1148.7113,
          574.3768: 314.52,
          594.35284: 400.20178,
          595.3476: 362.69,
        },
        {
          570.3551: 15104.281,
          571.3582: 5156.9814,
          572.36224: 1203.8275,
          573.3646: 101.370476,
          592.33673: 1409.5024,
          593.3393: 543.91895,
          594.3383: 262.465,
        },
        {
          568.3401: 69828.43,
          569.34283: 22957.86,
          570.3444: 4912.129,
        },
        {
          590.32104: 5850.7417,
          591.3069: 2871.11,
        },
        {
          482.324: 20545.27,
          483.3272: 5389.9365,
          484.33014: 1090.0233,
          485.33273: 79.926674,
          504.30594: 2025.5525,
          505.30887: 635.57446,
          506.3216: 258.78,
        },
        {
          955.57416: 613.7586,
          956.57416: 387.9443,
          478.29312: 53651.203,
          479.29605: 13785.803,
          480.29916: 2631.2334,
          481.30112: 399.37863,
        },
        {
          500.27457: 3699.7795,
          501.2779: 1045.2344,
        },
        {
          502.29303: 39800.742,
          503.29602: 10899.144,
          504.29947: 2186.163,
          505.3003: 353.84317,
          524.27563: 2873.6033,
          525.2791: 906.12933,
        },
        {
          526.2927: 24282.523,
          527.2958: 7487.513,
          528.2991: 1569.15,
          529.2973: 196.42332,
        },
        {
          548.27484: 1864.1719,
          549.27313: 673.96075,
          550.2758: 280.30704,
        },
        {
          512.33417: 5651.2104,
          513.3372: 1544.2075,
          514.3397: 386.18942,
        },
      ]),

      formulaType: "CHNOPS",
      deuterium: false,
      modifiersType: DEFAULT_MODIFIER_TYPE,
      chromatographyMode: DEFAULT_CHROMATOGRAPHY_MODE,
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
    document.body.style.cursor = loading ? "wait" : "default";
    return () => {
      document.body.style.cursor = "default";
    };
  }, [loading]);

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

  const handleSubmit = async (event) => {
    event.preventDefault();

    const parsedMz = parseNumberList(formState.mz);
    const parsedRt = parseNumberList(formState.retentionTimes);
    const trimmedComposite = formState.compositeSpectrum.trim();
    const parsedComposite = trimmedComposite
      ? parseCompositeSpectra(trimmedComposite)
      : { spectra: [], invalids: [] };

    const nextErrors = {};

    if (parsedMz.invalids.length) {
      nextErrors.mz = `Invalid m/z entries: ${parsedMz.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedMz.values.length) {
      nextErrors.mz = "Enter at least one experimental m/z value.";
    } else if (parsedMz.values.some((v) => v <= 0)) {
      nextErrors.mz = "All experimental m/z values must be greater than 0.";
    }

    if (parsedRt.invalids.length) {
      nextErrors.retentionTimes = `Invalid RT entries: ${parsedRt.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!parsedRt.values.length) {
      nextErrors.retentionTimes = "Enter at least one retention time.";
    } else if (parsedRt.values.some((v) => v < 0)) {
      nextErrors.retentionTimes = "Retention times cannot be negative.";
    }

    if (
      !nextErrors.mz &&
      !nextErrors.retentionTimes &&
      parsedMz.values.length !== parsedRt.values.length
    ) {
      nextErrors.retentionTimes = `Entered ${parsedRt.values.length} RT values for ${parsedMz.values.length} m/z values — counts must match.`;
    }

    if (parsedComposite.invalids.length) {
      nextErrors.compositeSpectrum =
        "Composite spectra must use m/z:intensity peaks separated by new lines or semicolons, with blank lines between features (use '-' for an empty feature spectrum).";
    } else if (
      trimmedComposite &&
      !nextErrors.mz &&
      parsedComposite.spectra.length !== parsedMz.values.length
    ) {
      nextErrors.compositeSpectrum = `Entered ${parsedComposite.spectra.length} composite spectra for ${parsedMz.values.length} features — counts must match (use '-' for features without spectra).`;
    }

    const tolErr = validateToleranceValue(
      formState.tolerance,
      formState.mzToleranceMode
    );
    if (tolErr) nextErrors.tolerance = tolErr;

    if (!formState.adductsString.length) {
      nextErrors.adductsString = "Select at least one adduct.";
    }
    if (!formState.databases.length) {
      nextErrors.databases = "Select at least one database.";
    }

    if (Object.keys(nextErrors).length > 0) {
      const built = buildValidationError(nextErrors, {
        fieldLabels: { mz: "Experimental m/z Values" },
      });
      setFieldErrors(built.fieldErrors);
      setFormError(built);
      return;
    }

    setFormError(null);
    setFieldErrors({});
    setLoading(true);

    const adductsSnapshot = [...formState.adductsString];
    const formattedData = {
      mz: parsedMz.values,
      retentionTimes: parsedRt.values,
      compositeSpectrum: parsedComposite.spectra,
      tolerance: parseFlexibleNumber(formState.tolerance),
      mzToleranceMode: formState.mzToleranceMode,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      deuterium: formState.deuterium,
      modifiersType: formState.modifiersType,
      chromatographyMode: formState.chromatographyMode,
      ionizationMode: formState.ionizationMode,
      metaboliteType: formState.metaboliteType,
      adductsString: adductsSnapshot,
      databases: formState.databases,
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}lcms-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = Array.isArray(response.data) ? response.data : [];

      const features = rawResults.map((item, featureIndex) => {
        const annotationsByAdducts =
          item.annotationsByAdducts?.map((adductGroup, adductIndex) => ({
            adduct: adductGroup.adduct,
            detected: Boolean(adductGroup.detected),
            annotations: (adductGroup.annotations || []).map(
              (annotation, annotationIndex) =>
                normalizeAnnotation(
                  annotation,
                  `${featureIndex}-${adductIndex}-${annotationIndex}`
                )
            ),
          })) || [];

        return {
          mzValue: item.feature?.mzValue,
          retentionTime: item.feature?.retentionTime ?? item.feature?.rtValue,
          detectedAdduct: item.detectedAdduct || null,
          annotationsByAdducts,
        };
      });

      setResults(features);
      setSubmittedAdducts(adductsSnapshot);
      setActiveFeatureIndex(0);
      setSearchRunId((id) => id + 1);
      setShowResults(true);
    } catch (error) {
      const parsed = parseApiError(error, {
        action: "run LC-MS search",
        fieldKeyMap: FIELD_KEY_MAP,
        fieldLabels: { mz: "Experimental m/z Values" },
      });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const activeFeature = results[activeFeatureIndex] || null;
  const activeFeatureAdductGroups = (
    activeFeature?.annotationsByAdducts || []
  ).map((adductGroup) => ({
    adduct: adductGroup.adduct,
    detected: Boolean(adductGroup.detected),
    compounds: adductGroup.annotations || [],
  }));

  const activeFeatureView = buildGroupedResultsView(
    activeFeatureAdductGroups,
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
      flattenGroupCompounds(feature.annotationsByAdducts, "annotations"),
  });
  const allFeaturesExportGroups = buildFeatureExportGroups(results, {
    getFeatureLabel: (_, featureIndex) => `Feature ${featureIndex + 1}`,
    getFeatureCompounds: (feature) =>
      flattenGroupCompounds(feature.annotationsByAdducts, "annotations"),
    getFeatureMeta: (feature) => ({
      experimentalMz: feature.mzValue,
      experimentalRt: feature.retentionTime,
      detectedAdduct: feature.detectedAdduct,
    }),
  });
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

  const featureTabItems = results.map((featureObj, featureIndex) => ({
    key: `lcms-feature-tab-${featureIndex}`,
    label: `Feature ${featureIndex + 1} | m/z ${formatFeatureNumber(
      featureObj.mzValue,
      4
    )} | RT ${formatFeatureNumber(featureObj.retentionTime, 2)} min`,
    matchCount: flattenGroupCompounds(
      featureObj.annotationsByAdducts,
      "annotations"
    ).length,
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
        <span className="title-text">LC-MS Search</span>
      </header>

      <div className="page outer-container">
        <form onSubmit={handleSubmit} noValidate>
          <div className="search-form-grid">
            <TextBoxInput
              label="Experimental m/z Values"
              name="mz"
              value={formState.mz}
              onChange={handleChange}
              required
              error={fieldErrors.mz}
            />

            <TextBoxInput
              label="Retention Times (min)"
              name="retentionTimes"
              value={formState.retentionTimes}
              onChange={handleChange}
              required
              error={fieldErrors.retentionTimes}
              helperText="One retention time (min) per m/z feature."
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
              toleranceValue={formState.tolerance}
              mzToleranceMode={formState.mzToleranceMode}
              onChange={handleChange}
              unitOptions={MZ_TOLERANCE_MODE_OPTIONS}
              inputName="tolerance"
              modeName="mzToleranceMode"
              required
              error={fieldErrors.tolerance}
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
              label="Chromatography Mode"
              name="chromatographyMode"
              value={formState.chromatographyMode}
              options={CHROMATOGRAPHY_MODE_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.chromatographyMode}
            />

            <GroupRadio
              label="Modifiers"
              name="modifiersType"
              value={formState.modifiersType}
              options={MODIFIER_OPTIONS}
              onChange={handleChange}
              error={fieldErrors.modifiersType}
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
              label="Databases"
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
            {results.length > 0 ? (
              <>
                <ResultsSummary
                  results={allFeaturesSummaryResults}
                  exportGroups={allFeaturesExportGroups}
                  matchedAdductCount={matchedFeatureCount}
                  totalAdductCount={results.length}
                  progressLabel="Features with matches"
                  filename="lcms_all_features_export.csv"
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
                    filename={`lcms_feature_${activeFeatureIndex + 1}_export.csv`}
                  />

                  <p className="results-scientific-note">
                    Final Score is the geometric mean of available LC rule
                    scores (Ionization, Adduct Relation, and Lipid RT order).
                    Components that do not apply (e.g., Ionization when Modifier
                    is None, or RT for non-lipids) are omitted rather than
                    penalized.
                  </p>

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

export default LcMsSearch;
