export const CHEMICAL_ALPHABET_OPTIONS = [
  { value: "ALL", label: "All" },
  { value: "CHNOPS", label: "CHNOPS" },
  { value: "CHNOPSCL", label: "CHNOPSCl" },
];
export const DEFAULT_CHEMICAL_ALPHABET = "ALL";

export const toDeuteriumAwareAlphabet = (
  chemicalAlphabet,
  deuteriumEnabled
) => {
  if (!chemicalAlphabet || !deuteriumEnabled) {
    return chemicalAlphabet;
  }

  if (chemicalAlphabet === "ALL") {
    return "ALLD";
  }

  if (chemicalAlphabet === "CHNOPS") {
    return "CHNOPSD";
  }

  if (chemicalAlphabet === "CHNOPSCL") {
    return "CHNOPSCLD";
  }

  return chemicalAlphabet;
};
