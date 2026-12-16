import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import TextInput from "../../components/search/TextInput";
import ToleranceRadio from "../../components/search/ToleranceRadio";
import TextBoxInput from "../../components/search/TextBoxInput";
import FormErrorBanner from "../../components/search/FormErrorBanner";

afterEach(cleanup);

describe("TextInput", () => {
  it("allows intermediate numeric input like leading decimals and scientific notation", async () => {
    const user = userEvent.setup();
    const Wrapper = () => {
      const [val, setVal] = useState("");
      return (
        <TextInput
          label="Experimental m/z"
          name="mz"
          type="number"
          value={val}
          onChange={(e) => setVal(e.target.value)}
        />
      );
    };

    render(<Wrapper />);
    const input = screen.getByLabelText(/Experimental m\/z/i);

    await user.type(input, ".5");
    expect(input).toHaveValue(".5");

    await user.clear(input);
    await user.type(input, "1e-5");
    expect(input).toHaveValue("1e-5");

    await user.clear(input);
    await user.type(input, "-12.5");
    expect(input).toHaveValue("-12.5");
  });
});

describe("ToleranceRadio", () => {
  it("shows an inline validation error instead of silently clamping high values", async () => {
    const user = userEvent.setup();
    const Wrapper = () => {
      const [state, setState] = useState({ tolerance: "10", mode: "PPM" });
      return (
        <ToleranceRadio
          label="m/z Tolerance"
          toleranceValue={state.tolerance}
          mzToleranceMode={state.mode}
          inputName="tolerance"
          modeName="mode"
          onChange={(e) =>
            setState((prev) => ({ ...prev, [e.target.name]: e.target.value }))
          }
        />
      );
    };

    render(<Wrapper />);
    const input = screen.getByLabelText(/m\/z Tolerance/i);

    await user.clear(input);
    await user.type(input, "150");

    expect(input).toHaveValue("150");
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Maximum allowed tolerance is 100 ppm/i
    );

    await user.clear(input);
    await user.type(input, "0");
    expect(screen.getByRole("alert")).toHaveTextContent(/greater than 0/i);
  });
});

describe("TextBoxInput", () => {
  it("restricts file upload accept types to plain-text formats and clears local errors on external reset", async () => {
    const user = userEvent.setup();
    const Wrapper = () => {
      const [val, setVal] = useState("");
      return (
        <>
          <TextBoxInput
            label="Experimental m/z Values"
            name="mz"
            value={val}
            onChange={(e) => setVal(e.target.value)}
          />
          <button type="button" onClick={() => setVal("400.3432")}>
            Load Demo
          </button>
        </>
      );
    };

    const { container } = render(<Wrapper />);
    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).toHaveAttribute("accept", ".txt,.csv,.tsv,.json");

    const textarea = screen.getByLabelText(/Experimental m\/z Values/i);
    await user.type(textarea, "not-a-number");
    await user.tab();
    expect(screen.getByRole("alert")).toHaveTextContent(/Invalid entries/i);

    await user.click(screen.getByRole("button", { name: "Load Demo" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("FormErrorBanner", () => {
  it("renders summary, field details, support details, and supports dismissal", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    render(
      <FormErrorBanner
        error={{
          summary: "Validation failed",
          details: [
            { field: "mz", label: "Experimental m/z", message: "is required" },
          ],
          supportLines: ["Status: 500", "Endpoint: /api/simple-search"],
        }}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Validation failed");
    expect(screen.getByText(/Experimental m\/z:/i)).toBeInTheDocument();
    expect(screen.getByText(/Status: 500/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Dismiss error message/i })
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
