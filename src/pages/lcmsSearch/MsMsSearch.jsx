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
import { buildValidationError, parseApiError } from "../../utils/apiError";
import { validateToleranceValue } from "../../utils/toleranceValidation";
import { buildGroupedResultsView } from "../../utils/resultsSummary";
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
  CID_ENERGY_OPTIONS,
  DEFAULT_CID_ENERGY,
  DEFAULT_FRAGMENT_MZ_TOLERANCE,
  DEFAULT_MZ_TOLERANCE,
  DEFAULT_SCORE_TYPE,
  IONIZATION_MODE_OPTIONS,
  METABOLITE_TYPE_OPTIONS,
  MZ_TOLERANCE_MODE_OPTIONS,
  SCORE_TYPE_OPTIONS,
  SPECTRUM_SOURCE_OPTIONS,
} from "../../utils/searchOptions";
import {
  parseFlexibleNumber,
  parseOptionalFlexibleNumber,
  parsePeakList,
  serializePeakListForInput,
} from "../../utils/numberParsing";

const FIELD_KEY_MAP = {
  precursorIonMZ: "precursorIonMz",
  fragmentsMZsIntensities: "fragmentsMZsIntensities.peaks",
  "fragmentsMZsIntensities.peaks": "fragmentsMZsIntensities.peaks",
};

