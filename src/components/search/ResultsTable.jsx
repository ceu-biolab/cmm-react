import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  EXTERNAL_IDENTIFIER_CONFIG,
  extractPathwayEntries,
  getExternalIdentifierEntries,
  normalizeCompound,
} from "../../utils/resultNormalization";

const EMPTY_VALUE = "—";

const formatNumber = (value, digits = 4) => {
  if (value === null || value === undefined || value === "") {
    return EMPTY_VALUE;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return EMPTY_VALUE;
  }

  return parsed.toFixed(digits);
};

const hasValue = (value) =>
  value !== null &&
  value !== undefined &&
  value !== "" &&
  value !== "null" &&
  value !== "undefined";

const getSortValue = (row, column) => {
  const value = column.type === "pathways" ? row.pathway : row[column.key];
  if (!hasValue(value)) return null;
  if (column.type === "number") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return String(value);
};

const PathwaysCell = ({ pathways = [] }) => {
  const normalizedPathways = extractPathwayEntries(pathways);

  if (!normalizedPathways.length) {
    return EMPTY_VALUE;
  }

  return (
    <div className="pathway-cell">
      {normalizedPathways.map((pathwayEntry, index) => (
        <span
          key={`${pathwayEntry.name}-${pathwayEntry.keggPathwayId || index}`}
          className="pathway-pill"
          title={pathwayEntry.name}
        >
          {pathwayEntry.keggPathwayUrl ? (
            <a
              href={pathwayEntry.keggPathwayUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {pathwayEntry.name}
            </a>
          ) : (
            pathwayEntry.name
          )}
        </span>
      ))}
    </div>
  );
};

const IdentifiersCell = ({ row }) => {
  const entries = getExternalIdentifierEntries(row);

  if (!entries.length) {
    return EMPTY_VALUE;
  }

  return (
    <div className="identifiers-cell">
      {entries.map((item) => (
        <span key={`${item.key}-${item.value}`} className="identifier-pill">
          <strong>{item.label}</strong>:{" "}
          {item.url ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer">
              {item.displayValue}
            </a>
          ) : (
            item.displayValue
          )}
        </span>
      ))}
    </div>
  );
};

const externalLinkByLabel = EXTERNAL_IDENTIFIER_CONFIG.reduce((acc, item) => {
  if (item.buildUrl) {
    acc[item.label] = item.buildUrl;
  }
  return acc;
}, {});

const SIGNED_ERROR_TOOLTIPS = {
  massErrorPpm:
    "Signed mass error in ppm: (experimental − theoretical) / theoretical × 10⁶.",
  riError: "Signed retention index error: experimental RI − database RI.",
  riErrorPct:
    "Signed relative retention index error (IUPAC): (experimental RI − database RI) / database RI × 100%.",
  ccsError: "Signed CCS error in Å²: experimental CCS − database CCS.",
  ccsErrorPct:
    "Signed relative CCS error (IUPAC): (experimental CCS − database CCS) / database CCS × 100%.",
  mobilityErrorPct:
    "Signed relative effective mobility error (IUPAC): (experimental − database) / database × 100%.",
  rmtErrorPct:
    "Signed relative migration time error (IUPAC): (experimental RMT − database RMT) / database RMT × 100%.",
};

