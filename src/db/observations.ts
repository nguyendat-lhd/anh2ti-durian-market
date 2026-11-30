import { asc, eq } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { getDb } from "./index";
import * as schema from "./schema";
import { priceObservations, type PriceObservation } from "./schema";
import { loadPolicy, sourceFamilyOf, type Policy } from "../lib/policy";
import {
  PriceObservationInputSchema,
  type PriceObservationInput,
} from "../lib/validation/observation-schema";

export type Db = LibSQLDatabase<typeof schema>;
export type { PriceObservation };

/**
 * Ghi một lô observation. Mọi dòng được kiểm (zod + nguồn đã khai báo) trước khi ghi;
 * cả lô nằm trong một transaction — một dòng lỗi hoặc trùng khoá thì không dòng nào được ghi.
 * Trả về số dòng đã ghi.
 */
export async function insertObservations(
  rows: PriceObservationInput[],
  opts: { db?: Db; policy?: Policy } = {}
): Promise<number> {
  if (rows.length === 0) return 0;
  const db = opts.db ?? getDb();
  const policy = opts.policy ?? loadPolicy();
  const createdAt = new Date().toISOString();

  const values = rows.map((row, i) => {
    const parsed = PriceObservationInputSchema.safeParse(row);
    if (!parsed.success) {
      throw new Error(`Observation thứ ${i + 1} không hợp lệ: ${parsed.error.message}`);
    }
    const obs = parsed.data;
    return {
      ...obs,
      sourceFamily: sourceFamilyOf(obs.source, policy),
      status: "pending" as const,
      rejectReason: null,
      createdAt,
    };
  });

  await db.transaction(async (tx) => {
    for (const v of values) {
      await tx.insert(priceObservations).values(v);
    }
  });
  return values.length;
}

export async function getObservationsByDate(
  date: string,
  db: Db = getDb()
): Promise<PriceObservation[]> {
  return db
    .select()
    .from(priceObservations)
    .where(eq(priceObservations.reportDate, date))
    .orderBy(asc(priceObservations.id));
}

/**
 * Đổi trạng thái một observation. Chỉ `status` và `reject_reason` được đổi.
 * `rejected` bắt buộc có lý do; `used` xoá lý do.
 */
export async function setObservationStatus(
  id: number,
  status: "used" | "rejected",
  reason?: string,
  db: Db = getDb()
): Promise<void> {
  let rejectReason: string | null = null;
  if (status === "rejected") {
    if (!reason || reason.trim().length === 0) {
      throw new Error(`Loại observation ${id} phải có lý do`);
    }
    rejectReason = reason.trim();
  }

  const updated = await db
    .update(priceObservations)
    .set({ status, rejectReason })
    .where(eq(priceObservations.id, id))
    .returning({ id: priceObservations.id });
  if (updated.length === 0) {
    throw new Error(`Không có observation id=${id}`);
  }
}

/** Đưa mọi observation của một ngày về `pending` (dùng khi chạy lại consolidate). Trả số dòng. */
export async function resetObservationStatuses(
  date: string,
  db: Db = getDb()
): Promise<number> {
  const updated = await db
    .update(priceObservations)
    .set({ status: "pending", rejectReason: null })
    .where(eq(priceObservations.reportDate, date))
    .returning({ id: priceObservations.id });
  return updated.length;
}
