export const CHEMICAL_ALPHABET_OPTIONS = ["ALL", "CHNOPS", "CHNOPSCL"];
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
