import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import "@testing-library/jest-dom/vitest";
import CompoundInfoCard from "../../components/search/CompoundInfoCard";

vi.mock("../../components/search/CompoundViewer2D", () => ({
  default: () => <div data-testid="viewer-2d" />,
}));

vi.mock("../../components/search/CompoundViewer3D", () => ({
  default: () => <div data-testid="viewer-3d" />,
}));

afterEach(() => {
  cleanup();
});

describe("CompoundInfoCard", () => {
  it("renders backend casId, EntityLink lists, and optional ClassyFire, ontology, and reactions cleanly", () => {
    const compound = {
      compoundId: 42,
      compoundName: "L-Glutamine",
      formula: "C5H10N2O3",
      mass: 146.0691,
      casId: "56-85-9",
      hmdbID: "HMDB0000641",
      keggID: null,
      chebiID: undefined,
      organisms: [
        { id: "1", name: "Homo sapiens", uri: null },
        { id: "2", name: "Mus musculus", uri: null },
      ],
      references: [
        {
          id: "10",
          name: "Smith et al. (2024)",
          uri: "https://doi.org/10.1000/example",
        },
        {
          id: "11",
          name: "Unlinked citation",
          uri: null,
        },
      ],
      classyfireClassification: [
        { id: "CHEMONTID:0000013", name: "Amino acids and derivatives", uri: null },
      ],
      ontologyTerms: [
        { id: "100", name: "Endogenous metabolite", uri: null },
      ],
      reactions: [
        { id: "R00253", name: "R00253", uri: null },
      ],
    };

    render(
      <MemoryRouter>
        <CompoundInfoCard compound={compound} />
      </MemoryRouter>
    );

    const casLink = screen.getByRole("link", { name: "56-85-9" });
    expect(casLink).toHaveAttribute(
      "href",
      "https://commonchemistry.cas.org/detail?cas_rn=56-85-9"
    );
    expect(screen.getByRole("link", { name: "HMDB0000641" })).toHaveAttribute(
      "href",
      "https://hmdb.ca/metabolites/HMDB0000641"
    );
    expect(screen.queryByRole("link", { name: "N/A" })).not.toBeInTheDocument();

    expect(screen.getByText(/Homo sapiens/)).toBeInTheDocument();
    expect(screen.getByText(/Mus musculus/)).toBeInTheDocument();
    expect(screen.queryByText(/\[object Object\]/)).not.toBeInTheDocument();

    const refLink = screen.getByRole("link", { name: "Smith et al. (2024)" });
    expect(refLink).toHaveAttribute("href", "https://doi.org/10.1000/example");
    expect(screen.getByText("Unlinked citation")).toBeInTheDocument();

    expect(screen.getByText("ClassyFire:")).toBeInTheDocument();
    const classyfireChip = screen.getByText("Amino acids and derivatives");
    expect(classyfireChip).toHaveAttribute("title", "CHEMONTID:0000013");

    expect(screen.getByText("Ontology Terms:")).toBeInTheDocument();
    expect(screen.getByText("Endogenous metabolite")).toBeInTheDocument();

    expect(screen.getByText("KEGG Reactions:")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "R00253" })).toHaveAttribute(
      "href",
      "https://www.kegg.jp/entry/R00253"
    );
  });

  it("omits optional sections and shows empty state when external IDs are absent", () => {
    render(
      <MemoryRouter>
        <CompoundInfoCard
          compound={{
            compoundId: 99,
            compoundName: "Minimal Compound",
            formula: "C6H12O6",
            mass: 180.0634,
            classyfireClassification: [],
            ontologyTerms: [],
            reactions: [],
            organisms: [],
            references: [],
          }}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByText("No database references available.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "N/A" })).not.toBeInTheDocument();
    expect(screen.queryByText("ClassyFire:")).not.toBeInTheDocument();
    expect(screen.queryByText("Ontology Terms:")).not.toBeInTheDocument();
    expect(screen.queryByText("KEGG Reactions:")).not.toBeInTheDocument();
  });

  it("handles missing mass as N/A, formats NP Atlas IDs, decodes charge state, and hides lipid fields for non-lipids", () => {
    render(
      <MemoryRouter>
        <CompoundInfoCard
          compound={{
            compoundId: 101,
            compoundName: "Test Natural Product",
            formula: "C12H16O4",
            mass: null,
            chargeType: 1,
            chargeNumber: 1,
            compoundType: "NON_LIPID",
            numCarbons: 0,
            doubleBonds: 0,
            numChains: 0,
            npatlasID: 1234,
            references: [
              { id: "1", name: "DOI Reference", uri: "10.1021/example.123" },
            ],
          }}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText("0.0000")).not.toBeInTheDocument();
    expect(screen.getByText(/Positive \(\+1\)/)).toBeInTheDocument();
    expect(screen.queryByText(/Lipid Chain Carbons/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "NPA001234" })).toHaveAttribute(
      "href",
      "https://www.npatlas.org/explore/compounds/NPA001234"
    );
    expect(screen.getByRole("link", { name: "DOI Reference" })).toHaveAttribute(
      "href",
      "https://doi.org/10.1021/example.123"
    );
  });
});
