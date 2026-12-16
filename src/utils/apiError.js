const DEFAULT_FIELD_LABELS = {
  mz: "Experimental m/z",
  mzValue: "Experimental m/z",
  mass: "Experimental m/z",
  precursorIonMZ: "Precursor m/z",
  precursorIonMz: "Precursor m/z",
  mzValues: "Experimental m/z Values",
  masses: "Experimental m/z Values",
  precursorIonMZs: "Precursor m/z Values",
  tolerance: "m/z Tolerance",
  mzTolerance: "m/z Tolerance",
  tolerancePrecursorIon: "Precursor m/z Tolerance",
  toleranceMode: "m/z Tolerance Mode",
  mzToleranceMode: "m/z Tolerance Mode",
  toleranceModePrecursorIon: "Precursor m/z Tolerance Mode",
  toleranceFragments: "Fragment m/z Tolerance",
  toleranceModeFragments: "Fragment m/z Tolerance Mode",
  adducts: "Adducts",
  adductsString: "Adducts",
  ionizationMode: "Ionization Mode",
  ionMode: "Ionization Mode",
  "experimentParameters.ionMode": "Ionization Mode",
  databases: "Databases",
  metaboliteType: "Metabolites",
  formulaType: "Chemical Alphabet",
  chromatographyMode: "Chromatography Mode",
  "experimentParameters.chromatographyMode": "Chromatography Mode",
  modifiersType: "Modifiers",
  "experimentParameters.modifierType": "Modifiers",
  retentionTimes: "Retention Times (min)",
  rtValues: "Retention Times (min)",
  compositeSpectrum: "Composite Spectra",
  ccsValues: "CCS Values (Å²)",
  ccsTolerance: "CCS Tolerance",
  ccsToleranceMode: "CCS Tolerance Mode",
  bufferGas: "Buffer Gas",
  derivatizationMethod: "Derivatization Method",
  columnType: "Column Type",
  retentionIndex: "Retention Index (RI)",
  retentionIndexTolerance: "RI Tolerance",
  riToleranceMode: "RI Tolerance Mode",
  gcmsSpectrumExperimental: "Spectrum",
  "gcmsSpectrumExperimental.peaks": "Spectrum",
  spectrum: "Spectrum",
  fragmentsMZsIntensities: "Fragment Spectrum",
  "fragmentsMZsIntensities.peaks": "Fragment Spectrum",
  fragmentsMZsIntensitiesList: "Fragment Spectra",
  cIDEnergy: "Collision Energy (CID)",
  scoreType: "Spectral Scoring",
  scoreThreshold: "Min Score Threshold",
  minMatchedPeaks: "Min Matched Peaks",
  bufferCode: "Buffer",
  temperature: "Temperature (°C)",
  polarity: "Polarity",
  effectiveMobilities: "Effective Mobilities",
  effectiveMobilityTolerance: "Effective Mobility Tolerance",
  effectiveMobilityToleranceMode: "Effective Mobility Tolerance Mode",
  relativeMigrationTimes: "Relative Migration Times (RMT)",
  rmtTolerance: "RMT Tolerance",
  rmtToleranceMode: "RMT Tolerance Mode",
  rmtReference: "RMT Reference Compound",
  migrationTimes: "Migration Times (min)",
  migrationTimeTolerance: "Migration Time Tolerance",
  mtToleranceMode: "Migration Time Tolerance Mode",
  marker: "Marker Compound",
  markerTime: "Marker Time (min)",
  marker1: "Marker 1",
  marker1Time: "Marker 1 Time (min)",
  marker2: "Marker 2",
  marker2Time: "Marker 2 Time (min)",
  capillaryLength: "Capillary Length (mm)",
  capillaryVoltage: "Capillary Voltage (kV)",
  compoundName: "Compound Name",
  formula: "Formula",
};

const GENERIC_VALIDATION_DETAILS = new Set([
  "request validation failed",
  "validation failed",
  "bad request",
]);