const getColumns = (normalizedResults, options = {}) => {
  const {
    extraColumns = [],
    forceColumns = [],
    hiddenColumns = [],
    columnLabelOverrides = {},
    columnTooltipOverrides = {},
  } = options;
  const forcedColumns = new Set(forceColumns);
  const hiddenColumnKeys = new Set(hiddenColumns);
  const hasAny = (key) =>
    forcedColumns.has(key) ||
    normalizedResults.some((row) => hasValue(row[key]));

  const visibleExtraColumns = extraColumns.filter(
    (column) =>
      column?.key &&
      !hiddenColumnKeys.has(column.key) &&
      (column?.always || hasAny(column.key))
  );

  const rawColumns = [
    { header: "ID", key: "compoundId", type: "id" },
    { header: "Name", key: "compoundName", className: "name-column" },
    { header: "Formula", key: "formula", className: "formula-column" },
    {
      header: "Neutral Mass (Da)",
      key: "mass",
      type: "number",
      digits: 4,
      tooltip: "Neutral monoisotopic mass in Daltons.",
    },
    ...(hasAny("mzCalc")
      ? [
          {
            header: "Theoretical m/z",
            key: "mzCalc",
            type: "number",
            digits: 4,
            tooltip: "Calculated theoretical m/z for this adduct.",
          },
        ]
      : []),
    {
      header: "m/z Error (ppm)",
      key: "massErrorPpm",
      type: "number",
      digits: 4,
      tooltip: SIGNED_ERROR_TOOLTIPS.massErrorPpm,
    },
    ...(hasAny("finalScore")
      ? [
          {
            header: "Final Score",
            key: "finalScore",
            type: "number",
            digits: 4,
            tooltip:
              "Composite LC annotation score (geometric mean of available ionization, adduct-relation, and retention-time rule scores).",
          },
        ]
      : []),
    ...(hasAny("score")
      ? [{ header: "Score", key: "score", type: "number", digits: 4 }]
      : []),
    ...(hasAny("rtScore")
      ? [
          {
            header: "RT Score",
            key: "rtScore",
            type: "number",
            digits: 4,
            tooltip:
              "Retention-time consistency score based on lipid chain length and unsaturation rules.",
          },
        ]
      : []),
    ...(hasAny("adductScore")
      ? [
          {
            header: "Adduct Score",
            key: "adductScore",
            type: "number",
            digits: 4,
            tooltip:
              "Score reflecting co-eluting adduct relationships in the feature set.",
          },
        ]
      : []),
    ...(hasAny("ionizationScore")
      ? [
          {
            header: "Ionization Score",
            key: "ionizationScore",
            type: "number",
            digits: 4,
            tooltip:
              "Score reflecting expected ionization behavior under the selected modifier and mode.",
          },
        ]
      : []),
    ...(hasAny("gcmsCosineScore")
      ? [
          {
            header: "Cosine Score",
            key: "gcmsCosineScore",
            type: "number",
            digits: 4,
          },
        ]
      : []),
    ...(hasAny("matchedPeaks")
      ? [
          {
            header: "Matched Peaks",
            key: "matchedPeaks",
            type: "number",
            digits: 0,
          },
        ]
      : []),
    ...(hasAny("queryPeakCount")
      ? [
          {
            header: "Query Peaks",
            key: "queryPeakCount",
            type: "number",
            digits: 0,
          },
        ]
      : []),
    ...(hasAny("libraryPeakCount")
      ? [
          {
            header: "Library Peaks",
            key: "libraryPeakCount",
            type: "number",
            digits: 0,
          },
        ]
      : []),
    ...(hasAny("dbRI")
      ? [
          {
            header: "DB RI",
            key: "dbRI",
            type: "number",
            digits: 2,
            tooltip: "Reference database retention index.",
          },
        ]
      : []),
    ...(hasAny("riError")
      ? [
          {
            header: "RI Error (absolute)",
            key: "riError",
            type: "number",
            digits: 2,
            tooltip: SIGNED_ERROR_TOOLTIPS.riError,
          },
        ]
      : []),
    ...(hasAny("riErrorPct")
      ? [
          {
            header: "RI Error (%)",
            key: "riErrorPct",
            type: "number",
            digits: 2,
            tooltip: SIGNED_ERROR_TOOLTIPS.riErrorPct,
          },
        ]
      : []),
    ...(hasAny("dbEffectiveMobility")
      ? [
          {
            header: "DB Eff. Mobility (mm²/(kV·min))",
            key: "dbEffectiveMobility",
            type: "number",
            digits: 4,
          },
        ]
      : []),
    ...(hasAny("dbCcs")
      ? [{ header: "DB CCS (Å²)", key: "dbCcs", type: "number", digits: 3 }]
      : []),
    ...(hasAny("ccsError")
      ? [
          {
            header: "CCS Error (Å²)",
            key: "ccsError",
            type: "number",
            digits: 3,
            tooltip: SIGNED_ERROR_TOOLTIPS.ccsError,
          },
        ]
      : []),
    ...(hasAny("ccsErrorPct")
      ? [
          {
            header: "CCS Error (%)",
            key: "ccsErrorPct",
            type: "number",
            digits: 2,
            tooltip: SIGNED_ERROR_TOOLTIPS.ccsErrorPct,
          },
        ]
      : []),
    ...visibleExtraColumns,
    { header: "External IDs", key: "externalIds", type: "identifiers" },
    { header: "Pathways", key: "pathways", type: "pathways" },
  ];

  return rawColumns
    .filter((column) => column?.key && !hiddenColumnKeys.has(column.key))
    .map((column) => ({
      ...column,
      header: columnLabelOverrides[column.key] || column.header,
      tooltip:
        columnTooltipOverrides[column.key] ||
        column.tooltip ||
        SIGNED_ERROR_TOOLTIPS[column.key] ||
        undefined,
    }));
};

