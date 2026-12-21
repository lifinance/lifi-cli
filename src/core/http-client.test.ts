import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_HEADER, ENV_API_KEY, ExitCode } from "./constants.js";
import { api } from "./http-client.js";

describe("http-client", () => {
  const transport = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv(ENV_API_KEY, "");
    vi.stubGlobal("fetch", transport);
  });

  afterEach(() => {
    transport.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("keeps the versioned path and existing query while encoding command parameters", async () => {
    transport.mockResolvedValue(Response.json({ chains: [1] }));
    const result = await api.get("/chains?chainTypes=EVM,SVM", { params: { filter: "a&b+1" } });
    expect(result.data).toEqual({ chains: [1] });
    const [url, init] = transport.mock.calls[0];
    const target = new URL(String(url));
    expect(target.origin + target.pathname).toBe("https://li.quest/v1/chains");
    expect(Object.fromEntries(target.searchParams)).toEqual({
      chainTypes: "EVM,SVM",
      filter: "a&b+1",
      integrator: "lifi-cli",
    });
    expect(new Headers(init?.headers).has(AUTH_HEADER)).toBe(false);
  });

  it("posts JSON with the configured API key and integrator", async () => {
    vi.stubEnv(ENV_API_KEY, "test-key");
    transport.mockResolvedValue(Response.json({ routes: [] }));
    await api.post("/advanced/routes", { fromAmount: "123" });
    const [url, init] = transport.mock.calls[0];
    expect(String(url)).toBe("https://li.quest/v1/advanced/routes?integrator=lifi-cli");
    expect(init).toMatchObject({ method: "POST", body: '{"fromAmount":"123"}', redirect: "error" });
    const headers = new Headers(init?.headers);
    expect(headers.get(AUTH_HEADER)).toBe("test-key");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("reports authentication failures using the API message", async () => {
    transport.mockResolvedValue(Response.json({ message: "Key expired" }, { status: 401 }));
    await expect(api.get("/keys/test")).rejects.toMatchObject({ exitCode: ExitCode.AuthError, message: "Key expired" });
  });

  it("does not print an HTML gateway error", async () => {
    transport.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(api.get("/chains")).rejects.toMatchObject({ exitCode: ExitCode.ApiError, message: "HTTP 502" });
  });

  it("maps fetch failures to the network exit code", async () => {
    transport.mockRejectedValue(new TypeError("fetch failed"));
    await expect(api.get("/chains")).rejects.toMatchObject({ exitCode: ExitCode.NetworkError });
  });

  it("applies the 30 second deadline through body consumption", async () => {
    const controller = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    transport.mockImplementation(async (_, init) => {
      const response = new Response();
      vi.spyOn(response, "text").mockImplementation(async () => {
        controller.abort();
        init?.signal?.throwIfAborted();
        return "";
      });
      return response;
    });
    await expect(api.get("/chains")).rejects.toMatchObject({ exitCode: ExitCode.NetworkError });
    expect(AbortSignal.timeout).toHaveBeenCalledWith(30_000);
  });
});