const INTERNAL_ERROR_PATTERN =
  /(?:\bat\s+[\w.$]+\(|java\.lang\.|org\.springframework\.|jakarta\.|com\.fasterxml\.|NullPointerException|SQLException|StackTrace|Exception:\s)/i;

const isSafeMessage = (message) => {
  if (typeof message !== "string") return false;
  const trimmed = message.trim();
  if (!trimmed) return false;
  if (trimmed.length > 800) return false;
  if (INTERNAL_ERROR_PATTERN.test(trimmed)) return false;
  return true;
};

const humanizeFieldKey = (key) => {
  const cleaned = String(key ?? "")
    .replace(/\[\d+\]/g, "")
    .split(".")
    .pop();
  if (!cleaned) return "Field";
  return cleaned
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const resolveFieldLabel = (key, fieldLabels = {}) => {
  const normalizedKey = String(key ?? "").trim();
  const baseKey = normalizedKey.replace(/\[\d+\]/g, "");
  return (
    fieldLabels[normalizedKey] ||
    fieldLabels[baseKey] ||
    DEFAULT_FIELD_LABELS[normalizedKey] ||
    DEFAULT_FIELD_LABELS[baseKey] ||
    humanizeFieldKey(normalizedKey)
  );
};

const resolveMappedFieldKey = (rawKey, fieldKeyMap = {}) => {
  const normalizedKey = String(rawKey ?? "").trim();
  const baseKey = normalizedKey.replace(/\[\d+\]/g, "");
  return fieldKeyMap[normalizedKey] || fieldKeyMap[baseKey] || baseKey || normalizedKey;
};

const inferFieldKeyFromDetail = (detail) => {
  if (typeof detail !== "string") return null;
  const trimmed = detail.trim();
  if (!trimmed) return null;

  const knownKeys = Object.keys(DEFAULT_FIELD_LABELS).sort(
    (a, b) => b.length - a.length
  );

  for (const key of knownKeys) {
    if (key.includes(".")) continue;
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(trimmed)) {
      return key;
    }
  }

  return null;
};

const extractProblemDetails = (data) => {
  if (!data) {
    return { fieldEntries: [], detailMessage: null };
  }

  if (typeof data === "string") {
    return { fieldEntries: [], detailMessage: data.trim() || null };
  }

  if (Array.isArray(data)) {
    const texts = data
      .filter((item) => typeof item === "string" && item.trim())
      .map((item) => item.trim());
    return {
      fieldEntries: [],
      detailMessage: texts.length ? texts.join(" ") : null,
    };
  }

  if (typeof data !== "object") {
    return { fieldEntries: [], detailMessage: null };
  }

  const fieldEntries = [];
  if (Array.isArray(data.errors)) {
    data.errors.forEach((entry) => {
      if (typeof entry === "string" && entry.trim()) {
        fieldEntries.push({ field: null, message: entry.trim() });
      } else if (entry && typeof entry === "object") {
        const message =
          typeof entry.message === "string"
            ? entry.message.trim()
            : typeof entry.defaultMessage === "string"
            ? entry.defaultMessage.trim()
            : "";
        if (message) {
          fieldEntries.push({
            field: entry.field || entry.parameter || null,
            message,
          });
        }
      }
    });
  } else if (data.errors && typeof data.errors === "object") {
    Object.entries(data.errors).forEach(([field, rawVal]) => {
      if (typeof rawVal === "string" && rawVal.trim()) {
        fieldEntries.push({ field, message: rawVal.trim() });
      } else if (Array.isArray(rawVal)) {
        rawVal
          .filter((item) => typeof item === "string" && item.trim())
          .forEach((item) => {
            fieldEntries.push({ field, message: item.trim() });
          });
      }
    });
  }

  const candidates = [data.detail, data.message, data.error, data.title]
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => value.trim());

  const specificDetail =
    candidates.find(
      (candidate) => !GENERIC_VALIDATION_DETAILS.has(candidate.toLowerCase())
    ) ||
    candidates[0] ||
    null;

  return {
    fieldEntries,
    detailMessage: specificDetail,
  };
};

export const buildValidationError = (
  fieldErrors = {},
  {
    summary = "Please fix the highlighted fields before submitting.",
    fieldLabels = {},
  } = {}
) => {
  const cleanedFieldErrors = {};
  const details = [];

  Object.entries(fieldErrors || {}).forEach(([field, message]) => {
    const trimmed = String(message ?? "").trim();
    if (!trimmed) return;
    cleanedFieldErrors[field] = trimmed;
    details.push({
      field,
      label: resolveFieldLabel(field, fieldLabels),
      message: trimmed,
    });
  });

  return {
    status: 400,
    summary,
    fieldErrors: cleanedFieldErrors,
    details,
    supportLines: [],
  };
};

