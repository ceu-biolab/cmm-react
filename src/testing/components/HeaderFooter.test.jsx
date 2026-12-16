import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import MainWeb from "../../pages/MainWeb";
import { AppRoutes } from "../../app/App";
import "@testing-library/jest-dom/vitest";

vi.mock("axios");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Header, Footer, Home Page, and Routing", () => {
  it("replaces Manual with API Docs (Swagger UI) link in the header", () => {
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    );

    expect(
      screen.queryByRole("link", { name: /^manual$/i })
    ).not.toBeInTheDocument();

    const apiDocsLink = screen.getByRole("link", { name: /^API Docs$/i });
    expect(apiDocsLink).toHaveAttribute("href", "/api/swagger-ui.html");
    expect(apiDocsLink).toHaveAttribute("target", "_blank");
  });

  it("renders GC-MS Search as a valid direct link with active state and supports click/Escape dropdowns", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/gc-ms-search"]}>
        <Header />
      </MemoryRouter>
    );

    const gcmsLink = screen.getByRole("link", { name: /^GC-MS Search$/i });
    expect(gcmsLink).toHaveAttribute("aria-current", "page");
    expect(gcmsLink.querySelector("button")).toBeNull();

    const msButton = screen.getByRole("button", { name: /^MS Search$/i });
    expect(msButton).toHaveAttribute("aria-expanded", "false");

    await user.click(msButton);
    expect(msButton).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(msButton).toHaveAttribute("aria-expanded", "false");
  });

  it("includes Swagger UI and OpenAPI links, opens external links safely, and omits MINE in the footer", () => {
    render(<Footer />);

    expect(
      screen.getByRole("link", { name: /API Docs \(Swagger UI\)/i })
    ).toHaveAttribute("href", "/api/swagger-ui.html");
    expect(
      screen.getByRole("link", { name: /OpenAPI Spec \(JSON\)/i })
    ).toHaveAttribute("href", "/api/openapi/cmm-api");
    expect(
      screen.getByRole("link", { name: /OpenAPI Spec \(YAML\)/i })
    ).toHaveAttribute("href", "/api/openapi.yaml/cmm-api");

    expect(screen.queryByRole("link", { name: /^MINE$/i })).not.toBeInTheDocument();

    const hmdbLink = screen.getByRole("link", { name: /^HMDB$/i });
    expect(hmdbLink).toHaveAttribute("target", "_blank");
    expect(hmdbLink).toHaveAttribute("rel", "noopener noreferrer");

    const cembioLink = screen.getByRole("link", {
      name: /Center for Metabolomics and Bioanalysis/i,
    });
    expect(cembioLink).toHaveAttribute("target", "_blank");
  });

  it("renders accurate Browse Search copy, CE-MS stats when available, and no logo placeholder on MainWeb", async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        compounds: 306123,
        msmsSpectra: 455000,
        gcmsSpectra: 1200,
        ccsRecords: 173000,
        cemsRecords: 640,
      },
    });

    render(
      <MemoryRouter>
        <MainWeb />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Explore compounds directly by name or molecular formula\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Logo coming soon/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("CE-MS Records")).toBeInTheDocument();
    });
  });

  it("renders a 404 Not Found page for unknown routes", () => {
    render(
      <MemoryRouter initialEntries={["/unknown-route-xyz"]}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { name: /Page not found/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Home/i })).toHaveAttribute(
      "href",
      "/"
    );
  });
});
