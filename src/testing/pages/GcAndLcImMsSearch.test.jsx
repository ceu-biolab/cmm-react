import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserRouter } from "react-router-dom";
import axios from "axios";
import GcMsSearch from "../../pages/gcmsSearch/GcMsSearch";
import LcImMsSearch from "../../pages/lcmsSearch/LcImMsSearch";
import "@testing-library/jest-dom/vitest";

vi.mock("axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

beforeEach(() => {
  axios.get.mockRejectedValue(new Error("Network disabled for tests"));
  axios.post.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("GcMsSearch", () => {
  it("submits mandatory RI and m/z tolerance modes and optional scoring filters", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({
      data: {
        riexperimental: 1500,
        gcmsSpectrumExperimental: {
          peaks: [{ mz: 115.0376, intensity: 100 }],
        },
        gcmsAnnotations: [
          {
            experimentalRI: 1500,
            deltaRI: -75,
            gcmsCosineScore: 0.88,
            matchedPeaks: 8,
            queryPeakCount: 19,
            libraryPeakCount: 22,
            gcmsCompound: {
              compoundId: 500,
              compoundName: "Test GC Compound",
              formula: "C10H18O2",
              mass: 170.1307,
              dbRI: 1575,
              gcmsspectrum: [{ peaks: [{ mz: 115.0376, intensity: 95 }] }],
            },
          },
        ],
      },
    });

    render(
      <BrowserRouter>
        <GcMsSearch />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        "/api/gcms-search",
        expect.objectContaining({
          gcmsSpectrumExperimental: {
            peaks: expect.arrayContaining([
              expect.objectContaining({ mz: 115.0376, intensity: 100 }),
            ]),
          },
          riToleranceMode: "PERCENTAGE",
          mzTolerance: 100,
          mzToleranceMode: "MDA",
          formulaType: "CHNOPS",
          scoreThreshold: 0.3,
          minMatchedPeaks: 1,
        }),
        expect.any(Object)
      )
    );

    expect(await screen.findByRole("cell", { name: "-75.00" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "-4.76" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1575.00" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "8" })).toBeInTheDocument();
  });
});

describe("LcImMsSearch", () => {
  it("sends mandatory databases and metaboliteType, displays signed CCS errors, and highlights detected adduct", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({
      data: {
        imFeatures: [
          {
            feature: { mzValue: 790.63203, ccsValue: 291.175, rtValue: 6.0 },
            detectedAdduct: "[M+Na]+",
            annotationsByAdducts: [
              {
                adduct: "[M+Na]+",
                detected: true,
                annotations: [
                  {
                    compound: {
                      compoundId: 801,
                      compoundName: "Detected IM Lipid",
                      formula: "C42H82NO8P",
                      mass: 759.5778,
                      dbCcs: 292.0,
                    },
                    deltaCcs: -0.825,
                    deltaCcsPct: -0.28,
                    massErrorPpm: 0.5,
                    scores: [{ rtScore: 0.9, adductRelationScore: 1, ionizationScore: 1 }],
                  },
                ],
              },
              {
                adduct: "[M+H]+",
                detected: false,
                annotations: [
                  {
                    compound: {
                      compoundId: 802,
                      compoundName: "Other IM Lipid",
                      formula: "C44H86NO8P",
                      mass: 789.6247,
                      dbCcs: 290.0,
                    },
                    deltaCcs: 1.175,
                    deltaCcsPct: 0.41,
                    massErrorPpm: -0.3,
                    scores: [{ rtScore: 0.5, adductRelationScore: 0.5, ionizationScore: 0.5 }],
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    render(
      <BrowserRouter>
        <LcImMsSearch />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        "/api/lcimms-search",
        expect.objectContaining({
          databases: ["HMDB", "LIPIDMAPS", "KEGG", "INHOUSE", "FAHFA"],
          metaboliteType: "ALL",
          formulaType: "CHNOPS",
          bufferGas: "N2",
          experimentParameters: {
            ionMode: "POSITIVE",
            modifierType: "NONE",
            chromatographyMode: "RP",
          },
        }),
        expect.any(Object)
      )
    );

    expect(await screen.findByText("Detected IM Lipid")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "-0.825" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "-0.28" })).toBeInTheDocument();
    expect(screen.getByText("Detected: [M+Na]+")).toBeInTheDocument();
    expect(screen.getByText(/RT 6\.00 min/i)).toBeInTheDocument();
  });
});
