import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserRouter } from "react-router-dom";
import axios from "axios";
import CeMsEffMobSearch from "../../pages/cemsSearch/CeMsEffMobSearch";
import CeMsRmtSearch from "../../pages/cemsSearch/CeMsRmtSearch";
import CeMsMt1Search from "../../pages/cemsSearch/CeMsMt1Search";
import CeMsMt2Search from "../../pages/cemsSearch/CeMsMt2Search";
import CeMsRmtMarkerSearch from "../../pages/cemsSearch/CeMsRmtMarkerSearch";
import "@testing-library/jest-dom/vitest";

vi.mock("axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const LEGACY_SNAKE_CASE_KEYS = [
  "mz_values",
  "masses",
  "buffer",
  "buffer_code",
  "mz_tolerance",
  "mz_tolerance_mode",
  "tolerance",
  "tolerance_mode",
  "eff_mob_tolerance",
  "eff_mob_tolerance_mode",
  "effective_mobilities",
  "rmt",
  "rmt_tolerance",
  "rmt_tolerance_mode",
  "rmt_reference",
  "mt",
  "mt_tolerance",
  "mt_tolerance_mode",
  "marker_time",
  "marker1_time",
  "marker2_time",
  "capillary_length",
  "capillary_voltage",
  "chemical_alphabet",
  "ion_mode",
  "ionization_mode",
];

const expectNoLegacySnakeCaseKeys = (payload) => {
  for (const legacyKey of LEGACY_SNAKE_CASE_KEYS) {
    expect(payload).not.toHaveProperty(legacyKey);
  }
};

