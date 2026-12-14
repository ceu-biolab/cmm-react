export const CHROMATOGRAPHY_MODE_OPTIONS = [
  { value: "RP", label: "RP (Reversed-Phase)" },
  { value: "HILIC", label: "HILIC" },
  { value: "NONE", label: "Other (skip RT scoring)" },
];

export const DEFAULT_CHROMATOGRAPHY_MODE = "RP";

export const MODIFIER_OPTIONS = [
  { value: "NONE", label: "None" },
  { value: "NH3", label: "NH3" },
  { value: "HCOO", label: "HCOO" },
  { value: "CH3COO", label: "CH3COO" },
  { value: "HCOONH4", label: "HCOONH4" },
  { value: "CH3COONH4", label: "CH3COONH4" },
];

export const DEFAULT_MODIFIER_TYPE = "NONE";

export const SCORE_TYPE_OPTIONS = [
  { value: "COSINE", label: "Cosine" },
  { value: "MODIFIED_COSINE", label: "Modified Cosine" },
];

export const DEFAULT_SCORE_TYPE = "COSINE";

export const CID_ENERGY_OPTIONS = [
  { value: "ALL", label: "All" },
  { value: "LOW", label: "Low" },
  { value: "MED", label: "Medium" },
  { value: "HIGH", label: "High" },
];

export const DEFAULT_CID_ENERGY = "ALL";

export const SPECTRUM_SOURCE_OPTIONS = [
  { value: "ALL", label: "All" },
  { value: "experimental", label: "Experimental" },
  { value: "predicted", label: "Predicted" },
];

export const METABOLITE_TYPE_OPTIONS = [
  { value: "ALL", label: "All" },
  { value: "ONLYLIPIDS", label: "Only Lipids" },
];

export const IONIZATION_MODE_OPTIONS = [
  { value: "POSITIVE", label: "Positive" },
  { value: "NEGATIVE", label: "Negative" },
];

export const CEMS_IONIZATION_MODE_OPTIONS = [
  { value: "positive", label: "Positive" },
  { value: "negative", label: "Negative" },
];

export const CEMS_EFFMOB_IONIZATION_MODE_OPTIONS = [
  { value: "Positive", label: "Positive" },
  { value: "Negative", label: "Negative" },
];

export const MZ_TOLERANCE_MODE_OPTIONS = [
  { value: "PPM", label: "ppm" },
  { value: "MDA", label: "mDa" },
];

export const GCMS_MZ_TOLERANCE_MODE_OPTIONS = [
  { value: "MDA", label: "mDa" },
  { value: "PPM", label: "ppm" },
];

export const RELATIVE_TOLERANCE_MODE_OPTIONS = [
  { value: "PERCENTAGE", label: "%" },
  { value: "ABSOLUTE", label: "Absolute" },
];

export const CEMS_RELATIVE_TOLERANCE_MODE_OPTIONS = [
  { value: "percentage", label: "%" },
  { value: "absolute", label: "Absolute" },
];

const API_BASE = (() => {
  const configured = import.meta.env.VITE_API_URL || "/api/";
  return configured.endsWith("/") ? configured : `${configured}/`;
})();

export const API_DOCS_URLS = {
  swaggerUi: `${API_BASE}swagger-ui.html`,
  openApiJson: `${API_BASE}openapi/cmm-api`,
  openApiYaml: `${API_BASE}openapi.yaml/cmm-api`,
};
