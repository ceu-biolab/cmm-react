import { createXlsxWorkbook } from "./xlsxWriter";

const FEATURE_META_COLUMNS = [
  { key: "experimentalMz", header: "Experimental m/z" },
  { key: "experimentalRt", header: "Experimental RT (min)" },
  { key: "experimentalCcs", header: "Experimental CCS (Å²)" },
  { key: "experimentalMt", header: "Experimental MT (min)" },
  { key: "experimentalRmt", header: "Experimental RMT" },
  {
    key: "experimentalEffMob",
    header: "Experimental Eff. Mobility (mm²/(kV·min))",
  },
  { key: "detectedAdduct", header: "Detected Adduct" },
];

export const serializeExportValue = (value) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (Array.isArray(value)) {
    return value.join("; ");
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
};

const toSpreadsheetCellValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return serializeExportValue(value);
};

const escapeCsvValue = (value) => {
  const serialized = serializeExportValue(value);
  return `"${serialized.replace(/"/g, '""')}"`;
};

const normalizeFeatureMeta = (rawMeta = {}) => {
  if (!rawMeta || typeof rawMeta !== "object") {
    return {};
  }

  const cleaned = {};
  FEATURE_META_COLUMNS.forEach(({ key }) => {
    const val = rawMeta[key];
    if (val !== null && val !== undefined && val !== "") {
      cleaned[key] = val;
    }
  });
  return cleaned;
};

export const normalizeExportGroups = (groups = []) =>
  Array.isArray(groups)
    ? groups.map((group, index) => ({
        featureIndex: group?.featureIndex ?? index + 1,
        featureLabel:
          group?.featureLabel || group?.label || `Feature ${index + 1}`,
        featureMeta: normalizeFeatureMeta(group?.featureMeta),
        compounds: Array.isArray(group?.compounds) ? group.compounds : [],
      }))
    : [];

const getActiveFeatureMetaColumns = (normalizedGroups) =>
  FEATURE_META_COLUMNS.filter(({ key }) =>
    normalizedGroups.some(
      (group) =>
        group.featureMeta[key] !== undefined &&
        group.featureMeta[key] !== null &&
        group.featureMeta[key] !== ""
    )
  );

const sanitizeWorksheetName = (name, index, usedNames) => {
  const fallback = `Feature ${index + 1}`;
  const cleanName =
    String(name || fallback)
      .replace(/[\]:*?/\\]/g, " ")
      .replace(/\[/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 31) || fallback;

  let nextName = cleanName;
  let suffix = 2;

  while (usedNames.has(nextName)) {
    const suffixText = ` ${suffix}`;
    nextName = `${cleanName.slice(0, 31 - suffixText.length)}${suffixText}`;
    suffix += 1;
  }

  usedNames.add(nextName);
  return nextName;
};

const pickExportKeys = (row = {}, keys = []) =>
  keys.reduce((acc, key) => {
    acc[key] = row[key] ?? "";
    return acc;
  }, {});

export const buildCsvContent = ({
  data = [],
  headers = [],
  keys = [],
  groups,
}) => {
  const normalizedGroups = normalizeExportGroups(groups);

  if (normalizedGroups.length) {
    const activeMetaColumns = getActiveFeatureMetaColumns(normalizedGroups);
    const csvHeaders = [
      "Feature Index",
      "Feature",
      ...activeMetaColumns.map((col) => col.header),
      ...headers,
    ];
    const csvRows = [csvHeaders.map(escapeCsvValue).join(",")];

    normalizedGroups.forEach((group) => {
      group.compounds.forEach((row) => {
        const values = [
          group.featureIndex,
          group.featureLabel,
          ...activeMetaColumns.map((col) => group.featureMeta[col.key] ?? ""),
          ...keys.map((key) => row[key]),
        ].map(escapeCsvValue);
        csvRows.push(values.join(","));
      });
    });

    return csvRows.join("\n");
  }

  const csvRows = [headers.map(escapeCsvValue).join(",")];

  data.forEach((row) => {
    const values = keys.map((key) => escapeCsvValue(row[key]));
    csvRows.push(values.join(","));
  });

  return csvRows.join("\n");
};

export const buildJsonContent = ({ data = [], keys = [], groups }) => {
  const normalizedGroups = normalizeExportGroups(groups);

  if (normalizedGroups.length) {
    return JSON.stringify(
      {
        features: normalizedGroups.map((group) => ({
          featureIndex: group.featureIndex,
          featureLabel: group.featureLabel,
          ...group.featureMeta,
          compounds: group.compounds.map((row) => pickExportKeys(row, keys)),
        })),
      },
      null,
      2
    );
  }

  return JSON.stringify(data.map((row) => pickExportKeys(row, keys)), null, 2);
};

export const buildExcelContent = ({
  data = [],
  headers = [],
  keys = [],
  groups,
}) => {
  const normalizedGroups = normalizeExportGroups(groups);

  if (normalizedGroups.length) {
    const usedNames = new Set();
    const activeMetaColumns = getActiveFeatureMetaColumns(normalizedGroups);
    const sheetHeaders = [
      ...activeMetaColumns.map((col) => col.header),
      ...headers,
    ];

    const sheets = normalizedGroups.map((group, index) => {
      const worksheetName = sanitizeWorksheetName(
        group.featureLabel,
        index,
        usedNames
      );
      const rows = group.compounds.map((row) => [
        ...activeMetaColumns.map((col) =>
          toSpreadsheetCellValue(group.featureMeta[col.key])
        ),
        ...keys.map((key) => toSpreadsheetCellValue(row[key])),
      ]);

      return {
        name: worksheetName,
        headers: sheetHeaders,
        rows,
      };
    });

    return createXlsxWorkbook(sheets);
  }

  const rows = (data || []).map((row) =>
    keys.map((key) => toSpreadsheetCellValue(row[key]))
  );

  return createXlsxWorkbook([
    {
      name: "Results",
      headers,
      rows,
    },
  ]);
};
