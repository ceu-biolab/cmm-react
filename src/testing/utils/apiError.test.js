import { describe, expect, it } from "vitest";
import {
  buildValidationError,
  formatApiError,
  parseApiError,
} from "../../utils/apiError";

describe("apiError RFC 7807 ProblemDetail parsing", () => {
  it("extracts field-level errors from ProblemDetail errors object", () => {
    const error = {
      response: {
        status: 400,
        data: {
          title: "Validation failed",
          status: 400,
          detail: "Request validation failed",
          errors: {
            mzValues: "must not be empty",
            adductsString: "must not be empty",
            "gcmsSpectrumExperimental.peaks": "must contain at least 1 peak",
          },
        },
      },
    };

    const parsed = parseApiError(error, {
      action: "run GC-MS search",
      fieldKeyMap: {
        adductsString: "adducts",
        "gcmsSpectrumExperimental.peaks": "spectrum",
      },
    });

    expect(parsed.status).toBe(400);
    expect(parsed.summary).toContain("We couldn't run GC-MS search");
    expect(parsed.fieldErrors).toEqual({
      mzValues: "must not be empty",
      adducts: "must not be empty",
      spectrum: "must contain at least 1 peak",
    });
    expect(parsed.details).toEqual([
      {
        field: "mzValues",
        label: "Experimental m/z Values",
        message: "must not be empty",
      },
      {
        field: "adducts",
        label: "Adducts",
        message: "must not be empty",
      },
      {
        field: "spectrum",
        label: "Spectrum",
        message: "must contain at least 1 peak",
      },
    ]);

    const formatted = formatApiError(error, {
      action: "run GC-MS search",
      fieldKeyMap: { adductsString: "adducts" },
    });
    expect(formatted).toContain("Experimental m/z Values: must not be empty");
    expect(formatted).toContain("Adducts: must not be empty");
  });

  it("extracts ResponseStatusException detail messages and infers matching field", () => {
    const error = {
      response: {
        status: 400,
        data: {
          title: "Bad Request",
          status: 400,
          detail: "mzTolerance must be greater than zero",
        },
      },
    };

    const parsed = parseApiError(error, { action: "run CE-MS search" });
    expect(parsed.summary).toBe(
      "We couldn't run CE-MS search. mzTolerance must be greater than zero"
    );
    expect(parsed.fieldErrors).toEqual({
      mzTolerance: "mzTolerance must be greater than zero",
    });
  });

  it("filters internal stack traces and preserves support metadata on 5xx", () => {
    const error = {
      response: {
        status: 500,
        data: {
          detail: "java.lang.NullPointerException: boom\n\tat ceu.biolab.App(App.java:10)",
        },
        headers: {
          "x-request-id": "req-123",
        },
      },
      config: {
        method: "post",
        url: "/api/lcms-search",
      },
    };

    const parsed = parseApiError(error);
    expect(parsed.summary).toBe(
      "Something went wrong on our side. Please try again later."
    );
    expect(parsed.supportLines).toEqual(
      expect.arrayContaining([
        "Status: 500",
        "Method: POST",
        "Endpoint: /api/lcms-search",
        "Request ID: req-123",
      ])
    );
  });

  it("builds client-side validation errors with readable labels", () => {
    const built = buildValidationError({
      mzTolerance: "Maximum allowed tolerance is 100 ppm.",
      bufferCode: "Select a buffer.",
    });

    expect(built.fieldErrors).toEqual({
      mzTolerance: "Maximum allowed tolerance is 100 ppm.",
      bufferCode: "Select a buffer.",
    });
    expect(built.details).toEqual([
      {
        field: "mzTolerance",
        label: "m/z Tolerance",
        message: "Maximum allowed tolerance is 100 ppm.",
      },
      {
        field: "bufferCode",
        label: "Buffer",
        message: "Select a buffer.",
      },
    ]);
  });
});
