import { ExitCode } from "./constants.js";

export class CliError extends Error {
  public readonly exitCode: number;
  public readonly hint?: string | undefined;

  constructor(message: string, exitCode: number = ExitCode.General, hint?: string) {
    super(message);
    this.name = "CliError";
    this.exitCode = exitCode;
    this.hint = hint;
  }
}

export function formatError(error: unknown): string {
  if (error instanceof CliError) {
    const lines = [`\u2717 Error: ${error.message}`];
    if (error.hint) {
      lines.push("", `  ${error.hint}`);
    }
    return lines.join("\n");
  }

  if (error instanceof Error) {
    return `\u2717 Error: ${error.message}`;
  }

  return "\u2717 Error: An unexpected error occurred";
}

export function httpError(status: number, message?: string): CliError {
  const msg = message || `HTTP ${status}`;
  if (status === 401 || status === 403) {
    return new CliError(msg, ExitCode.AuthError, "Check your API key with: lifi auth test");
  }
  if (status === 429) {
    return new CliError(msg, ExitCode.ApiError, "Rate limited. Set an API key with: lifi auth set <key>");
  }
  return new CliError(msg, ExitCode.ApiError);
}

export function handleError(error: unknown): never {
  const verbose = process.env["LIFI_VERBOSE"] === "1";

  if (error instanceof CliError) {
    console.error(formatError(error));
    if (verbose && error.stack) {
      console.error(`\n${error.stack}`);
    }
    process.exit(error.exitCode);
  }

  console.error(formatError(error));
  if (verbose && error instanceof Error && error.stack) {
    console.error(`\n${error.stack}`);
  }
  process.exit(ExitCode.General);
}
