import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import TextInput from "../../components/search/TextInput.jsx";
import TextBoxInput from "../../components/search/TextBoxInput.jsx";
import ToleranceRadio from "../../components/search/ToleranceRadio.jsx";
import GroupRadio from "../../components/search/GroupRadio.jsx";
import SpectrumGraph from "../../components/search/SpectrumGraph.jsx";
import AdductsCheckboxes from "../../components/search/AdductsCheckboxes.jsx";
import DatabasesCheckboxes from "../../components/search/DatabasesCheckboxes.jsx";
import MirroredSpectrum from "../../components/search/MirroredSpectrum.jsx";
import ResultsDropdownGroup from "../../components/search/ResultsDropdownGroup.jsx";
import ResultsSummary from "../../components/search/ResultsSummary.jsx";
import FormErrorBanner from "../../components/search/FormErrorBanner.jsx";
import FeatureTabsBar from "../../components/search/FeatureTabsBar.jsx";
import { buildValidationError, parseApiError } from "../../utils/apiError";
import { validateToleranceValue } from "../../utils/toleranceValidation";
import {
  buildFeatureExportGroups,
  buildFeatureSummaryResults,
  buildGroupedResultsView,
  countMatchedGroups,
  flattenGroupCompounds,
} from "../../utils/resultsSummary";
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
  CID_ENERGY_OPTIONS,
  DEFAULT_CHROMATOGRAPHY_MODE,
  DEFAULT_CID_ENERGY,
  DEFAULT_FRAGMENT_MZ_TOLERANCE,
  DEFAULT_MODIFIER_TYPE,
  DEFAULT_MZ_TOLERANCE,
  DEFAULT_SCORE_TYPE,
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
  MODIFIER_OPTIONS,
  MZ_TOLERANCE_MODE_OPTIONS,
  SCORE_TYPE_OPTIONS,
  SPECTRUM_SOURCE_OPTIONS,
} from "../../utils/searchOptions";
import {
  parseFlexibleNumber,
  parseNumberList,
  parseOptionalFlexibleNumber,
  parsePeakList,
  serializeNumberListForInput,
  serializePeakListForInput,
  splitSpectrumBlocks,
} from "../../utils/numberParsing";

const firstDefined = (...values) =>
  values.find((value) => value !== undefined && value !== null);

const FIELD_KEY_MAP = {
  precursorIonMZs: "precursorIonMZValues",
  fragmentsMZsIntensitiesList: "spectraBlocks",
};

const buildDemoSpectra = () => [
  [
    { mz: 41.305, intensity: 100.0 },
    { mz: 44.161, intensity: 64.873 },
    { mz: 45.378, intensity: 17.722 },
    { mz: 55.961, intensity: 44.937 },
    { mz: 57.303, intensity: 42.089 },
    { mz: 58.388, intensity: 10.206 },
    { mz: 69.072, intensity: 33.544 },
    { mz: 85.977, intensity: 43.354 },
    { mz: 132.064, intensity: 9.494 },
  ],
  [
    { mz: 55.301, intensity: 12.753 },
    { mz: 67.237, intensity: 14.611 },
    { mz: 69.204, intensity: 39.189 },
    { mz: 79.134, intensity: 14.527 },
    { mz: 81.102, intensity: 26.351 },
    { mz: 83.17, intensity: 13.007 },
    { mz: 91.118, intensity: 12.331 },
    { mz: 93.14, intensity: 30.405 },
    { mz: 95.091, intensity: 50.0 },
    { mz: 96.871, intensity: 15.034 },
    { mz: 105.084, intensity: 27.365 },
    { mz: 107.052, intensity: 25.0 },
    { mz: 109.035, intensity: 31.757 },
    { mz: 111.057, intensity: 18.074 },
    { mz: 119.012, intensity: 20.777 },
    { mz: 121.035, intensity: 100.0 },
    { mz: 121.722, intensity: 11.318 },
    { mz: 122.549, intensity: 15.456 },
    { mz: 124.954, intensity: 15.203 },
    { mz: 130.958, intensity: 10.98 },
    { mz: 132.972, intensity: 31.419 },
    { mz: 134.987, intensity: 21.199 },
    { mz: 137.048, intensity: 26.689 },
    { mz: 143.036, intensity: 9.544 },
    { mz: 145.113, intensity: 14.949 },
    { mz: 146.854, intensity: 15.034 },
    { mz: 148.939, intensity: 11.74 },
    { mz: 150.992, intensity: 27.027 },
    { mz: 157.2, intensity: 13.851 },
    { mz: 159.066, intensity: 16.639 },
    { mz: 161.08, intensity: 16.639 },
    { mz: 163.149, intensity: 12.078 },
    { mz: 165.094, intensity: 8.108 },
    { mz: 171.028, intensity: 12.331 },
    { mz: 173.152, intensity: 10.557 },
    { mz: 174.916, intensity: 12.584 },
    { mz: 185.099, intensity: 12.5 },
    { mz: 199.295, intensity: 8.024 },
    { mz: 216.966, intensity: 12.078 },
    { mz: 244.947, intensity: 13.936 },
  ],
];

