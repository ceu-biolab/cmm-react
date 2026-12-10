import React from "react";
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
  { header: "ID", key: "compoundId", always: true },
  { header: "Name", key: "compoundName", always: true },
  { header: "Formula", key: "formula", always: true },
  { header: "Mass", key: "mass", always: true },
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
  { header: "RI Error (absolute)", key: "riError" },
  { header: "RI Error (%)", key: "riErrorPct" },
  { header: "DB Eff. Mobility", key: "dbEffectiveMobility" },
  { header: "Mobility Error (%)", key: "mobilityErrorPct" },
  { header: "RMT Error (%)", key: "rmtErrorPct" },
  { header: "Relative MT", key: "relativeMt" },
  { header: "Absolute MT", key: "absoluteMt" },
  { header: "DB CCS", key: "dbCcs" },
  { header: "CCS Error (Å²)", key: "ccsError" },
  { header: "CCS Error (%)", key: "ccsErrorPct" },
  { header: "Spectrum Source", key: "spectrumSource" },
  { header: "MS/MS Cosine Score", key: "msmsCosineScore" },
  { header: "Collision Energy", key: "collisionEnergy" },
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
  compact = false,
  groupedExport = false,
  detectedLabel = null,
}) => {
  const groupedResults = Object.entries(results).map(([label, compounds]) => ({
    label,
    compounds: Array.isArray(compounds) ? compounds : [],
  }));
  const normalizedGroupedResults = groupedResults.map((group) => ({
    ...group,
    compounds: group.compounds.map(normalizeCompound),
  }));

  const allCompounds = normalizedGroupedResults.flatMap(
    (group) => group.compounds
  );

  const matchedGroups = normalizedGroupedResults.filter(
    (group) => group.compounds.length > 0
  ).length;
  const resolvedMatchedCount =
    toFiniteNumber(matchedAdductCount) ?? matchedGroups;
  const resolvedTotalCount =
    toFiniteNumber(totalAdductCount) ?? groupedResults.length;

  const totalCompounds = allCompounds.length;
  const hiddenExportKeySet = new Set(hiddenExportKeys);
  const exportColumns = [
    ...DEFAULT_EXPORT_COLUMNS.filter(
      (column) =>
        !hiddenExportKeySet.has(column.key) &&
        (column?.always || allCompounds.some((compound) => hasValue(compound[column.key])))
    ),
    ...extraExportColumns.filter(
      (column) =>
        column?.key &&
        !hiddenExportKeySet.has(column.key) &&
        (column?.always || allCompounds.some((compound) => hasValue(compound[column.key])))
    ),
  ];
  const isFeatureSummary = progressLabel === "Features with matches";
  const useCompactLayout = compact || isFeatureSummary;
  const exportGroups =
    groupedExport || isFeatureSummary ? normalizedGroupedResults : null;

  if (useCompactLayout) {
    return (
      <div className="drop-down-results-summary results-summary-compact">
        <div className="compact-summary-stat">
          <span className="compact-summary-value">{totalCompounds}</span>
          <span className="compact-summary-label">
            Compound{totalCompounds !== 1 ? "s" : ""} found
          </span>
        </div>

        <div className="compact-summary-stat">
          <span className="compact-summary-value">
            {resolvedMatchedCount}/{resolvedTotalCount}
          </span>
          <span className="compact-summary-label">{progressLabel}</span>
        </div>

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
        <div className="results-count">{totalCompounds}</div>
        <div className="results-count-text">
          Compound{totalCompounds !== 1 ? "s" : ""} found
        </div>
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
            const isDetected = Boolean(detectedLabel && group.label === detectedLabel);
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
