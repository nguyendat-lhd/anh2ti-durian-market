import fs from "fs";
import os from "os";
import path from "path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { afterAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { createTables } from "../../scripts/init-db";

// AC16 — sau khi xoá dữ liệu cũ, các truy vấn của trang / và /lich-su không được ném lỗi trên DB rỗng.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "queries-empty-"));
const client = createClient({ url: `file:${path.join(tmpDir, "empty.sqlite")}` });
const emptyDb = drizzle(client, { schema });

vi.mock("@/db", () => ({ getDb: () => emptyDb, getLibsqlClient: () => client }));

afterAll(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

describe("queries trên DB rỗng — AC16", () => {
  it("getLatestMarketDashboardData và getMarketHistoryData trả null", async () => {
    await createTables(client);
    const { getLatestMarketDashboardData, getMarketHistoryData, getAllReportDates } =
      await import("./queries");

    await expect(getLatestMarketDashboardData()).resolves.toBeNull();
    await expect(getMarketHistoryData()).resolves.toBeNull();
    await expect(getAllReportDates()).resolves.toEqual([]);
  });
});