const MsMsSearch = () => {
  const createInitialFormState = () => ({
    CIDEnergy: DEFAULT_CID_ENERGY,
    precursorIonMz: "",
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
    fragmentsMZsIntensities: {
      precursorMz: "",
      peaks: "",
    },
    scoreType: DEFAULT_SCORE_TYPE,
    scoreThreshold: "0.5",
    minMatchedPeaks: "3",
    removePrecursorPeak: false,
    spectrumSource: "ALL",
  });

  const [formState, setFormState] = useState(createInitialFormState);
  const [results, setResults] = useState(null);
  const [submittedMeta, setSubmittedMeta] = useState({
    adducts: [],
    scoreType: DEFAULT_SCORE_TYPE,
    toleranceFragments: 30,
    toleranceModeFragments: "PPM",
  });
  const [searchRunId, setSearchRunId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState(null);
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
    const demoPeaks = [
      { mz: 41.305, intensity: 100.0 },
      { mz: 44.161, intensity: 64.873 },
      { mz: 45.378, intensity: 17.722 },
      { mz: 55.961, intensity: 44.937 },
      { mz: 57.303, intensity: 42.089 },
      { mz: 58.388, intensity: 10.206 },
      { mz: 69.072, intensity: 33.544 },
      { mz: 85.977, intensity: 43.354 },
      { mz: 132.064, intensity: 9.494 },
    ];

    setFormState({
      CIDEnergy: "HIGH",
      precursorIonMz: "132.101905",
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
      fragmentsMZsIntensities: {
        precursorMz: "132.101905",
        peaks: serializePeakListForInput(demoPeaks),
      },
      scoreType: "COSINE",
      scoreThreshold: "0.5",
      minMatchedPeaks: "3",
      removePrecursorPeak: false,
      spectrumSource: "experimental",
    });
  };

  const clearInput = () => {
    setFormState(createInitialFormState());
    setResults(null);
    setSelectedMatchId(null);
    setFormError(null);
    setFieldErrors({});
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    clearFieldError(name);

    if (name === "precursorIonMz") {
      setFormState((prev) => ({
        ...prev,
        precursorIonMz: value,
        fragmentsMZsIntensities: {
          ...prev.fragmentsMZsIntensities,
          precursorMz: value,
        },
      }));
      return;
    }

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

  const handleNestedChange = (event) => {
    const { name, value } = event.target;
    clearFieldError(name);
    const [parent, child] = name.split(".");

    setFormState((prev) => ({
      ...prev,
      [parent]: {
        ...prev[parent],
        [child]: value,
      },
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const precursorVal = parseFlexibleNumber(formState.precursorIonMz);
    const { peaks: peaksArray, invalids } = parsePeakList(
      formState.fragmentsMZsIntensities.peaks
    );
    const nextErrors = {};

    if (precursorVal === null || precursorVal <= 0) {
      nextErrors.precursorIonMz =
        "Enter a valid positive precursor experimental m/z.";
    }

    if (invalids.length) {
      nextErrors["fragmentsMZsIntensities.peaks"] =
        "MS/MS peak list must use m/z:intensity peaks separated by new lines or semicolons.";
    } else if (!peaksArray.length) {
      nextErrors["fragmentsMZsIntensities.peaks"] =
        "Enter at least one m/z:intensity fragment peak.";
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
          "fragmentsMZsIntensities.peaks": "MS/MS Peak List",
          precursorIonMz: "Precursor Ion Experimental m/z",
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

    const formattedData = {
      CIDEnergy: formState.CIDEnergy,
      precursorIonMZ: precursorVal,
      tolerancePrecursorIon: parseFlexibleNumber(
        formState.tolerancePrecursorIon
      ),
      toleranceModePrecursorIon: formState.toleranceModePrecursorIon,
      toleranceFragments: fragTolSnapshot,
      toleranceModeFragments: fragTolModeSnapshot,
      ionizationMode: formState.ionizationMode,
      adducts: adductsSnapshot,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      deuterium: formState.deuterium,
      ...(formState.databases.length ? { databases: formState.databases } : {}),
      metaboliteType: formState.metaboliteType,
      fragmentsMZsIntensities: {
        precursorMz: precursorVal,
        peaks: peaksArray,
      },
      scoreType: scoreTypeSnapshot,
      ...(scoreThreshold !== null ? { scoreThreshold } : {}),
      ...(minMatchedPeaks !== null ? { minMatchedPeaks } : {}),
      removePrecursorPeak: formState.removePrecursorPeak,
      spectrumSource: formState.spectrumSource,
    };

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}msms-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data || {};
      const groupedByAdduct = Object.values(
        (rawResults.msmsList || []).reduce((acc, hit) => {
          const adduct = hit.adduct || "Unknown";
          if (!acc[adduct]) {
            acc[adduct] = { adduct, compounds: [] };
          }
          acc[adduct].compounds.push({
            ...hit.compound,
            adduct,
            scores: hit.scores,
            msmsCosineScore: hit.msmsCosineScore,
            matchedPeaks: hit.matchedPeaks,
            queryPeakCount: hit.queryPeakCount,
            libraryPeakCount: hit.libraryPeakCount,
            deltaPpmPrecursorIon: hit.deltaPpmPrecursorIon,
            collisionEnergy: hit.collisionEnergy,
            spectrumSource: hit.spectrumSource,
            spectrum: hit.spectrum,
            msmsId: hit.msmsId,
          });
          return acc;
        }, {})
      );

      setResults({
        experimentalSpectrum: rawResults.experimentalSpectrum,
        precursorMz: rawResults.precursorMz ?? precursorVal,
        adductGroups: groupedByAdduct,
      });
      setSubmittedMeta({
        adducts: adductsSnapshot,
        scoreType: scoreTypeSnapshot,
        toleranceFragments: fragTolSnapshot,
        toleranceModeFragments: fragTolModeSnapshot,
      });
      setSearchRunId((id) => id + 1);
      const firstAvailableMatch = groupedByAdduct
        .flatMap((group) => group.compounds)
        .find((compound) => Array.isArray(compound?.spectrum?.peaks));
      setSelectedMatchId(firstAvailableMatch?.msmsId ?? null);
    } catch (error) {
      const parsed = parseApiError(error, {
        action: "run MS/MS search",
        fieldKeyMap: FIELD_KEY_MAP,
        fieldLabels: {
          "fragmentsMZsIntensities.peaks": "MS/MS Peak List",
          precursorIonMz: "Precursor Ion Experimental m/z",
        },
      });
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const allMatches = useMemo(
    () =>
      results?.adductGroups?.flatMap((group) =>
        (group.compounds || []).filter((compound) =>
          Array.isArray(compound?.spectrum?.peaks)
        )
      ) || [],
    [results]
  );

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
      setSelectedMatchId(allMatches[0]?.msmsId ?? null);
    }
  }, [allMatches, selectedMatchId]);

  const msmsResultsView = buildGroupedResultsView(
    results?.adductGroups,
    submittedMeta.adducts,
    {
      labelKey: "adduct",
      compoundsKey: "compounds",
      fallbackLabel: "Adduct",
    }
  );

  const scoreColumnLabel =
    submittedMeta.scoreType === "MODIFIED_COSINE"
      ? "Modified Cosine Score"
      : "Cosine Score";

  const matchedAdductsCount = msmsResultsView.matchedGroupCount;
  const hasMsmsCompounds = msmsResultsView.hasCompounds;
  const hasMsmsResponse = Boolean(results && Array.isArray(results.adductGroups));

  return (
    <div className="page">
      {loading && (
        <div className="spinner-overlay">
          <div className="spinner" />
        </div>
      )}

      <header className="title-header">
        <span className="title-text">MS/MS Search</span>
      </header>

      <div
        className="page outer-container"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="search-form-grid">
            <TextInput
              label="Precursor Ion Experimental m/z"
              name="precursorIonMz"
              value={formState.precursorIonMz}
              onChange={handleChange}
              placeholder="e.g. 132.101905"
              type="number"
              required
              error={fieldErrors.precursorIonMz}
            />

            <TextBoxInput
              label="MS/MS Peak List (m/z:intensity)"
              name="fragmentsMZsIntensities.peaks"
              value={formState.fragmentsMZsIntensities.peaks}
              onChange={handleNestedChange}
              validationMode="spectrum"
              required
              error={fieldErrors["fragmentsMZsIntensities.peaks"]}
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

        {hasMsmsResponse && (
          <div className="results-div">
            {selectedMatch?.spectrum?.peaks?.length > 0 &&
            results?.experimentalSpectrum?.peaks?.length > 0 ? (
              <div className="spectrum-graph-wrapper">
                <MirroredSpectrum
                  title={
                    selectedMatch?.compoundName
                      ? `Experimental vs ${selectedMatch.compoundName}`
                      : selectedMatch?.compoundId
                      ? `Experimental vs ${selectedMatch.compoundId}`
                      : "Experimental vs Match"
                  }
                  experimentalPeaks={results.experimentalSpectrum.peaks}
                  compoundPeaks={selectedMatch.spectrum.peaks}
                  precursorMz={results.precursorMz}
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
                  selectorAriaLabel="Select MS/MS match"
                />
              </div>
            ) : (
              results?.experimentalSpectrum && (
                <div className="spectrum-graph-wrapper">
                  <SpectrumGraph
                    title="Experimental MS/MS Spectrum"
                    peaks={results.experimentalSpectrum.peaks}
                    precursorMz={results.precursorMz}
                  />
                </div>
              )
            )}

            <ResultsSummary
              results={msmsResultsView.summaryResults}
              matchedAdductCount={matchedAdductsCount}
              totalAdductCount={submittedMeta.adducts.length}
              filename="msms_export.csv"
              hiddenExportKeys={["score"]}
              exportLabelOverrides={{
                massErrorPpm: "Precursor m/z Error (ppm)",
                msmsCosineScore: scoreColumnLabel,
              }}
            />

            <p className="results-scientific-note">
              Library MS/MS spectra are queried by candidate compound and
              ionization mode, retaining the highest-scoring spectrum per
              compound.
            </p>

            {hasMsmsCompounds && (
              <p className="compare-hint">
                Click any row below to compare experimental and library MS/MS
                spectra above.
              </p>
            )}
            {!hasMsmsCompounds && (
              <p className="no-results">No results found for this query.</p>
            )}

            {msmsResultsView.displayGroups.map((group, groupIndex) => (
              <ResultsDropdownGroup
                key={`${searchRunId}-${group.adduct}`}
                resetKey={searchRunId}
                adduct={group.adduct}
                compounds={group.compounds}
                defaultOpen={groupIndex === 0}
                tableProps={{
                  columnLabelOverrides: {
                    massErrorPpm: "Precursor m/z Error (ppm)",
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
        )}
      </div>
    </div>
  );
};

export default MsMsSearch;
