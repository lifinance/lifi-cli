import { describe, expect, it } from "vitest";
import { ExitCode } from "./constants.js";
import { CliError, formatError, httpError } from "./errors.js";

describe("CliError", () => {
  it("stores exitCode, message, and hint", () => {
    const err = new CliError("Something broke", ExitCode.General, "Try again");
    expect(err.message).toBe("Something broke");
    expect(err.exitCode).toBe(ExitCode.General);
    expect(err.hint).toBe("Try again");
    expect(err).toBeInstanceOf(Error);
  });

  it("hint is optional", () => {
    const err = new CliError("Oops", ExitCode.General);
    expect(err.hint).toBeUndefined();
  });
});

describe("formatError", () => {
  it("formats error with hint in spec format", () => {
    const err = new CliError("Token not found", ExitCode.General, "Run: lifi tokens --chain 1");
    const output = formatError(err);
    expect(output).toContain("Error: Token not found");
    expect(output).toContain("Run: lifi tokens --chain 1");
  });

  it("formats error without hint", () => {
    const err = new CliError("Unknown failure", ExitCode.General);
    const output = formatError(err);
    expect(output).toContain("Error: Unknown failure");
    expect(output).not.toContain("undefined");
  });

  it("formats non-CliError as generic error", () => {
    const err = new Error("random crash");
    const output = formatError(err);
    expect(output).toContain("Error: random crash");
  });

  it("formats non-Error values", () => {
    const output = formatError("string error");
    expect(output).toContain("Error: An unexpected error occurred");
  });
});

describe("httpError", () => {
  it.each([401, 403])("maps %i to an authentication error", (status) => {
    const err = httpError(status, "Invalid API key");
    expect(err.exitCode).toBe(ExitCode.AuthError);
    expect(err.message).toBe("Invalid API key");
    expect(err.hint).toContain("lifi auth test");
  });

  it("explains rate limiting", () => {
    const err = httpError(429, "Rate limited");
    expect(err.exitCode).toBe(ExitCode.ApiError);
    expect(err.hint).toContain("Rate limited");
  });

  it("uses the status when the server omits its message", () => {
    expect(httpError(500).message).toBe("HTTP 500");
  });
});
