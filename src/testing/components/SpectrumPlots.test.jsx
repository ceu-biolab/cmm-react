import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import MirroredSpectrum from "../../components/search/MirroredSpectrum";
import SpectrumGraph from "../../components/search/SpectrumGraph";

afterEach(cleanup);

describe("MirroredSpectrum", () => {
  it("scales linearly across full m/z range without clipping extreme peaks when base peak is at low m/z", () => {
    const { container } = render(
      <MirroredSpectrum
        title="GC-MS Mirror"
        experimentalPeaks={[
          { mz: 73.0473, intensity: 100 },
          { mz: 480.3211, intensity: 25 },
        ]}
        compoundPeaks={[
          { mz: 73.05, intensity: 95 },
          { mz: 250.11, intensity: 60 },
        ]}
        mzTolerance={100}
        mzToleranceMode="MDA"
      />
    );

    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 1100 480");
    expect(screen.getByText(/Experimental \(top\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Library \(bottom\)/i)).toBeInTheDocument();

    // Every plotted peak stick must stay strictly within [70, 1068]
    const peakLines = Array.from(svg.querySelectorAll("line")).filter(
      (line) =>
        line.getAttribute("stroke") === "#0066CC" ||
        line.getAttribute("stroke") === "#89B4DF" ||
        line.getAttribute("stroke") === "#D93025" ||
        line.getAttribute("stroke") === "#E89993"
    );

    expect(peakLines.length).toBe(4);
    peakLines.forEach((line) => {
      const x = Number(line.getAttribute("x1"));
      expect(x).toBeGreaterThanOrEqual(70);
      expect(x).toBeLessThanOrEqual(1068);
    });
  });
});

describe("SpectrumGraph", () => {
  it("spaces peaks linearly by numeric m/z and renders the precursor m/z marker", () => {
    const { container } = render(
      <SpectrumGraph
        peaks={[
          { mz: 50, intensity: 100 },
          { mz: 55, intensity: 50 },
          { mz: 250, intensity: 80 },
        ]}
        precursorMz={260.1234}
      />
    );

    expect(screen.getByText(/Precursor m\/z: 260\.1234/i)).toBeInTheDocument();
    const peakLines = Array.from(container.querySelectorAll("line")).filter(
      (line) => line.getAttribute("stroke") === "#0066CC"
    );
    expect(peakLines).toHaveLength(3);

    const xs = peakLines.map((line) => Number(line.getAttribute("x1")));
    const gapSmall = xs[1] - xs[0]; // 5 Da
    const gapLarge = xs[2] - xs[1]; // 195 Da
    expect(gapLarge / gapSmall).toBeCloseTo(195 / 5, 1);
  });
});
