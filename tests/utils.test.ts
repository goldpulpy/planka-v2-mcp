import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";

const originalEnv = process.env;

describe("common utils", () => {
  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.PLANKA_BASE_URL;
    delete process.env.PLANKA_API_KEY;
    delete process.env.PLANKA_AGENT_EMAIL;
    delete process.env.PLANKA_AGENT_PASSWORD;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  test("buildUrl appends only defined query parameters", async () => {
    const { buildUrl } = await import("../common/utils.js");

    expect(
      buildUrl("https://planka.example/api/projects", {
        page: 2,
        perPage: 50,
        ignored: undefined,
      }),
    ).toBe("https://planka.example/api/projects?page=2&perPage=50");
  });

  test("name validators trim values and reject empty project names", async () => {
    const { validateBoardName, validateCardName, validateListName, validateProjectName } =
      await import("../common/utils.js");

    expect(validateProjectName("  Project  ")).toBe("Project");
    expect(validateBoardName("  Board  ")).toBe("Board");
    expect(validateListName("  List  ")).toBe("List");
    expect(validateCardName("  Card  ")).toBe("Card");
    expect(() => validateProjectName("   ")).toThrow("Project name cannot be empty");
  });

  test("plankaRequest normalizes base URL and path when auth is skipped", async () => {
    process.env.PLANKA_BASE_URL = "https://planka.example/api";
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ item: { id: "ok" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    global.fetch = fetchMock;

    const { plankaRequest } = await import("../common/utils.js");

    await expect(plankaRequest("projects", { skipAuth: true })).resolves.toEqual({
      item: { id: "ok" },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://planka.example/api/projects",
      expect.objectContaining({
        method: "GET",
        body: null,
        credentials: "include",
        headers: expect.objectContaining({
          Accept: "application/json",
          "Content-Type": "application/json",
        }),
      }),
    );
  });

  test("plankaRequest authenticates once and reuses the bearer token", async () => {
    process.env.PLANKA_BASE_URL = "https://planka.example";
    process.env.PLANKA_AGENT_EMAIL = "agent@example.test";
    process.env.PLANKA_AGENT_PASSWORD = "secret";
    const fetchMock = jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ item: "token-1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    global.fetch = fetchMock;

    const { plankaRequest } = await import("../common/utils.js");

    await plankaRequest("/api/users");
    await plankaRequest("/api/projects");

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://planka.example/api/access-tokens",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://planka.example/api/users",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token-1" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "https://planka.example/api/projects",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token-1" }),
      }),
    );
  });

  test("a rejected write fails once and the next request logs in again", async () => {
    process.env.PLANKA_AGENT_EMAIL = "agent@example.test";
    process.env.PLANKA_AGENT_PASSWORD = "secret";
    const fetchMock = jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ item: "expired" }))
      .mockResolvedValueOnce(Response.json({ message: "Unauthorized" }, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ item: "fresh" }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    global.fetch = fetchMock;

    const { plankaRequest } = await import("../common/utils.js");
    await expect(plankaRequest("projects", { method: "POST" })).rejects.toThrow("Unauthorized");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await expect(plankaRequest("projects")).resolves.toEqual({ items: [] });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[2]?.[0]).toMatch(/\/api\/access-tokens$/);
    expect(fetchMock.mock.calls[3]?.[1]?.headers).toHaveProperty("Authorization", "Bearer fresh");
  });

  test("a late 401 cannot discard a token shared by concurrent new requests", async () => {
    process.env.PLANKA_AGENT_EMAIL = "agent@example.test";
    process.env.PLANKA_AGENT_PASSWORD = "secret";
    let finishLateRequest!: (response: Response) => void;
    const lateResponse = new Promise<Response>((resolve) => {
      finishLateRequest = resolve;
    });
    const fetchMock = jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ item: "expired" }))
      .mockReturnValueOnce(lateResponse)
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ item: "fresh" }))
      .mockImplementation(async () => Response.json({ items: [] }));
    global.fetch = fetchMock;

    const { plankaRequest } = await import("../common/utils.js");
    const lateRequest = expect(plankaRequest("users")).rejects.toThrow("Authentication failed");
    await expect(plankaRequest("projects")).rejects.toThrow("Authentication failed");
    await Promise.all([plankaRequest("users"), plankaRequest("projects")]);
    finishLateRequest(new Response(null, { status: 401 }));
    await lateRequest;
    await plankaRequest("projects");

    expect(fetchMock).toHaveBeenCalledTimes(7);
    for (const [, options] of fetchMock.mock.calls.slice(4)) {
      expect(options?.headers).toHaveProperty("Authorization", "Bearer fresh");
    }
  });

  test("API keys take precedence over passwords and skipAuth omits the key", async () => {
    process.env.PLANKA_API_KEY = "test-key";
    process.env.PLANKA_AGENT_EMAIL = "agent@example.test";
    process.env.PLANKA_AGENT_PASSWORD = "secret";
    const fetchMock = jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ items: [] }))
      .mockImplementation(async () => Response.json({ message: "Unauthorized" }, { status: 401 }));
    global.fetch = fetchMock;

    const { plankaRequest } = await import("../common/utils.js");
    await plankaRequest("terms", { skipAuth: true });
    await expect(plankaRequest("projects")).rejects.toThrow("Unauthorized");
    await expect(plankaRequest("users")).rejects.toThrow("Unauthorized");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]?.[1]?.headers).not.toHaveProperty("X-Api-Key");
    for (const [, options] of fetchMock.mock.calls.slice(1)) {
      expect(options?.headers).toHaveProperty("X-Api-Key", "test-key");
      expect(options?.headers).not.toHaveProperty("Authorization");
    }
  });

  test("concurrent first requests accept terms once and use the final token", async () => {
    process.env.PLANKA_BASE_URL = "https://planka.example";
    process.env.PLANKA_AGENT_EMAIL = "agent@example.test";
    process.env.PLANKA_AGENT_PASSWORD = "secret";
    const fetchMock = jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ step: "accept-terms", pendingToken: "pending" }, { status: 403 }),
      )
      .mockResolvedValueOnce(Response.json({ item: { signature: "current-signature" } }))
      .mockResolvedValueOnce(Response.json({ item: "access-token" }))
      .mockResolvedValueOnce(Response.json({ items: [] }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    global.fetch = fetchMock;

    const { plankaRequest } = await import("../common/utils.js");
    await Promise.all([plankaRequest("projects"), plankaRequest("users")]);
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://planka.example/api/terms",
      expect.objectContaining({ method: "GET" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "https://planka.example/api/access-tokens/accept-terms",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ pendingToken: "pending", signature: "current-signature" }),
      }),
    );
    for (const [, options] of fetchMock.mock.calls.slice(3)) {
      expect(options?.headers).toHaveProperty("Authorization", "Bearer access-token");
    }
  });

  test("a TOTP challenge after terms acceptance stops login and permits a fresh attempt", async () => {
    process.env.PLANKA_AGENT_EMAIL = "agent@example.test";
    process.env.PLANKA_AGENT_PASSWORD = "secret";
    const fetchMock = jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ step: "accept-terms", pendingToken: "pending" }, { status: 403 }),
      )
      .mockResolvedValueOnce(Response.json({ item: { signature: "signature" } }))
      .mockResolvedValueOnce(
        Response.json(
          {
            step: "verify-totp",
            pendingToken: "another-token",
            message: "TOTP verification required",
          },
          { status: 403 },
        ),
      )
      .mockResolvedValueOnce(Response.json({ item: "access-token" }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    global.fetch = fetchMock;

    const { plankaRequest } = await import("../common/utils.js");
    await expect(plankaRequest("projects")).rejects.toThrow("TOTP verification required");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await expect(plankaRequest("projects")).resolves.toEqual({ items: [] });
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  test("plankaRequest wraps Planka errors without leaking the request URL", async () => {
    process.env.PLANKA_BASE_URL = "https://planka.example";
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ message: "Forbidden" }), {
        status: 403,
        headers: { "content-type": "application/json" },
      }),
    );
    global.fetch = fetchMock;
    const { plankaRequest } = await import("../common/utils.js");

    await expect(plankaRequest("/api/users", { skipAuth: true })).rejects.toThrow(
      "Failed to make Planka request:",
    );
    await expect(plankaRequest("/api/users", { skipAuth: true })).rejects.not.toThrow(
      "https://planka.example",
    );
  });
});
