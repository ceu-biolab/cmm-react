import { describe, expect, it } from "vitest";
import {
  extractPathwayEntries,
  normalizeAnnotation,
  normalizeCompound,
} from "../../utils/resultNormalization";

describe("resultNormalization pathways", () => {
  it("preserves KEGG pathway links from pre-normalized pathwayEntries", () => {
    const normalizedInput = {
      pathways: ["Fatty acid metabolism"],
      pathwayEntries: [
        {
          name: "Fatty acid metabolism",
          keggPathwayId: "map01212",
          keggPathwayUrl: "https://www.kegg.jp/kegg-bin/show_pathway?map01212",
        },
      ],
    };

    const normalized = normalizeCompound(normalizedInput);

    expect(normalized.pathwayEntries).toHaveLength(1);
    expect(normalized.pathwayEntries[0].keggPathwayId).toBe("map01212");
    expect(normalized.pathwayEntries[0].keggPathwayUrl).toBe(
      "https://www.kegg.jp/kegg-bin/show_pathway?map01212"
    );
  });

  it("supports species-specific KEGG pathway IDs", () => {
    const entries = extractPathwayEntries([
      {
        pathwayName: "Glycolysis / Gluconeogenesis",
        pathwayMap: "hsa00010",
      },
    ]);

    expect(entries).toHaveLength(1);
    expect(entries[0].keggPathwayId).toBe("hsa00010");
    expect(entries[0].keggPathwayUrl).toBe(
      "https://www.kegg.jp/kegg-bin/show_pathway?hsa00010"
    );
  });

  it("routes KEGG network IDs to /entry/ rather than show_pathway", () => {
    const entries = extractPathwayEntries([
      {
        pathwayName: "nt06210  ERK signaling",
        pathwayMap: "NETWORK",
      },
    ]);

    expect(entries).toHaveLength(1);
    expect(entries[0].keggPathwayId).toBe("nt06210");
    expect(entries[0].keggPathwayUrl).toBe(
      "https://www.kegg.jp/entry/nt06210"
    );
  });
});

describe("resultNormalization search metadata", () => {
  it("maps LC score entries to component score columns", () => {
    const normalized = normalizeAnnotation({
      compound: {
        compoundId: 123,
        compoundName: "L-palmitoylcarnitine",
      },
      scores: [
        {
          ionizationScore: 1,
          adductRelationScore: 1,
          rtScore: 0.75,
          finalScore: 0.82,
        },
      ],
    });

    expect(normalized.finalScore).toBe(0.82);
    expect(normalized.ionizationScore).toBe(1);
    expect(normalized.adductScore).toBe(1);
    expect(normalized.rtScore).toBe(0.75);
  });

  it("preserves direct LC component scores during repeated normalization", () => {
    const normalized = normalizeCompound({
      compoundId: 123,
      compoundName: "L-palmitoylcarnitine",
      ionizationScore: 1,
      adductScore: 1,
      rtScore: 0.75,
    });

    expect(normalized.ionizationScore).toBe(1);
    expect(normalized.adductScore).toBe(1);
    expect(normalized.rtScore).toBe(0.75);
  });

  it("keeps MS/MS spectrum source on normalized rows", () => {
    const normalized = normalizeCompound({
      compoundId: 520,
      compoundName: "Retinol",
      spectrumSource: "experimental",
    });

    expect(normalized.spectrumSource).toBe("experimental");
  });

  it("builds one external IDs export value with padded NP Atlas identifiers", () => {
    const normalized = normalizeCompound({
      compoundId: 123,
      casID: "50-00-0",
      keggID: "C00001",
      npatlasID: 1234,
      hmdbID: null,
    });

    expect(normalized.npatlasID).toBe("NPA001234");
    expect(normalized.externalIds).toBe(
      "CAS: 50-00-0; KEGG: C00001; NP Atlas: NPA001234"
    );
  });

  it("calculates signed GC-MS RI error as IUPAC percentage of reference dbRI", () => {
    const normalizedPositive = normalizeAnnotation({
      gcmsCompound: {
        compoundId: 123,
        dbRI: 1350,
      },
      experimentalRI: 1500,
      deltaRI: 150,
      matchedSpectrumId: 42,
      matchedPeaks: 7,
      queryPeakCount: 19,
      libraryPeakCount: 25,
    });

    expect(normalizedPositive.dbRI).toBe(1350);
    expect(normalizedPositive.riError).toBe(150);
    expect(normalizedPositive.riErrorPct).toBeCloseTo((150 / 1350) * 100, 6);
    expect(normalizedPositive.matchedSpectrumId).toBe(42);
    expect(normalizedPositive.matchedPeaks).toBe(7);
    expect(normalizedPositive.queryPeakCount).toBe(19);
    expect(normalizedPositive.libraryPeakCount).toBe(25);

    const normalizedNegative = normalizeAnnotation({
      gcmsCompound: {
        compoundId: 124,
        dbRI: 1650,
      },
      experimentalRI: 1500,
      deltaRI: -150,
    });

    expect(normalizedNegative.riError).toBe(-150);
    expect(normalizedNegative.riErrorPct).toBeCloseTo((-150 / 1650) * 100, 6);
  });

  it("maps deltaCcs, deltaCcsPct, dbEffectiveMobility, and mzCalc on annotations", () => {
    const normalized = normalizeAnnotation({
      compound: {
        compoundId: 321,
        compoundName: "Test Lipid",
        dbCcs: 290.0,
      },
      deltaCcs: -1.5,
      deltaCcsPct: -0.52,
      dbEffectiveMobility: 1120.5,
      mzCalc: 291.1299,
    });

    expect(normalized.ccsError).toBe(-1.5);
    expect(normalized.ccsErrorPct).toBe(-0.52);
    expect(normalized.dbEffectiveMobility).toBe(1120.5);
    expect(normalized.mzCalc).toBe(291.1299);
  });

  it("does not calculate a relative RI error without a valid reference dbRI", () => {
    const normalized = normalizeAnnotation({
      gcmsCompound: { compoundId: 123, dbRI: 0 },
      experimentalRI: 1500,
      deltaRI: 150,
    });

    expect(normalized.riError).toBe(150);
    expect(normalized.riErrorPct).toBeNull();
  });
});
