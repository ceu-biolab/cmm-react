import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import "@testing-library/jest-dom/vitest";

afterEach(cleanup);

describe("Header and Footer API documentation links", () => {
  it("replaces Manual with API Docs (Swagger UI) link in the header", () => {
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    );

    expect(screen.queryByRole("link", { name: /^manual$/i })).not.toBeInTheDocument();

    const apiDocsLink = screen.getByRole("link", { name: /^API Docs$/i });
    expect(apiDocsLink).toHaveAttribute("href", "/api/swagger-ui.html");
    expect(apiDocsLink).toHaveAttribute("target", "_blank");
  });

  it("includes Swagger UI and OpenAPI JSON/YAML links in the footer", () => {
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
  });
});
