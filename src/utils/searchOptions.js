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

export const CCS_TOLERANCE_MODE_OPTIONS = [
  { value: "PERCENTAGE", label: "%" },
  { value: "ABSOLUTE", label: "Å²" },
];

export const RI_TOLERANCE_MODE_OPTIONS = [
  { value: "PERCENTAGE", label: "%" },
  { value: "ABSOLUTE", label: "RI units" },
];

export const MT_TOLERANCE_MODE_OPTIONS = [
  { value: "PERCENTAGE", label: "%" },
  { value: "ABSOLUTE", label: "min" },
];

export const EFF_MOB_TOLERANCE_MODE_OPTIONS = [
  { value: "PERCENTAGE", label: "%" },
  { value: "ABSOLUTE", label: "mm² / (kV·min)" },
];

export const RMT_TOLERANCE_MODE_OPTIONS = [
  { value: "PERCENTAGE", label: "%" },
  { value: "ABSOLUTE", label: "Absolute (RMT)" },
];

export const CEMS_POLARITY_OPTIONS = [
  { value: "Direct", label: "Direct" },
  { value: "Reverse", label: "Reverse" },
];

export const DEFAULT_MZ_TOLERANCE = "10";
export const DEFAULT_FRAGMENT_MZ_TOLERANCE = "30";
export const DEFAULT_GCMS_FRAGMENT_MZ_TOLERANCE = "100";
export const DEFAULT_CCS_TOLERANCE = "2";
export const DEFAULT_RI_TOLERANCE = "10";
export const DEFAULT_CEMS_TOLERANCE = "10";

const API_BASE = (() => {
  const configured = import.meta.env.VITE_API_URL || "/api/";
  return configured.endsWith("/") ? configured : `${configured}/`;
})();

export const API_DOCS_URLS = {
  swaggerUi: `${API_BASE}swagger-ui.html`,
  openApiJson: `${API_BASE}openapi/cmm-api`,
  openApiYaml: `${API_BASE}openapi.yaml/cmm-api`,
};