export const parseApiError = (
  error,
  {
    action = "submit your request",
    fieldLabels = {},
    fieldKeyMap = {},
  } = {}
) => {
  const status = error?.response?.status ?? null;
  const { fieldEntries, detailMessage } = extractProblemDetails(
    error?.response?.data
  );

  const safeDetail = isSafeMessage(detailMessage) ? detailMessage.trim() : null;
  const fieldErrors = {};
  const details = [];

  fieldEntries.forEach(({ field, message }) => {
    if (!isSafeMessage(message)) return;
    const mappedKey = field ? resolveMappedFieldKey(field, fieldKeyMap) : null;
    const label = field
      ? resolveFieldLabel(mappedKey || field, fieldLabels)
      : null;

    if (mappedKey) {
      fieldErrors[mappedKey] = fieldErrors[mappedKey]
        ? `${fieldErrors[mappedKey]}; ${message}`
        : message;
    }

    details.push({
      field: mappedKey,
      label,
      message,
    });
  });

  if (details.length === 0 && safeDetail && status === 400) {
    const inferredField = inferFieldKeyFromDetail(safeDetail);
    if (inferredField) {
      const mappedKey = resolveMappedFieldKey(inferredField, fieldKeyMap);
      fieldErrors[mappedKey] = safeDetail;
    }
  }

  const timestamp = new Date().toISOString();
  const requestId =
    error?.response?.headers?.["x-request-id"] ||
    error?.response?.headers?.["x-correlation-id"];

  const supportLines = [
    `Timestamp: ${timestamp}`,
    status ? `Status: ${status}` : null,
    error?.config?.method
      ? `Method: ${String(error.config.method).toUpperCase()}`
      : null,
    error?.config?.url ? `Endpoint: ${error.config.url}` : null,
    requestId ? `Request ID: ${requestId}` : null,
  ].filter(Boolean);

  if (!status) {
    return {
      status: null,
      summary:
        "We couldn't reach the server. Please check your connection and try again.",
      fieldErrors: {},
      details: [],
      supportLines,
    };
  }

  if (status >= 500) {
    return {
      status,
      summary: "Something went wrong on our side. Please try again later.",
      fieldErrors: {},
      details: [],
      supportLines,
    };
  }

  if (status === 400 || status === 422) {
    if (details.length > 0) {
      const hasNonGenericDetail =
        safeDetail &&
        !GENERIC_VALIDATION_DETAILS.has(safeDetail.toLowerCase());
      return {
        status,
        summary: hasNonGenericDetail
          ? `We couldn't ${action}. ${safeDetail}`
          : `We couldn't ${action}. Please review the fields below:`,
        fieldErrors,
        details,
        supportLines: [],
      };
    }

    if (safeDetail && !GENERIC_VALIDATION_DETAILS.has(safeDetail.toLowerCase())) {
      return {
        status,
        summary: `We couldn't ${action}. ${safeDetail}`,
        fieldErrors,
        details: [],
        supportLines: [],
      };
    }

    return {
      status,
      summary: `We couldn't ${action}. Please check required fields and number formats, then try again.`,
      fieldErrors,
      details: [],
      supportLines: [],
    };
  }

  if (status === 404) {
    return {
      status,
      summary: safeDetail
        ? `We couldn't ${action}. ${safeDetail}`
        : `We couldn't ${action}. The requested resource was not found.`,
      fieldErrors: {},
      details: [],
      supportLines: [],
    };
  }

  if (safeDetail) {
    return {
      status,
      summary: `We couldn't ${action}. ${safeDetail}`,
      fieldErrors,
      details,
      supportLines: [],
    };
  }

  return {
    status,
    summary: `We couldn't ${action}. Please review your inputs and try again.`,
    fieldErrors,
    details,
    supportLines: [],
  };
};

export const formatApiError = (error, options = {}) => {
  const parsed = parseApiError(error, options);
  const parts = [parsed.summary];

  if (parsed.details.length > 0) {
    const lines = parsed.details.map((item) =>
      item.label ? `- ${item.label}: ${item.message}` : `- ${item.message}`
    );
    parts.push(lines.join("\n"));
  }

  if (parsed.supportLines.length > 0) {
    parts.push(
      `If this keeps happening, contact the owners with:\n${parsed.supportLines.join(
        "\n"
      )}`
    );
  }

  return parts.join("\n\n");
};
