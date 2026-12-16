import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserRouter } from "react-router-dom";
import axios from "axios";
import MsMsSearch from "../../pages/lcmsSearch/MsMsSearch";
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

describe("MsMsSearch", () => {
  it("toggles adduct selection via checkboxes", async () => {
    const user = userEvent.setup();
    render(
      <BrowserRouter>
        <MsMsSearch />
      </BrowserRouter>
    );

    const adductNa = screen.getByRole("checkbox", { name: "[M+Na]+" });

    expect(adductNa).toBeChecked();

    await user.click(adductNa);
    expect(adductNa).not.toBeChecked();

    await user.click(adductNa);
    expect(adductNa).toBeChecked();
  });

  it("submits scoring filters, databases, and canonical formulaType", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({
      data: {
        experimentalSpectrum: { peaks: [{ mz: 41.305, intensity: 100 }] },
        msmsList: [
          {
            msmsId: 101,
            adduct: "[M+H]+",
            spectrumSource: "experimental",
            msmsCosineScore: 0.91,
            matchedPeaks: 5,
            queryPeakCount: 9,
            libraryPeakCount: 8,
            collisionEnergy: 40,
            compound: {
              compoundId: 27412,
              compoundName: "L-Isoleucine",
              formula: "C6H13NO2",
              mass: 131.0946,
            },
            spectrum: { peaks: [{ mz: 41.305, intensity: 1 }] },
          },
        ],
      },
    });

    render(
      <BrowserRouter>
        <MsMsSearch />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("radio", { name: /modified cosine/i }));
    await user.click(
      screen.getByRole("checkbox", { name: /remove precursor peak/i })
    );
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        "/api/msms-search",
        expect.objectContaining({
          formulaType: "CHNOPS",
          scoreType: "MODIFIED_COSINE",
          scoreThreshold: 0.5,
          minMatchedPeaks: 3,
          removePrecursorPeak: true,
          metaboliteType: "ALL",
          databases: ["HMDB", "LIPIDMAPS", "KEGG", "INHOUSE", "FAHFA"],
        }),
        expect.any(Object)
      )
    );

    const groupButton = await screen.findByRole("button", {
      name: /\[M\+H\]\+ \(1 compound\)/i,
    });
    expect(groupButton).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("columnheader", { name: "Matched Peaks" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Modified Cosine Score" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Precursor m/z Error (ppm)" })
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "5" })).toBeInTheDocument();
    expect(screen.getByText(/Collision Energy \(CID\)/i)).toBeInTheDocument();
  });
});
