import { describe, expect, it } from "vitest";
import {
  CHEMICAL_ALPHABET_OPTIONS,
  DEFAULT_CHEMICAL_ALPHABET,
  toDeuteriumAwareAlphabet,
} from "../../utils/chemicalAlphabet";
import { buildGroupedResultsView } from "../../utils/resultsSummary";

describe("chemicalAlphabet utilities", () => {
  it("maps ALL, CHNOPS, and CHNOPSCL to deuterium-aware enum values", () => {
    expect(DEFAULT_CHEMICAL_ALPHABET).toBe("ALL");
    expect(CHEMICAL_ALPHABET_OPTIONS).toEqual([
      { value: "ALL", label: "All" },
      { value: "CHNOPS", label: "CHNOPS" },
      { value: "CHNOPSCL", label: "CHNOPSCl" },
    ]);
    expect(toDeuteriumAwareAlphabet("ALL", false)).toBe("ALL");
    expect(toDeuteriumAwareAlphabet("ALL", true)).toBe("ALLD");
    expect(toDeuteriumAwareAlphabet("CHNOPS", true)).toBe("CHNOPSD");
    expect(toDeuteriumAwareAlphabet("CHNOPSCL", true)).toBe("CHNOPSCLD");
  });
});

describe("buildGroupedResultsView detected adduct ordering", () => {
  it("pins detected adduct first while keeping remaining adducts in form order", () => {
    const view = buildGroupedResultsView(
      [
        { adduct: "[M+H]+", compounds: [{ compoundId: 1 }], detected: false },
        { adduct: "[M+K]+", compounds: [{ compoundId: 2 }], detected: true },
        { adduct: "[M+Na]+", compounds: [{ compoundId: 3 }], detected: false },
      ],
      ["[M+H]+", "[M+Na]+", "[M+K]+"],
      { detectedLabel: "[M+K]+" }
    );

    expect(view.detectedAdduct).toBe("[M+K]+");
    expect(view.displayGroups.map((g) => g.adduct)).toEqual([
      "[M+K]+",
      "[M+H]+",
      "[M+Na]+",
    ]);
    expect(view.displayGroups.map((g) => g.detected)).toEqual([
      true,
      false,
      false,
    ]);
  });
});