const ResultsTable = ({
  results,
  extraColumns = [],
  forceColumns = [],
  hiddenColumns = [],
  columnLabelOverrides = {},
  columnTooltipOverrides = {},
  onRowClick,
  selectedRowId = null,
  getRowId,
  isRowSelectable,
}) => {
  const [sort, setSort] = useState(null);

  useEffect(() => {
    setSort(null);
  }, [results]);

  const normalizedResults = useMemo(
    () => (Array.isArray(results) ? results.map(normalizeCompound) : []),
    [results]
  );

  const columns = useMemo(
    () =>
      getColumns(normalizedResults, {
        extraColumns,
        forceColumns,
        hiddenColumns,
        columnLabelOverrides,
        columnTooltipOverrides,
      }),
    [
      normalizedResults,
      extraColumns,
      forceColumns,
      hiddenColumns,
      columnLabelOverrides,
      columnTooltipOverrides,
    ]
  );

  const sortedRows = useMemo(() => {
    const rows = normalizedResults.map((item, index) => ({ item, index }));
    const column = columns.find((entry) => entry.key === sort?.key);
    if (!column) return rows;

    return rows.sort((left, right) => {
      const a = getSortValue(left.item, column);
      const b = getSortValue(right.item, column);
      if (a === null && b === null) return left.index - right.index;
      if (a === null) return 1;
      if (b === null) return -1;
      const comparison =
        column.type === "number"
          ? a - b
          : a.localeCompare(b, undefined, {
              numeric: true,
              sensitivity: "base",
            });
      return (
        (sort.direction === "ascending" ? comparison : -comparison) ||
        left.index - right.index
      );
    });
  }, [normalizedResults, columns, sort]);

  const toggleColumnSort = (columnKey) => {
    setSort((current) => {
      if (current?.key !== columnKey) {
        return { key: columnKey, direction: "ascending" };
      }
      if (current.direction === "ascending") {
        return { key: columnKey, direction: "descending" };
      }
      return null;
    });
  };

  const storeCompound = (compound) => {
    const compoundId = compound?.compoundId ?? compound?.id;
    if (!compoundId) return;
    try {
      localStorage.setItem(`compound:${compoundId}`, JSON.stringify(compound));
    } catch {
      // ignore storage errors
    }
  };

  if (!normalizedResults.length) {
    return <p className="results-empty-inline">No results available</p>;
  }

  return (
    <div className="results-container">
      <div className="results-table-scroll">
        <table className="results-table">
          <thead>
            <tr>
              {columns.map((column) => {
                const isNumeric = column.type === "number";
                const alignClass = isNumeric ? "num-cell" : "text-cell";
                return (
                  <th
                    key={column.key}
                    scope="col"
                    className={`${alignClass} ${column.className || ""}`.trim()}
                    aria-sort={
                      sort?.key === column.key ? sort.direction : "none"
                    }
                    title={column.tooltip}
                  >
                    <button
                      type="button"
                      className="results-sort-button"
                      title={column.tooltip}
                      onClick={() => toggleColumnSort(column.key)}
                    >
                      {column.header}{" "}
                      <span aria-hidden="true">
                        {sort?.key === column.key
                          ? sort.direction === "ascending"
                            ? "↑"
                            : "↓"
                          : "↕"}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map(({ item, index }) => {
              const compoundId = item.compoundId ?? `${index + 1}`;
              const rowId =
                typeof getRowId === "function"
                  ? getRowId(item, index)
                  : item.compoundId ?? item.id ?? `${index + 1}`;
              const rowSelectable =
                typeof onRowClick === "function" &&
                (typeof isRowSelectable === "function"
                  ? isRowSelectable(item, index, rowId)
                  : true);
              const rowSelected =
                selectedRowId !== null &&
                selectedRowId !== undefined &&
                rowId === selectedRowId;

              return (
                <tr
                  key={`${compoundId}-${index}`}
                  className={rowSelected ? "selected-result-row" : ""}
                  onClick={
                    rowSelectable ? () => onRowClick(item, rowId) : undefined
                  }
                  style={{ cursor: rowSelectable ? "pointer" : "default" }}
                >
                  {columns.map((column) => {
                    const value = item[column.key];
                    const isNumeric = column.type === "number";
                    const alignClass = isNumeric ? "num-cell" : "text-cell";
                    const cellClassName =
                      `${alignClass} ${column.className || ""}`.trim();

                    if (column.type === "id") {
                      return (
                        <td
                          key={column.key}
                          className={`id-column ${cellClassName}`.trim()}
                        >
                          <Link
                            to={`/compound/${encodeURIComponent(compoundId)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(event) => {
                              event.stopPropagation();
                              storeCompound(item);
                            }}
                          >
                            {compoundId}
                          </Link>
                        </td>
                      );
                    }

                    if (column.type === "pathways") {
                      return (
                        <td key={column.key} className={cellClassName}>
                          <PathwaysCell
                            pathways={item.pathwayEntries || item.pathways}
                          />
                        </td>
                      );
                    }

                    if (column.type === "identifiers") {
                      return (
                        <td key={column.key} className={cellClassName}>
                          <IdentifiersCell row={item} />
                        </td>
                      );
                    }

                    if (column.external) {
                      const cleanValue = hasValue(value) ? value : null;
                      const buildLink = externalLinkByLabel[column.header];
                      return (
                        <td key={column.key} className={cellClassName}>
                          {cleanValue && buildLink ? (
                            <a
                              href={buildLink(cleanValue)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {cleanValue}
                            </a>
                          ) : (
                            EMPTY_VALUE
                          )}
                        </td>
                      );
                    }

                    if (column.type === "number") {
                      return (
                        <td key={column.key} className={cellClassName}>
                          {formatNumber(value, column.digits)}
                        </td>
                      );
                    }

                    return (
                      <td key={column.key} className={cellClassName}>
                        {hasValue(value) ? value : EMPTY_VALUE}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ResultsTable;
