import ProgressRing from "./ProgressRing";
import FileDownload from "../effects/FileDownload";
import { normalizeCompound } from "../../utils/resultNormalization";

const hasValue = (value) =>
  value !== null &&
  value !== undefined &&
  value !== "" &&
  value !== "null" &&
  value !== "undefined";

const toFiniteNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const DEFAULT_EXPORT_COLUMNS = [
  { header: "Adduct", key: "adduct" },
  { header: "Detected Adduct", key: "detected" },
  { header: "ID", key: "compoundId", always: true },
  { header: "Name", key: "compoundName", always: true },
  { header: "Formula", key: "formula", always: true },
  { header: "Neutral Mass (Da)", key: "mass", always: true },
  { header: "Theoretical m/z", key: "mzCalc" },
  { header: "m/z Error (ppm)", key: "massErrorPpm" },
  { header: "Final Score", key: "finalScore" },
  { header: "Score", key: "score" },
  { header: "RT Score", key: "rtScore" },
  { header: "Adduct Score", key: "adductScore" },
  { header: "Ionization Score", key: "ionizationScore" },
  { header: "Cosine Score", key: "gcmsCosineScore" },
  { header: "Matched Peaks", key: "matchedPeaks" },
  { header: "Query Peaks", key: "queryPeakCount" },
  { header: "Library Peaks", key: "libraryPeakCount" },
  { header: "DB RI", key: "dbRI" },
  { header: "RI Error (absolute)", key: "riError" },
  { header: "RI Error (%)", key: "riErrorPct" },
  { header: "DB Eff. Mobility (mm²/(kV·min))", key: "dbEffectiveMobility" },
  { header: "Mobility Error (%)", key: "mobilityErrorPct" },
  { header: "RMT Error (%)", key: "rmtErrorPct" },
  { header: "Relative MT", key: "relativeMt" },
  { header: "Absolute MT (min)", key: "absoluteMt" },
  { header: "DB CCS (Å²)", key: "dbCcs" },
  { header: "CCS Error (Å²)", key: "ccsError" },
  { header: "CCS Error (%)", key: "ccsErrorPct" },
  { header: "Spectrum Source", key: "spectrumSource" },
  { header: "MS/MS Cosine Score", key: "msmsCosineScore" },
  { header: "Collision Energy (eV)", key: "collisionEnergy" },
  { header: "External IDs", key: "externalIds", always: true },
  { header: "Pathways", key: "pathway", always: true },
];