const serializeSpectraBlocksForInput = (spectra = []) =>
  spectra.map((peaks) => serializePeakListForInput(peaks)).join("\n\n");

const parseSpectrumBlockList = (value) => {
  const spectra = [];
  const invalids = [];

  splitSpectrumBlocks(value).forEach((block, blockIndex) => {
    const { peaks, invalids: blockInvalids } = parsePeakList(block);

    if (blockInvalids.length) {
      invalids.push(
        ...blockInvalids.map((entry) => `Spectrum ${blockIndex + 1}: ${entry}`)
      );
      return;
    }

    spectra.push({ peaks });
  });

  return { spectra, invalids };
};

const getHitsFromFeature = (featureResult) => {
  if (Array.isArray(featureResult)) {
    return featureResult;
  }

  const candidates = [
    featureResult?.lcmsmsList,
    featureResult?.lcMsMsList,
    featureResult?.lcMsmsList,
    featureResult?.msmsList,
    featureResult?.annotations,
    featureResult?.results,
    featureResult?.hits,
  ];

  return candidates.find(Array.isArray) || [];
};

const getRawFeatures = (rawResults) => {
  if (Array.isArray(rawResults)) {
    return rawResults;
  }

  const candidates = [
    rawResults?.features,
    rawResults?.msFeatures,
    rawResults?.msmsFeatures,
    rawResults?.msfeatures,
    rawResults?.lcmsmsFeatures,
    rawResults?.results,
  ];

  const features = candidates.find(Array.isArray);
  if (features) {
    return features;
  }

  const singleFeatureHits = getHitsFromFeature(rawResults);
  return singleFeatureHits.length ? [rawResults] : [];
};

const groupHitsByAdduct = (hits, featureIndex) =>
  Object.values(
    hits.reduce((acc, hit, hitIndex) => {
      const adduct = hit?.adduct || hit?.adductString || "Unknown";

      if (!acc[adduct]) {
        acc[adduct] = { adduct, compounds: [] };
      }

      const compound = hit?.compound || hit?.annotation?.compound || hit || {};

      acc[adduct].compounds.push({
        ...compound,
        adduct,
        scores: firstDefined(hit?.scores, compound?.scores),
        finalScore: firstDefined(
          hit?.finalScore,
          hit?.lcmsmsScore,
          hit?.totalScore,
          compound?.finalScore
        ),
        score: firstDefined(hit?.score, hit?.matchingScore, compound?.score),
        rtScore: firstDefined(
          hit?.rtScore,
          hit?.retentionTimeScore,
          compound?.rtScore
        ),
        adductScore: firstDefined(
          hit?.adductScore,
          hit?.adductRelationScore,
          compound?.adductScore
        ),
        ionizationScore: firstDefined(
          hit?.ionizationScore,
          compound?.ionizationScore
        ),
        msmsCosineScore: firstDefined(
          hit?.msmsCosineScore,
          hit?.cosineScore,
          compound?.msmsCosineScore
        ),
        matchedPeaks: firstDefined(hit?.matchedPeaks, compound?.matchedPeaks),
        queryPeakCount: firstDefined(
          hit?.queryPeakCount,
          compound?.queryPeakCount
        ),
        libraryPeakCount: firstDefined(
          hit?.libraryPeakCount,
          compound?.libraryPeakCount
        ),
        deltaPpmPrecursorIon: firstDefined(
          hit?.deltaPpmPrecursorIon,
          hit?.massErrorPpmPrecursorIon,
          compound?.deltaPpmPrecursorIon
        ),
        collisionEnergy: firstDefined(
          hit?.collisionEnergy,
          hit?.CIDEnergy,
          compound?.collisionEnergy
        ),
        spectrumSource: firstDefined(
          hit?.spectrumSource,
          compound?.spectrumSource
        ),
        spectrum: firstDefined(
          hit?.spectrum,
          hit?.matchedSpectrum,
          hit?.librarySpectrum,
          compound?.spectrum
        ),
        msmsId: firstDefined(
          hit?.msmsId,
          hit?.spectrumId,
          hit?.id,
          `feature-${featureIndex + 1}-${adduct}-${hitIndex}`
        ),
      });

      return acc;
    }, {})
  );

