import { useState, useEffect, useMemo } from "react";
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
import { formatApiError } from "../../utils/apiError";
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
  DEFAULT_SCORE_TYPE,
  SCORE_TYPE_OPTIONS,
} from "../../utils/searchOptions";
import {
  parseFlexibleNumber,
  parseOptionalFlexibleNumber,
  parsePeakList,
  serializePeakListForInput,
} from "../../utils/numberParsing";

const SPECTRUM_SOURCE_OPTIONS = [
  { value: "ALL", label: "ALL" },
  { value: "experimental", label: "Experimental" },
  { value: "predicted", label: "Predicted" },
];

const normalizePeaks = (peaks) => {
  if (!Array.isArray(peaks) || peaks.length === 0) {
    return [];
  }
  const maxIntensity = peaks.reduce((max, peak) => {
    const intensity = Number(peak?.intensity) || 0;
    return Math.max(max, intensity);
  }, 0);

  if (!maxIntensity) {
    return peaks.map((peak) => ({
      mz: peak?.mz,
      intensity: 0,
    }));
  }

  return peaks.map((peak) => ({
    mz: peak?.mz,
    intensity: (Number(peak?.intensity) || 0) / maxIntensity,
  }));
};

const MsMsSearch = () => {
  const createInitialFormState = () => ({
    CIDEnergy: DEFAULT_CID_ENERGY,
    precursorIonMz: "",
    tolerancePrecursorIon: "",
    toleranceModePrecursorIon: "PPM",
    toleranceFragments: "30",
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
  const [loading, setLoading] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState(null);

  const loadDemoData = () => {
    const demo = {
      CIDEnergy: "HIGH",
      precursorIonMZ: 132.101905,
      tolerancePrecursorIon: 10.0,
      toleranceModePrecursorIon: "PPM",
      toleranceFragments: 30.0,
      toleranceModeFragments: "PPM",
      ionizationMode: "POSITIVE",
      adducts: ["[M+H]+"],
      formulaType: "CHNOPS",
      deuterium: false,
      databases: DEFAULT_DATABASES,
      metaboliteType: "ALL",
      fragmentsMZsIntensities: {
        precursorMz: 132.101905,
        peaks: [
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
      },
      scoreType: "COSINE",
      scoreThreshold: "0.5",
      minMatchedPeaks: "3",
      removePrecursorPeak: false,
      spectrumSource: "experimental",
    };

    const peaksString = serializePeakListForInput(
      demo.fragmentsMZsIntensities.peaks
    );

    setFormState({
      CIDEnergy: demo.CIDEnergy,
      precursorIonMz: demo.precursorIonMZ,
      tolerancePrecursorIon: demo.tolerancePrecursorIon,
      toleranceModePrecursorIon: demo.toleranceModePrecursorIon,
      toleranceFragments: demo.toleranceFragments,
      toleranceModeFragments: demo.toleranceModeFragments,
      ionizationMode: demo.ionizationMode,
      adducts: demo.adducts,
      formulaType: demo.formulaType,
      deuterium: demo.deuterium,
      databases: demo.databases,
      metaboliteType: demo.metaboliteType,
      fragmentsMZsIntensities: {
        precursorMz: demo.fragmentsMZsIntensities.precursorMz,
        peaks: peaksString,
      },
      scoreType: demo.scoreType,
      scoreThreshold: demo.scoreThreshold,
      minMatchedPeaks: demo.minMatchedPeaks,
      removePrecursorPeak: demo.removePrecursorPeak,
      spectrumSource: demo.spectrumSource,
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

    setFormState((prev) => ({ ...prev, [name]: value }));
  };

  const handleAdductsChange = (adducts) => {
    setFormState((prev) => ({ ...prev, adducts }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const { peaks: peaksArray, invalids } = parsePeakList(
      formState.fragmentsMZsIntensities.peaks
    );

    if (invalids.length) {
      alert(
        "MS/MS peak list must use m/z:intensity peaks separated by new lines or semicolons."
      );
      return;
    }

    const scoreThreshold = parseOptionalFlexibleNumber(formState.scoreThreshold);
    if (
      formState.scoreThreshold !== "" &&
      (scoreThreshold === null || scoreThreshold < 0 || scoreThreshold > 1)
    ) {
      alert("Score threshold must be a number between 0 and 1.");
      return;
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
      alert("Minimum matched peaks must be an integer greater than or equal to 1.");
      return;
    }

    setLoading(true);

    const formattedData = {
      CIDEnergy: formState.CIDEnergy,
      precursorIonMZ: parseFlexibleNumber(formState.precursorIonMz),
      tolerancePrecursorIon: parseFlexibleNumber(formState.tolerancePrecursorIon),
      toleranceModePrecursorIon: formState.toleranceModePrecursorIon,
      toleranceFragments: parseFlexibleNumber(formState.toleranceFragments),
      toleranceModeFragments: formState.toleranceModeFragments,
      ionizationMode: formState.ionizationMode,
      adducts: formState.adducts,
      formulaType: toDeuteriumAwareAlphabet(
        formState.formulaType,
        formState.deuterium
      ),
      deuterium: formState.deuterium,
      ...(formState.databases.length ? { databases: formState.databases } : {}),
      metaboliteType: formState.metaboliteType,
      fragmentsMZsIntensities: {
        precursorMz: parseFlexibleNumber(formState.precursorIonMz),
        peaks: peaksArray,
      },
      scoreType: formState.scoreType,
      ...(scoreThreshold !== null ? { scoreThreshold } : {}),
      ...(minMatchedPeaks !== null ? { minMatchedPeaks } : {}),
      removePrecursorPeak: formState.removePrecursorPeak,
      spectrumSource: formState.spectrumSource,
    };

    console.log("Sending to backend:", formattedData);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}msms-search`,
        formattedData,
        { headers: { "Content-Type": "application/json" } }
      );

      const rawResults = response.data;
      console.log(rawResults);

      const groupedByAdduct = Object.values(
        (rawResults.msmsList || []).reduce((acc, hit) => {
          const adduct = hit.adduct || "Unknown";

          if (!acc[adduct]) {
            acc[adduct] = {
              adduct,
              compounds: [],
            };
          }

          acc[adduct].compounds.push({
            ...hit.compound,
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
        precursorMz: rawResults.precursorMz,
        adductGroups: groupedByAdduct,
      });
      const firstAvailableMatch = groupedByAdduct
        .flatMap((group) => group.compounds)
        .find((compound) => Array.isArray(compound?.spectrum?.peaks));
      setSelectedMatchId(firstAvailableMatch?.msmsId ?? null);
    } catch (error) {
      console.error("Error submitting search:", error.response || error);
      alert(formatApiError(error, { action: "submit your search" }));
    } finally {
      setLoading(false);
    }
  };

  const handleNestedChange = (e) => {
    const { name, value } = e.target;
    const [parent, child] = name.split(".");

    setFormState((prev) => ({
      ...prev,
      [parent]: {
        ...prev[parent],
        [child]: value,
      },
    }));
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
    formState.adducts,
    {
      labelKey: "adduct",
      compoundsKey: "compounds",
      fallbackLabel: "Adduct",
    }
  );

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
        className="page outer-container row"
        style={{ cursor: loading ? "wait" : "default" }}
      >
        <form onSubmit={handleSubmit}>
          <div className="grid-container-search-flow">
            <TextInput
              label="Precursor Ion Experimental m/z"
              name="precursorIonMz"
              value={formState.precursorIonMz}
              onChange={handleChange}
              placeholder="Enter m/z value"
              type="number"
            />

            <TextBoxInput
              label="MS/MS Peak List"
              name="fragmentsMZsIntensities.peaks"
              value={formState.fragmentsMZsIntensities.peaks}
              onChange={handleNestedChange}
              validationMode="spectrum"
            />

            <ToleranceRadio
              label="Precursor Ion Tolerance"
              toleranceValue={formState.tolerancePrecursorIon}
              mzToleranceMode={formState.toleranceModePrecursorIon}
              onChange={handleChange}
              unitOptions={["PPM", "MDA"]}
              inputName="tolerancePrecursorIon"
              modeName="toleranceModePrecursorIon"
            />

            <ToleranceRadio
              label="Fragment m/z Tolerance"
              inputName="toleranceFragments"
              modeName="toleranceModeFragments"
              toleranceValue={formState.toleranceFragments}
              mzToleranceMode={formState.toleranceModeFragments}
              unitOptions={["PPM", "MDA"]}
              onChange={handleChange}
            />

            <GroupRadio
              label="Score Type"
              name="scoreType"
              value={formState.scoreType}
              options={SCORE_TYPE_OPTIONS}
              onChange={handleChange}
            />

            <GroupRadio
              label="Ionization Voltage"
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
            />

            <TextInput
              label="Min Matched Peaks"
              name="minMatchedPeaks"
              value={formState.minMatchedPeaks}
              onChange={handleChange}
              placeholder="3"
              type="number"
            />

            <div className="form-checkbox-field">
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
              options={["ALL", "ONLYLIPIDS"]}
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
              options={["POSITIVE", "NEGATIVE"]}
              onChange={handleChange}
            />

            <AdductsCheckboxes
              selectedAdducts={formState.adducts}
              onSelectionChange={handleAdductsChange}
              ionizationMode={formState.ionizationMode}
              name="adducts"
            />
          </div>

          <div className="form-buttons-container center-button">
            <button type="submit">Submit</button>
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

        {hasMsmsResponse && (
          <div className="results-div">
            <ResultsSummary
              results={msmsResultsView.summaryResults}
              matchedAdductCount={matchedAdductsCount}
              totalAdductCount={formState.adducts.length}
              filename="msms_export.csv"
              hiddenExportKeys={["score"]}
            />
            {hasMsmsCompounds && (
              <p className="compare-hint">Click row to compare spectra.</p>
            )}
            {!hasMsmsCompounds && (
              <p className="no-results">No results found for this query.</p>
            )}

            {msmsResultsView.displayGroups.map((group) => (
              <ResultsDropdownGroup
                key={group.adduct}
                adduct={group.adduct}
                compounds={group.compounds}
                tableProps={{
                  extraColumns: [
                    {
                      header: "Spectrum Source",
                      key: "spectrumSource",
                      always: true,
                    },
                    {
                      header: "Cosine Score",
                      key: "msmsCosineScore",
                      type: "number",
                      digits: 4,
                      always: true,
                    },
                    {
                      header: "Collision Energy",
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
              <h3>Experimental Spectrum</h3>
              <SpectrumGraph
                peaks={normalizePeaks(results.experimentalSpectrum.peaks)}
                precursorMz={results.precursorMz}
              />
            </div>
          )
        )}
      </div>
    </div>
  );
};

export default MsMsSearch;
