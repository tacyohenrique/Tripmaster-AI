import { expect, it, vi } from "vitest";
import { conferirBanco } from "../db";
import type { TrpcContext } from "./context";
import { systemRouter } from "./systemRouter";

vi.mock("../db", () => ({ conferirBanco: vi.fn() }));

const api = systemRouter.createCaller({ user: null } as TrpcContext);

it("a checagem falha quando o banco não responde", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(conferirBanco).mockRejectedValueOnce(new Error("ECONNREFUSED"));
  await expect(api.health()).rejects.toMatchObject({
    code: "SERVICE_UNAVAILABLE",
  });
  vi.mocked(conferirBanco).mockResolvedValueOnce(undefined);
  await expect(api.health()).resolves.toEqual({ ok: true });
});
