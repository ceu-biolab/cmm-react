import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserRouter } from "react-router-dom";
import axios from "axios";
import LcMsSearch from "../../pages/lcmsSearch/LcMsSearch";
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

describe("LcMsSearch", () => {
  it("pins, badges, and auto-expands the detected adduct group and sends canonical formulaType", async () => {
    const user = userEvent.setup();

    axios.post.mockResolvedValueOnce({
      data: [
        {
          feature: { mzValue: 400.3432, retentionTime: 18.84 },
          detectedAdduct: "[M+Na]+",
          annotationsByAdducts: [
            {
              adduct: "[M+Na]+",
              detected: true,
              annotations: [
                {
                  compound: {
                    compoundId: 1001,
                    compoundName: "Sodium Adduct Match",
                    formula: "C23H45NO4",
                    mass: 377.3539,
                  },
                  massErrorPpm: -1.2,
                  scores: [{ ionizationScore: 1, adductRelationScore: 1, rtScore: 0.9 }],
                },
              ],
            },
            {
              adduct: "[M+H]+",
              detected: false,
              annotations: [
                {
                  compound: {
                    compoundId: 1002,
                    compoundName: "Proton Adduct Match",
                    formula: "C23H45NO4",
                    mass: 399.3359,
                  },
                  massErrorPpm: 0.4,
                  scores: [{ ionizationScore: 0.5, adductRelationScore: 0.5, rtScore: 0.5 }],
                },
              ],
            },
          ],
        },
      ],
    });

    render(
      <BrowserRouter>
        <LcMsSearch />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("radio", { name: /HILIC/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        "/api/lcms-search",
        expect.objectContaining({
          formulaType: "CHNOPS",
          chromatographyMode: "HILIC",
          modifiersType: "NONE",
          metaboliteType: "ONLYLIPIDS",
        }),
        expect.any(Object)
      )
    );

    // Detected adduct is pinned first, badged, and auto-expanded
    const toggleButtons = screen
      .getAllByRole("button")
      .filter((btn) => btn.className.includes("dropdown-toggle"));

    expect(toggleButtons).toHaveLength(2);
    expect(toggleButtons[0]).toHaveTextContent("[M+Na]+");
    expect(toggleButtons[0]).toHaveTextContent("Detected");
    expect(toggleButtons[1]).toHaveTextContent("[M+H]+");
    expect(toggleButtons[1]).not.toHaveTextContent("Detected");

    // Detected adduct table is auto-expanded; non-detected table stays collapsed
    expect(screen.getByText("Sodium Adduct Match")).toBeInTheDocument();
    expect(screen.queryByText("Proton Adduct Match")).not.toBeInTheDocument();

    // Feature tab surfaces the detected adduct
    expect(screen.getByText("Detected: [M+Na]+")).toBeInTheDocument();
  });

  it("aligns all 20 LC-MS demo features 1:1 with their composite spectra and displays inline 400 ProblemDetail errors", async () => {
    const user = userEvent.setup();

    axios.post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          title: "Validation failed",
          detail: "Request validation failed",
          errors: {
            tolerance: "must be less than or equal to 100",
          },
        },
      },
    });

    render(
      <BrowserRouter>
        <LcMsSearch />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [, payload] = axios.post.mock.calls[0];

    expect(payload.mz).toHaveLength(20);
    expect(payload.retentionTimes).toHaveLength(20);
    expect(payload.compositeSpectrum).toHaveLength(20);
    expect(payload.mz).not.toContain(534.31616);

    // Every feature's experimental m/z appears (within 0.001 Da) in its own composite spectrum
    payload.mz.forEach((mzVal, index) => {
      const spectrumMzs = Object.keys(payload.compositeSpectrum[index]).map(Number);
      const hasSelfPeak = spectrumMzs.some((peakMz) => Math.abs(peakMz - mzVal) < 0.001);
      expect(hasSelfPeak).toBe(true);
    });

    const alertBanner = await screen.findByText(
      /We couldn't run LC-MS search/i
    );
    expect(alertBanner).toBeInTheDocument();
    expect(
      screen.getAllByText(/must be less than or equal to 100/i).length
    ).toBeGreaterThanOrEqual(1);
  });
});