const ResultsSummary = ({
  results = {},
  matchedAdductCount,
  totalAdductCount,
  progressLabel = "Adduct matches",
  filename = "compounds_export.csv",
  extraExportColumns = [],
  hiddenExportKeys = [],
  exportLabelOverrides = {},
  exportGroups: customExportGroups = null,
  compact = false,
  groupedExport = false,
  detectedLabel = null,
  hideProgressStat = false,
}) => {
  const isFeatureSummary = progressLabel === "Features with matches";
  const isAdductSummary = progressLabel === "Adduct matches";

  const groupedResults = Object.entries(results).map(([label, compounds]) => ({
    label,
    compounds: Array.isArray(compounds) ? compounds : [],
  }));

  const normalizedGroupedResults = groupedResults.map((group) => ({
    ...group,
    compounds: group.compounds.map((compound) => {
      const normalized = normalizeCompound(compound);
      if (!isAdductSummary) {
        return normalized;
      }
      const next = {
        ...normalized,
        adduct: normalized.adduct || group.label,
      };
      if (detectedLabel && next.detected === null) {
        next.detected = group.label === detectedLabel;
      }
      return next;
    }),
  }));

  const normalizedCustomExportGroups = Array.isArray(customExportGroups)
    ? customExportGroups.map((group, index) => ({
        ...group,
        featureIndex: group?.featureIndex ?? index + 1,
        featureLabel:
          group?.featureLabel || group?.label || `Feature ${index + 1}`,
        compounds: Array.isArray(group?.compounds)
          ? group.compounds.map(normalizeCompound)
          : [],
      }))
    : null;

  const allCompounds = normalizedCustomExportGroups
    ? normalizedCustomExportGroups.flatMap((group) => group.compounds)
    : normalizedGroupedResults.flatMap((group) => group.compounds);

  const uniqueCompoundCount = new Set(
    allCompounds
      .map((compound) => compound?.compoundId)
      .filter((id) => id !== null && id !== undefined && id !== "")
  ).size;

  const matchedGroups = normalizedGroupedResults.filter(
    (group) => group.compounds.length > 0
  ).length;
  const resolvedMatchedCount =
    toFiniteNumber(matchedAdductCount) ?? matchedGroups;
  const resolvedTotalCount =
    toFiniteNumber(totalAdductCount) ?? groupedResults.length;

  const totalAnnotations = allCompounds.length;
  const showUniqueCount =
    uniqueCompoundCount > 0 && uniqueCompoundCount < totalAnnotations;

  const hiddenExportKeySet = new Set(hiddenExportKeys);
  const seenKeys = new Set();
  const exportColumns = [
    ...DEFAULT_EXPORT_COLUMNS,
    ...extraExportColumns,
  ]
    .filter((column) => {
      if (!column?.key || hiddenExportKeySet.has(column.key) || seenKeys.has(column.key)) {
        return false;
      }
      const include =
        column?.always ||
        allCompounds.some((compound) => hasValue(compound[column.key]));
      if (include) {
        seenKeys.add(column.key);
      }
      return include;
    })
    .map((column) => ({
      ...column,
      header: exportLabelOverrides[column.key] || column.header,
    }));

  const useCompactLayout = compact || isFeatureSummary;
  const exportGroups =
    normalizedCustomExportGroups ||
    (groupedExport || isFeatureSummary ? normalizedGroupedResults : null);

  const countLabel =
    isAdductSummary || isFeatureSummary
      ? `Annotation${totalAnnotations !== 1 ? "s" : ""} found`
      : `Compound${totalAnnotations !== 1 ? "s" : ""} found`;

  if (useCompactLayout) {
    return (
      <div className="drop-down-results-summary results-summary-compact">
        <div className="compact-summary-stat">
          <span className="compact-summary-value">{totalAnnotations}</span>
          <span className="compact-summary-label">{countLabel}</span>
          {showUniqueCount ? (
            <span className="compact-summary-sub">
              {uniqueCompoundCount} unique compound
              {uniqueCompoundCount !== 1 ? "s" : ""}
            </span>
          ) : null}
        </div>

        {!hideProgressStat ? (
          <div className="compact-summary-stat">
            <span className="compact-summary-value">
              {resolvedMatchedCount}/{resolvedTotalCount}
            </span>
            <span className="compact-summary-label">{progressLabel}</span>
          </div>
        ) : null}

        <div className="compact-summary-downloads">
          <FileDownload
            data={allCompounds}
            groups={exportGroups}
            headers={exportColumns.map((column) => column.header)}
            keys={exportColumns.map((column) => column.key)}
            filename={filename}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="drop-down-results-summary">
      <div className="results-summary-col-1">
        <div className="results-count">{totalAnnotations}</div>
        <div className="results-count-text">{countLabel}</div>
        {showUniqueCount ? (
          <div className="results-count-sub">
            {uniqueCompoundCount} unique compound
            {uniqueCompoundCount !== 1 ? "s" : ""}
          </div>
        ) : null}
      </div>

      <div className="results-summary-col-2">
        <ProgressRing
          matched={resolvedMatchedCount}
          total={resolvedTotalCount}
        />
        <div className="results-count-text">{progressLabel}</div>
      </div>

      <div className="results-summary-col-3">
        <ul>
          {groupedResults.map((group) => {
            const isDetected = Boolean(
              detectedLabel && group.label === detectedLabel
            );
            return (
              <li
                key={group.label}
                className={isDetected ? "is-detected" : ""}
              >
                <span>
                  {group.label}: {group.compounds.length} compound
                  {group.compounds.length !== 1 ? "s" : ""}
                </span>
                {isDetected && (
                  <span className="detected-adduct-badge detected-adduct-badge--compact">
                    Detected
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="results-summary-col-4">
        <FileDownload
          data={allCompounds}
          groups={exportGroups}
          headers={exportColumns.map((column) => column.header)}
          keys={exportColumns.map((column) => column.key)}
          filename={filename}
        />
      </div>
    </div>
  );
};

export default ResultsSummary;