const getAdductGroupsFromFeature = (featureResult, featureIndex) => {
  const groupedCandidates =
    featureResult?.annotationsByAdducts || featureResult?.adductGroups;

  if (Array.isArray(groupedCandidates)) {
    return groupedCandidates.map((group) => ({
      adduct: group?.adduct || group?.adductString || "Unknown",
      compounds: groupHitsByAdduct(
        (group?.annotations || group?.compounds || []).map((hit) => ({
          ...hit,
          adduct: group?.adduct || group?.adductString || "Unknown",
        })),
        featureIndex
      ).flatMap((adductGroup) => adductGroup.compounds),
    }));
  }

  return groupHitsByAdduct(getHitsFromFeature(featureResult), featureIndex);
};

const normalizeFeatureResults = (rawResults, formattedData) => {
  const rawFeatures = getRawFeatures(rawResults);

  return formattedData.precursorIonMZValues.map((precursorIonMZ, index) => {
    const rawFeature = rawFeatures[index] || {};
    const feature = rawFeature?.feature || rawFeature;
    const adductGroups = getAdductGroupsFromFeature(rawFeature, index);

    return {
      featureIndex: index,
      precursorIonMZ: firstDefined(
        feature?.precursorIonMZ,
        feature?.precursorIonMz,
        feature?.mzValue,
        precursorIonMZ
      ),
      rtValue: firstDefined(
        feature?.rtValue,
        feature?.retentionTime,
        feature?.retentionTimeValue,
        formattedData.rtValues[index]
      ),
      experimentalSpectrum: firstDefined(
        rawFeature?.experimentalSpectrum,
        rawFeature?.querySpectrum,
        formattedData.fragmentsMZsIntensitiesList[index]
      ),
      adductGroups,
    };
  });
};

const formatFeatureNumber = (value, digits = 4) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(digits) : "N/A";
};