beforeEach(() => {
  axios.get.mockRejectedValue(new Error("Network disabled for tests"));
  axios.post.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("CE-MS camelCase request payloads", () => {
  it("submits camelCase payload for Effective Mobility search (/api/cems-search)", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({ data: { cemsFeatures: [] } });

    render(
      <BrowserRouter>
        <CeMsEffMobSearch />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];

    expect(url).toBe("/api/cems-search");
    expect(payload).toEqual(
      expect.objectContaining({
        mzValues: [291.1299, 298.098, 308.094, 316.2488, 55.055],
        effectiveMobilities: [1174, 1060, 646, 931, 3192],
        mzTolerance: 10,
        mzToleranceMode: "MDA",
        effectiveMobilityTolerance: 10,
        effectiveMobilityToleranceMode: "PERCENTAGE",
        bufferCode: "FORMIC_ACID_1M",
        temperature: 20,
        polarity: "Direct",
        formulaType: "CHNOPS",
        ionizationMode: "POSITIVE",
        adducts: expect.arrayContaining(["[M+H]+"]),
      })
    );
    expectNoLegacySnakeCaseKeys(payload);
  });

  it("submits camelCase payload for RMT search (/api/cems-rmt-search)", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({ data: { cemsFeatures: [] } });

    render(
      <BrowserRouter>
        <CeMsRmtSearch />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];

    expect(url).toBe("/api/cems-rmt-search");
    expect(payload).toEqual(
      expect.objectContaining({
        mzValues: [291.1299, 298.098, 308.094, 316.2488, 55.055],
        relativeMigrationTimes: [0.85, 0.86, 1.07, 0.93, 0.42],
        mzTolerance: 10,
        mzToleranceMode: "PPM",
        rmtTolerance: 10,
        rmtToleranceMode: "PERCENTAGE",
        bufferCode: "FORMIC_ACID_1M",
        temperature: 20,
        polarity: "Direct",
        rmtReference: "L-Methionine sulfone",
        formulaType: "CHNOPS",
        ionizationMode: "POSITIVE",
        adducts: expect.arrayContaining(["[M+H]+"]),
      })
    );
    expectNoLegacySnakeCaseKeys(payload);
  });

  it("submits camelCase payload for MT 1 Marker search (/api/cems-1-marker)", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({ data: { cemsFeatures: [] } });

    render(
      <BrowserRouter>
        <CeMsMt1Search />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];

    expect(url).toBe("/api/cems-1-marker");
    expect(payload).toEqual(
      expect.objectContaining({
        mzValues: [291.1299, 298.098, 308.094, 316.2488, 55.055],
        migrationTimes: [11.56, 13.65, 15.62, 12.59, 6.99],
        mzTolerance: 10,
        mzToleranceMode: "PPM",
        migrationTimeTolerance: 10,
        mtToleranceMode: "PERCENTAGE",
        bufferCode: "FORMIC_ACID_1M",
        temperature: 20,
        polarity: "Direct",
        marker: "L-Methionine sulfone",
        markerTime: 14.24,
        capillaryLength: 1000,
        capillaryVoltage: 30,
        formulaType: "CHNOPS",
        ionizationMode: "POSITIVE",
        adducts: expect.arrayContaining(["[M+H]+"]),
      })
    );
    expectNoLegacySnakeCaseKeys(payload);
  });

  it("submits camelCase payload for MT 2 Markers search (/api/cems-2-marker)", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({ data: { cemsFeatures: [] } });

    render(
      <BrowserRouter>
        <CeMsMt2Search />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];

    expect(url).toBe("/api/cems-2-marker");
    expect(payload).toEqual(
      expect.objectContaining({
        mzValues: [291.1299, 298.098, 308.094, 316.2488, 55.055],
        migrationTimes: [11.56, 13.65, 15.62, 12.59, 6.99],
        mzTolerance: 10,
        mzToleranceMode: "PPM",
        migrationTimeTolerance: 10,
        mtToleranceMode: "PERCENTAGE",
        bufferCode: "FORMIC_ACID_1M",
        temperature: 20,
        polarity: "Direct",
        marker1: "L-Methionine sulfone",
        marker1Time: 14.24,
        marker2: "Hippuric acid",
        marker2Time: 25.29,
        formulaType: "CHNOPS",
        ionizationMode: "POSITIVE",
        adducts: expect.arrayContaining(["[M+H]+"]),
      })
    );
    expectNoLegacySnakeCaseKeys(payload);
  });

  it("submits camelCase payload for RMT 1 Marker search (/api/cems-rmt-1-marker)", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({ data: { cemsFeatures: [] } });

    render(
      <BrowserRouter>
        <CeMsRmtMarkerSearch markerCount={1} />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];

    expect(url).toBe("/api/cems-rmt-1-marker");
    expect(payload).toEqual(
      expect.objectContaining({
        mzValues: [291.1299, 298.098, 308.094, 316.2488, 55.055],
        relativeMigrationTimes: [0.85, 0.86, 1.07, 0.93, 0.42],
        mzTolerance: 10,
        mzToleranceMode: "PPM",
        rmtTolerance: 10,
        rmtToleranceMode: "PERCENTAGE",
        bufferCode: "FORMIC_ACID_1M",
        temperature: 20,
        polarity: "Direct",
        rmtReference: "L-Methionine sulfone",
        marker: "L-Methionine sulfone",
        markerTime: 14.24,
        capillaryLength: 1000,
        capillaryVoltage: 30,
        formulaType: "CHNOPS",
        ionizationMode: "POSITIVE",
        adducts: expect.arrayContaining(["[M+H]+"]),
      })
    );
    expectNoLegacySnakeCaseKeys(payload);
  });

  it("submits camelCase payload for RMT 2 Markers search (/api/cems-rmt-2-marker)", async () => {
    const user = userEvent.setup();
    axios.post.mockResolvedValueOnce({ data: { cemsFeatures: [] } });

    render(
      <BrowserRouter>
        <CeMsRmtMarkerSearch markerCount={2} />
      </BrowserRouter>
    );

    await user.click(screen.getByRole("button", { name: /load demo data/i }));
    await user.click(screen.getByRole("button", { name: /submit/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];

    expect(url).toBe("/api/cems-rmt-2-marker");
    expect(payload).toEqual(
      expect.objectContaining({
        mzValues: [291.1299, 298.098, 308.094, 316.2488, 55.055],
        relativeMigrationTimes: [0.85, 0.86, 1.07, 0.93, 0.42],
        mzTolerance: 10,
        mzToleranceMode: "PPM",
        rmtTolerance: 10,
        rmtToleranceMode: "PERCENTAGE",
        bufferCode: "FORMIC_ACID_1M",
        temperature: 20,
        polarity: "Direct",
        rmtReference: "L-Methionine sulfone",
        marker1: "L-Methionine sulfone",
        marker1Time: 14.24,
        marker2: "Hippuric acid",
        marker2Time: 25.29,
        formulaType: "CHNOPS",
        ionizationMode: "POSITIVE",
        adducts: expect.arrayContaining(["[M+H]+"]),
      })
    );
    expectNoLegacySnakeCaseKeys(payload);
  });
});
