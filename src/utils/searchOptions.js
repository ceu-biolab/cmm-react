export const CHROMATOGRAPHY_MODE_OPTIONS = [
  { value: "RP", label: "RP (Reversed-Phase)" },
  { value: "HILIC", label: "HILIC" },
  { value: "NONE", label: "None" },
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
  { value: "ALL", label: "ALL" },
  { value: "LOW", label: "LOW" },
  { value: "MED", label: "MED" },
  { value: "HIGH", label: "HIGH" },
];

export const DEFAULT_CID_ENERGY = "ALL";