const LcMsMsSearch = () => {
  const createInitialFormState = () => ({
    precursorIonMZValues: "",
    rtValues: "",
    spectraBlocks: "",
    tolerancePrecursorIon: DEFAULT_MZ_TOLERANCE,
    toleranceModePrecursorIon: "PPM",
    toleranceFragments: DEFAULT_FRAGMENT_MZ_TOLERANCE,
    toleranceModeFragments: "PPM",
    ionizationMode: "POSITIVE",
    adducts: [],
    formulaType: DEFAULT_CHEMICAL_ALPHABET,
    deuterium: false,
    databases: DEFAULT_DATABASES,
    metaboliteType: "ALL",
    chromatographyMode: DEFAULT_CHROMATOGRAPHY_MODE,
    modifierType: DEFAULT_MODIFIER_TYPE,
    CIDEnergy: DEFAULT_CID_ENERGY,
    scoreType: DEFAULT_SCORE_TYPE,
    scoreThreshold: "0.5",
    minMatchedPeaks: "3",
    removePrecursorPeak: false,
    spectrumSource: "ALL",
  });

  const [formState, setFormState] = useState(createInitialFormState);
  const [results, setResults] = useState([]);
  const [submittedMeta, setSubmittedMeta] = useState({
    adducts: [],
    scoreType: DEFAULT_SCORE_TYPE,
    toleranceFragments: 30,
    toleranceModeFragments: "PPM",
  });
  const [searchRunId, setSearchRunId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);
  const [selectedMatchByFeature, setSelectedMatchByFeature] = useState({});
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
    const spectra = buildDemoSpectra();

    setFormState({
      precursorIonMZValues: serializeNumberListForInput([132.101905, 287.236]),
      rtValues: serializeNumberListForInput([5.2, 6.8]),
      spectraBlocks: serializeSpectraBlocksForInput(spectra),
      tolerancePrecursorIon: "10",
      toleranceModePrecursorIon: "PPM",
      toleranceFragments: "30",
      toleranceModeFragments: "PPM",
      ionizationMode: "POSITIVE",
      adducts: ["[M+H]+"],
      formulaType: "CHNOPS",
      deuterium: false,
      databases: DEFAULT_DATABASES,
      metaboliteType: "ALL",
      chromatographyMode: DEFAULT_CHROMATOGRAPHY_MODE,
      modifierType: DEFAULT_MODIFIER_TYPE,
      CIDEnergy: "HIGH",
      scoreType: "COSINE",
      scoreThreshold: "0.5",
      minMatchedPeaks: "3",
      removePrecursorPeak: false,
      spectrumSource: "experimental",
    });
  };

  const clearInput = () => {
    setFormState(createInitialFormState());
    setResults([]);
    setShowResults(false);
    setActiveFeatureIndex(0);
    setSelectedMatchByFeature({});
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
      return;
    }

    setFormState((prev) => ({ ...prev, [name]: value ?? "" }));
  };

  const handleAdductsChange = (adducts) => {
    clearFieldError("adducts");
    setFormState((prev) => ({ ...prev, adducts }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const mzValues = parseNumberList(formState.precursorIonMZValues);
    const rtValues = parseNumberList(formState.rtValues);
    const spectra = parseSpectrumBlockList(formState.spectraBlocks);
    const nextErrors = {};

    if (mzValues.invalids.length) {
      nextErrors.precursorIonMZValues = `Invalid precursor m/z entries: ${mzValues.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!mzValues.values.length) {
      nextErrors.precursorIonMZValues =
        "Enter at least one precursor ion experimental m/z value.";
    } else if (mzValues.values.some((v) => v <= 0)) {
      nextErrors.precursorIonMZValues =
        "All precursor m/z values must be greater than 0.";
    }

    if (rtValues.invalids.length) {
      nextErrors.rtValues = `Invalid RT entries: ${rtValues.invalids
        .slice(0, 4)
        .join(", ")}`;
    } else if (!rtValues.values.length) {
      nextErrors.rtValues = "Enter at least one retention time.";
    } else if (rtValues.values.some((v) => v < 0)) {
      nextErrors.rtValues = "Retention times cannot be negative.";
    }

    if (spectra.invalids.length) {
      nextErrors.spectraBlocks = `Invalid spectrum entries: ${spectra.invalids
        .slice(0, 3)
        .join(", ")}`;
    } else if (!spectra.spectra.length) {
      nextErrors.spectraBlocks =
        "Enter at least one MS/MS fragment spectrum block.";
    }

    if (!nextErrors.precursorIonMZValues) {
      if (
        !nextErrors.rtValues &&
        rtValues.values.length !== mzValues.values.length
      ) {
        nextErrors.rtValues = `Entered ${rtValues.values.length} RT values for ${mzValues.values.length} features — counts must match.`;
      }
      if (
        !nextErrors.spectraBlocks &&
        spectra.spectra.length !== mzValues.values.length
      ) {
        nextErrors.spectraBlocks = `Entered ${spectra.spectra.length} spectra blocks for ${mzValues.values.length} features — counts must match.`;
      }
    }

    const precTolErr = validateToleranceValue(
      formState.tolerancePrecursorIon,
      formState.toleranceModePrecursorIon
    );
    if (precTolErr) nextErrors.tolerancePrecursorIon = precTolErr;

    const fragTolErr = validateToleranceValue(
      formState.toleranceFragments,
      formState.toleranceModeFragments
    );
    if (fragTolErr) nextErrors.toleranceFragments = fragTolErr;

    const scoreThreshold = parseOptionalFlexibleNumber(formState.scoreThreshold);
    if (
      formState.scoreThreshold !== "" &&
      (scoreThreshold === null || scoreThreshold < 0 || scoreThreshold > 1)
    ) {
      nextErrors.scoreThreshold =
        "Score threshold must be a number between 0 and 1.";
    }

    const minMatchedPeaks = parseOptionalFlexibleNumber(
      formState.minMatchedPeaks
    );
    if (
      formState.minMatchedPeaks !== "" &&
      (minMatchedPeaks === null ||
        !Number.isInteger(minMatchedPeaks) ||
        minMatchedPeaks < 1)
    ) {
      nextErrors.minMatchedPeaks =
        "Minimum matched peaks must be an integer greater than or equal to 1.";
    }

    if (!formState.adducts.length) {
      nextErrors.adducts = "Select at least one adduct.";
    }
    if (!formState.databases.length) {
      nextErrors.databases = "Select at least one database.";
    }

    if (Object.keys(nextErrors).length > 0) {
      const built = buildValidationError(nextErrors, {
        fieldLabels: {
          precursorIonMZValues: "Precursor Ion Experimental m/z Values",
          spectraBlocks: "MS/MS Spectra",
        },
      });
      setFieldErrors(built.fieldErrors);
      setFormError(built);
      return;
    }

    setFormError(null);
    setFieldErrors({});
    setLoading(true);

    const adductsSnapshot = [...formState.adducts];
    const scoreTypeSnapshot = formState.scoreType;
    const fragTolSnapshot = parseFlexibleNumber(formState.toleranceFragments);
    const fragTolModeSnapshot = formState.toleranceModeFragments;

    const fragmentsWithPrecursor = spectra.spectra.map((spectrum, index) => ({
      precursorMz: mzValues.values[index],
      peaks: spectrum.peaks,
    }));

    const formattedData = {
      CIDEnergy: formState.CIDEnergy,
      tolerancePrecursorIon: parseFlexibleNumber(
        formState.tolerancePrecursorIon
      ),
      toleranceModePrecursorIon: formState.toleranceModePrecursorIon,
      toleranceFragments: fragTolSnapshot,
      toleranceModeFragments: fragTolModeSnapshot,
      ionizationMode: formState.ionizationMode,
      adducts: adductsSnapshot,
      precursorIonMZValues: mzValues.values,
      fragmentsMZsIntensitiesList: fragmentsWithPrecursor,
      scoreType: scoreTypeSnapshot,
      ...(scoreThreshold !== null ? { scoreThreshold } : {}),
      ...(minMatchedPeaks !== null ? { minMatchedPeaks } : {}),
      removePrecursorPeak: formState.removePrecursorPeak,
      spectrumSource: formState.spectrumSource,
      rtValues: rtValues.values,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      deuterium: formState.deuterium,
      ...(formState.databases.length ? { databases: formState.databases } : {}),
      metaboliteType: formState.metaboliteType,
      experimentParameters: {
        ionMode: formState.ionizationMode,
        modifierType: formState.modifierType,
        chromatographyMode: formState.chromatographyMode,
      },
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}lcmsms-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );
      const rawResults = response.data || {};
      const normalizedFeatures = normalizeFeatureResults(
        rawResults,
        formattedData
      );
      const nextSelectedMatchByFeature = {};

      normalizedFeatures.forEach((feature, featureIndex) => {
        const firstAvailableMatch = feature.adductGroups
          .flatMap((group) => group.compounds)
          .find((compound) => Array.isArray(compound?.spectrum?.peaks));

        if (firstAvailableMatch?.msmsId) {
          nextSelectedMatchByFeature[featureIndex] = firstAvailableMatch.msmsId;
        }
      });

      setResults(normalizedFeatures);
      setSubmittedMeta({
        adducts: adductsSnapshot,
        scoreType: scoreTypeSnapshot,
        toleranceFragments: fragTolSnapshot,
        toleranceModeFragments: fragTolModeSnapshot,
      });
      setActiveFeatureIndex(0);
      setSelectedMatchByFeature(nextSelectedMatchByFeature);
      setSearchRunId((id) => id + 1);
      setShowResults(true);
    } catch (error) {
      const parsed = parseApiError(error, {
        action: "run LC-MS/MS search",
        fieldKeyMap: FIELD_KEY_MAP,
        fieldLabels: {
          precursorIonMZValues: "Precursor Ion Experimental m/z Values",
          spectraBlocks: "MS/MS Spectra",
        },
      });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const activeFeature = results[activeFeatureIndex] || null;
  const activeFeatureView = buildGroupedResultsView(
    activeFeature?.adductGroups,
    submittedMeta.adducts,
    {
      labelKey: "adduct",
      compoundsKey: "compounds",
      fallbackLabel: "Adduct",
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
      experimentalMz: feature.precursorIonMZ,
      experimentalRt: feature.rtValue,
    }),
  });
  const matchedFeatureCount = countMatchedGroups(allFeaturesSummaryResults);

  const allMatches = useMemo(
    () =>
      activeFeature?.adductGroups?.flatMap((group) =>
        (group.compounds || []).filter((compound) =>
          Array.isArray(compound?.spectrum?.peaks)
        )
      ) || [],
    [activeFeature]
  );

  const selectedMatchId = selectedMatchByFeature[activeFeatureIndex] ?? null;
  const selectedMatch = useMemo(
    () =>
      allMatches.find((compound) => compound.msmsId === selectedMatchId) ||
      allMatches[0] ||
      null,
    [allMatches, selectedMatchId]
  );

  const selectedMatchIndex = useMemo(() => {
    if (!selectedMatch) return 0;
    const index = allMatches.findIndex(
      (compound) => compound.msmsId === selectedMatch.msmsId
    );
    return index >= 0 ? index : 0;
  }, [allMatches, selectedMatch]);

  useEffect(() => {
    if (!allMatches.length) {
      return;
    }

    const exists = allMatches.some(
      (compound) => compound.msmsId === selectedMatchId
    );

    if (!exists) {
      setSelectedMatchByFeature((prev) => ({
        ...prev,
        [activeFeatureIndex]: allMatches[0]?.msmsId ?? null,
      }));
    }
  }, [activeFeatureIndex, allMatches, selectedMatchId]);

  const setSelectedMatchId = (msmsId) => {
    setSelectedMatchByFeature((prev) => ({
      ...prev,
      [activeFeatureIndex]: msmsId,
    }));
  };

  const scoreColumnLabel =
    submittedMeta.scoreType === "MODIFIED_COSINE"
      ? "Modified Cosine Score"
      : "MS/MS Cosine Score";

  const exportLabelOverrides = {
    finalScore: "LC Score",
    massErrorPpm: "Precursor m/z Error (ppm)",
    msmsCosineScore: scoreColumnLabel,
  };

  const featureTabItems = results.map((feature, featureIndex) => ({
    key: `lcmsms-feature-tab-${featureIndex}`,
    label: `Feature ${featureIndex + 1} | m/z ${formatFeatureNumber(
      feature.precursorIonMZ,
      4
    )} | RT ${formatFeatureNumber(feature.rtValue, 2)} min`,
    matchCount: flattenGroupCompounds(feature.adductGroups, "compounds").length,
  }));

  return (
    <div className="page">
      {loading && (
        <div className="spinner-overlay">
          <div className="spinner" />
        </div>
      )}

      <header className="title-header">
        <span className="title-text">LC-MS/MS Search</span>
      </header>

      <div
        className="page outer-container"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="search-form-grid">
            <TextBoxInput
              label="Precursor Ion Experimental m/z Values"
              name="precursorIonMZValues"
              value={formState.precursorIonMZValues}
              onChange={handleChange}
              required
              error={fieldErrors.precursorIonMZValues}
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
              label="MS/MS Spectra (m/z:intensity)"
              name="spectraBlocks"
              value={formState.spectraBlocks}
              onChange={handleChange}
              validationMode="compositeSpectrum"
              required
              error={fieldErrors.spectraBlocks}
              helperText="Separate feature spectra with a blank line."
            />

            <ToleranceRadio
              label="Precursor Ion Tolerance"
              toleranceValue={formState.tolerancePrecursorIon}
              mzToleranceMode={formState.toleranceModePrecursorIon}
              onChange={handleChange}
              unitOptions={MZ_TOLERANCE_MODE_OPTIONS}
              inputName="tolerancePrecursorIon"
              modeName="toleranceModePrecursorIon"
              required
              error={fieldErrors.tolerancePrecursorIon}
            />

            <ToleranceRadio
              label="Fragment m/z Tolerance"
              inputName="toleranceFragments"
              modeName="toleranceModeFragments"
              toleranceValue={formState.toleranceFragments}
              mzToleranceMode={formState.toleranceModeFragments}
              unitOptions={MZ_TOLERANCE_MODE_OPTIONS}
              onChange={handleChange}
              required
              error={fieldErrors.toleranceFragments}
            />

            <GroupRadio
              label="Score Type"
              name="scoreType"
              value={formState.scoreType}
              options={SCORE_TYPE_OPTIONS}
              onChange={handleChange}
            />

            <GroupRadio
              label="Collision Energy (CID)"
              name="CIDEnergy"
              value={formState.CIDEnergy}
              options={CID_ENERGY_OPTIONS}
              onChange={handleChange}
            />

            <GroupRadio
              label="Spectrum Source"
              name="spectrumSource"
              value={formState.spectrumSource}
              options={SPECTRUM_SOURCE_OPTIONS}
              onChange={handleChange}
            />

            <TextInput
              label="Score Threshold (0–1)"
              name="scoreThreshold"
              value={formState.scoreThreshold}
              onChange={handleChange}
              placeholder="0.5"
              type="number"
              error={fieldErrors.scoreThreshold}
            />

            <TextInput
              label="Min Matched Peaks"
              name="minMatchedPeaks"
              value={formState.minMatchedPeaks}
              onChange={handleChange}
              placeholder="3"
              type="number"
              error={fieldErrors.minMatchedPeaks}
            />

            <div className="form-checkbox-field field-group">
              <label className="inner-column-label">Precursor Filtering</label>
              <label className="form-checkbox-label">
                <input
                  type="checkbox"
                  name="removePrecursorPeak"
                  checked={formState.removePrecursorPeak}
                  onChange={handleChange}
                />
                Remove Precursor Peak
              </label>
            </div>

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
              label="Metabolites"
              name="metaboliteType"
              value={formState.metaboliteType}
              options={METABOLITE_TYPE_OPTIONS}
              onChange={handleChange}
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
            />

            <AdductsCheckboxes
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
                  filename="lcmsms_all_features_export.csv"
                  hiddenExportKeys={["score"]}
                  exportLabelOverrides={exportLabelOverrides}
                />

                <FeatureTabsBar
                  items={featureTabItems}
                  activeIndex={activeFeatureIndex}
                  onSelect={setActiveFeatureIndex}
                />

                <div className="feature-tab-panel">
                  {selectedMatch?.spectrum?.peaks?.length > 0 &&
                  activeFeature?.experimentalSpectrum?.peaks?.length > 0 ? (
                    <div className="spectrum-graph-wrapper">
                      <MirroredSpectrum
                        title={
                          selectedMatch?.compoundName
                            ? `Feature ${
                                activeFeatureIndex + 1
                              }: Experimental vs ${selectedMatch.compoundName}`
                            : selectedMatch?.compoundId
                            ? `Feature ${
                                activeFeatureIndex + 1
                              }: Experimental vs ${selectedMatch.compoundId}`
                            : `Feature ${
                                activeFeatureIndex + 1
                              }: Experimental vs Match`
                        }
                        experimentalPeaks={
                          activeFeature.experimentalSpectrum.peaks
                        }
                        compoundPeaks={selectedMatch.spectrum.peaks}
                        precursorMz={activeFeature.precursorIonMZ}
                        mzTolerance={submittedMeta.toleranceFragments}
                        mzToleranceMode={submittedMeta.toleranceModeFragments}
                        selectorOptions={allMatches.map((compound, index) => ({
                          value: compound?.msmsId ?? index,
                          label: [
                            compound?.compoundName ||
                              compound?.compoundId ||
                              `Match ${index + 1}`,
                            compound?.spectrumSource,
                          ]
                            .filter(Boolean)
                            .join(" | "),
                        }))}
                        selectedOptionIndex={selectedMatchIndex}
                        onSelectOption={(index) =>
                          setSelectedMatchId(allMatches[index]?.msmsId ?? null)
                        }
                        selectorAriaLabel="Select LC-MS/MS match"
                      />
                    </div>
                  ) : (
                    activeFeature?.experimentalSpectrum && (
                      <div className="spectrum-graph-wrapper">
                        <SpectrumGraph
                          title={`Feature ${
                            activeFeatureIndex + 1
                          } Experimental Spectrum`}
                          peaks={activeFeature.experimentalSpectrum.peaks}
                          precursorMz={activeFeature.precursorIonMZ}
                        />
                      </div>
                    )
                  )}

                  <ResultsSummary
                    results={activeFeatureView.summaryResults}
                    matchedAdductCount={activeFeatureView.matchedGroupCount}
                    totalAdductCount={submittedMeta.adducts.length}
                    filename={`lcmsms_feature_${activeFeatureIndex + 1}_export.csv`}
                    hiddenExportKeys={["score"]}
                    exportLabelOverrides={exportLabelOverrides}
                  />

                  <p className="results-scientific-note">
                    LC Score reflects LC ionization, adduct-relation, and
                    retention-time rules independently of the MS/MS spectral
                    score. Only the highest-scoring library spectrum per
                    compound is shown.
                  </p>

                  {activeFeatureView.hasCompounds && (
                    <p className="compare-hint">
                      Click any row below to compare experimental and library
                      MS/MS spectra above.
                    </p>
                  )}
                  {!activeFeatureView.hasCompounds && (
                    <p className="no-results">
                      No results found for this feature.
                    </p>
                  )}

                  {activeFeatureView.displayGroups.map((group, groupIndex) => (
                    <ResultsDropdownGroup
                      key={`${searchRunId}-${activeFeatureIndex}-${group.adduct}`}
                      resetKey={`${searchRunId}-${activeFeatureIndex}`}
                      adduct={group.adduct}
                      compounds={group.compounds}
                      defaultOpen={groupIndex === 0}
                      tableProps={{
                        columnLabelOverrides: {
                          finalScore: "LC Score",
                          massErrorPpm: "Precursor m/z Error (ppm)",
                        },
                        columnTooltipOverrides: {
                          finalScore:
                            "LC-only Drools score (ionization, adduct-relation, and RT rules). Does not include the MS/MS cosine score.",
                        },
                        extraColumns: [
                          {
                            header: "Spectrum Source",
                            key: "spectrumSource",
                            always: true,
                          },
                          {
                            header: scoreColumnLabel,
                            key: "msmsCosineScore",
                            type: "number",
                            digits: 4,
                            always: true,
                          },
                          {
                            header: "Collision Energy (eV)",
                            key: "collisionEnergy",
                            type: "number",
                            digits: 2,
                          },
                        ],
                        forceColumns: ["rtScore"],
                        hiddenColumns: ["score"],
                        selectedRowId: selectedMatchId,
                        getRowId: (compound, index) =>
                          compound?.msmsId ??
                          `${compound?.compoundId ?? "compound"}-${index}`,
                        isRowSelectable: (compound) =>
                          Array.isArray(compound?.spectrum?.peaks),
                        onRowClick: (compound) => {
                          if (!Array.isArray(compound?.spectrum?.peaks)) return;
                          setSelectedMatchId(compound.msmsId ?? null);
                        },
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

export default LcMsMsSearch;
