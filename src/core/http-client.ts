import { getApiKey } from "./config.js";
import { API_BASE_URL, AUTH_HEADER, ExitCode, INTEGRATOR_ID } from "./constants.js";
import { CliError, httpError } from "./errors.js";

async function request<T>(url: URL, body?: unknown): Promise<{ data: T }> {
  url.searchParams.set("integrator", INTEGRATOR_ID);
  const headers: Record<string, string> = {};
  const key = getApiKey();
  if (key) headers[AUTH_HEADER] = key;

  const signal = AbortSignal.timeout(30_000);
  // Never forward the custom API key header to a redirect target.
  const init: RequestInit = { headers, signal, redirect: "error" };
  if (body !== undefined) {
    init.method = "POST";
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  let response: Response;
  let text: string;
  try {
    response = await fetch(url, init);
    text = await response.text();
  } catch (error) {
    if (!(error instanceof TypeError) && !signal.aborted) throw error;
    throw new CliError(
      signal.aborted ? "Request timed out" : "Network request failed",
      ExitCode.NetworkError,
      "Check your internet connection and try again.",
    );
  }

  let data: unknown = text;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      // Some endpoints return plain text, and proxies may send HTML errors.
    }
  }
  if (!response.ok) {
    const message = data && typeof data === "object" && "message" in data ? data.message : undefined;
    throw httpError(response.status, typeof message === "string" ? message : undefined);
  }
  return { data: data as T };
}

export const api = {
  get<T>(path: string, options?: { params: Record<string, string> }) {
    const url = new URL(API_BASE_URL + path);
    if (options) {
      for (const [key, value] of Object.entries(options.params)) url.searchParams.set(key, value);
    }
    return request<T>(url);
  },
  post<T>(path: string, body: object) {
    return request<T>(new URL(API_BASE_URL + path), body);
  },
};
