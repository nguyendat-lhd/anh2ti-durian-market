import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { get, list, put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { alertSubscriptions, reportFeedback } from "@/db/schema";
import {
  type AlertSubscriptionRecord,
  type CommunityRegion,
  type CommunityRole,
  type FeedbackRating,
  type FeedbackTagCode,
  type ReportFeedbackRecord,
  type SubscriptionChannel,
  sanitizeFeedbackTags,
} from "./schemas";

function resolveSigningSecret(): string {
  return (
    process.env.COMMUNITY_SIGNING_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    "anh2ti-durian-local-dev-secret"
  );
}

export function signCommunityToken(scope: string, subjectId: string): string {
  return crypto
    .createHmac("sha256", resolveSigningSecret())
    .update(`${scope}:${subjectId}`)
    .digest("hex")
    .slice(0, 32);
}

export function verifyCommunityToken(
  scope: string,
  subjectId: string,
  candidateToken: string
): boolean {
  const expected = signCommunityToken(scope, subjectId);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(candidateToken, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildSubscriptionId(
  channel: SubscriptionChannel,
  normalizedContact: string
): string {
  return crypto
    .createHash("sha256")
    .update(`${channel}:${normalizedContact}`)
    .digest("hex")
    .slice(0, 24);
}

export function hasBlobStorageConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID)
  );
}

function canWriteLocalCommunitySql(): boolean {
  return !process.env.VERCEL;
}

let _communityClient: Client | null = null;
let _communityDb: ReturnType<typeof drizzle<typeof schema>> | null = null;
let _communitySchemaReady = false;

export async function getCommunityDb() {
  if (!_communityClient) {
    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, "community-private.sqlite");
    _communityClient = createClient({
      url: `file:${dbPath}`,
    });
    _communityDb = drizzle(_communityClient, { schema });
  }

  if (!_communitySchemaReady && _communityClient) {
    await _communityClient.executeMultiple(`
      CREATE TABLE IF NOT EXISTS report_feedback (
        id TEXT PRIMARY KEY,
        report_date TEXT NOT NULL,
        rating TEXT NOT NULL,
        region TEXT,
        user_role TEXT,
        tags_json TEXT NOT NULL DEFAULT '[]',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_feedback_date ON report_feedback(report_date);

      CREATE TABLE IF NOT EXISTS alert_subscriptions (
        id TEXT PRIMARY KEY,
        channel TEXT NOT NULL,
        contact_value TEXT NOT NULL,
        regions_json TEXT NOT NULL DEFAULT '[]',
        user_role TEXT,
        source_date TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_subscriptions_channel ON alert_subscriptions(channel, status);
    `);
    _communitySchemaReady = true;
  }

  return _communityDb!;
}

function feedbackBlobPath(reportDate: string, id: string): string {
  return `feedback/${reportDate}/${id}.json`;
}

function subscriptionBlobPath(
  channel: SubscriptionChannel,
  id: string
): string {
  return `subscriptions/${channel}/${id}.json`;
}

async function readPrivateJsonBlob<T>(pathname: string): Promise<T | null> {
  if (!hasBlobStorageConfigured()) return null;
  try {
    const res = await get(pathname, {
      access: "private",
      useCache: false,
    });
    if (!res || res.statusCode !== 200 || !res.stream) {
      return null;
    }
    const text = await new Response(res.stream).text();
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function writePrivateJsonBlob(
  pathname: string,
  payload: unknown
): Promise<void> {
  await put(pathname, JSON.stringify(payload, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

export async function upsertFeedbackToSqlite(
  record: ReportFeedbackRecord
): Promise<void> {
  const db = await getCommunityDb();
  await db
    .insert(reportFeedback)
    .values({
      id: record.id,
      reportDate: record.reportDate,
      rating: record.rating,
      region: record.region,
      userRole: record.userRole,
      tagsJson: JSON.stringify(record.tags),
      note: record.note,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    })
    .onConflictDoUpdate({
      target: reportFeedback.id,
      set: {
        rating: record.rating,
        region: record.region,
        userRole: record.userRole,
        tagsJson: JSON.stringify(record.tags),
        note: record.note,
        updatedAt: record.updatedAt,
      },
    });
}

export async function upsertSubscriptionToSqlite(
  record: AlertSubscriptionRecord
): Promise<void> {
  const db = await getCommunityDb();
  await db
    .insert(alertSubscriptions)
    .values({
      id: record.id,
      channel: record.channel,
      contactValue: record.contactValue,
      regionsJson: JSON.stringify(record.regions),
      userRole: record.userRole,
      sourceDate: record.sourceDate,
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    })
    .onConflictDoUpdate({
      target: alertSubscriptions.id,
      set: {
        contactValue: record.contactValue,
        regionsJson: JSON.stringify(record.regions),
        userRole: record.userRole,
        sourceDate: record.sourceDate,
        status: record.status,
        updatedAt: record.updatedAt,
      },
    });
}

export async function createReportFeedback(input: {
  reportDate: string;
  rating: FeedbackRating;
  region?: CommunityRegion | null;
  userRole?: CommunityRole | null;
  tags?: string[];
  note?: string;
}): Promise<{ record: ReportFeedbackRecord; updateToken: string }> {
  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();
  const record: ReportFeedbackRecord = {
    id,
    reportDate: input.reportDate,
    rating: input.rating,
    region: input.region ?? null,
    userRole: input.userRole ?? null,
    tags: sanitizeFeedbackTags(input.tags ?? []),
    note: (input.note ?? "").trim().slice(0, 280),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let persisted = false;
  if (hasBlobStorageConfigured()) {
    await writePrivateJsonBlob(
      feedbackBlobPath(record.reportDate, record.id),
      record
    );
    persisted = true;
  }

  if (canWriteLocalCommunitySql()) {
    try {
      await upsertFeedbackToSqlite(record);
      persisted = true;
    } catch (err) {
      if (!persisted) throw err;
    }
  }

  if (!persisted) {
    throw new Error("Không tìm thấy kho lưu trữ phản hồi khả dụng.");
  }

  const updateToken = signCommunityToken(
    "feedback",
    `${record.reportDate}:${record.id}`
  );
  return { record, updateToken };
}

export async function updateReportFeedback(input: {
  id: string;
  reportDate: string;
  rating?: FeedbackRating;
  region?: CommunityRegion | null;
  userRole?: CommunityRole | null;
  tags?: string[];
  note?: string;
}): Promise<ReportFeedbackRecord> {
  const nowIso = new Date().toISOString();
  const blobPath = feedbackBlobPath(input.reportDate, input.id);

  let existing = await readPrivateJsonBlob<ReportFeedbackRecord>(blobPath);

  if (!existing && canWriteLocalCommunitySql()) {
    try {
      const db = await getCommunityDb();
      const rows = await db
        .select()
        .from(reportFeedback)
        .where(eq(reportFeedback.id, input.id))
        .limit(1);
      if (rows[0]) {
        existing = {
          id: rows[0].id,
          reportDate: rows[0].reportDate,
          rating: rows[0].rating as FeedbackRating,
          region: (rows[0].region as CommunityRegion | null) ?? null,
          userRole: (rows[0].userRole as CommunityRole | null) ?? null,
          tags: JSON.parse(rows[0].tagsJson || "[]") as FeedbackTagCode[],
          note: rows[0].note,
          createdAt: rows[0].createdAt,
          updatedAt: rows[0].updatedAt,
        };
      }
    } catch {
      // Bỏ qua nếu chỉ đọc trên môi trường serverless
    }
  }

  const updated: ReportFeedbackRecord = {
    id: input.id,
    reportDate: input.reportDate,
    rating: input.rating ?? existing?.rating ?? "accurate",
    region:
      input.region !== undefined ? input.region : (existing?.region ?? null),
    userRole:
      input.userRole !== undefined
        ? input.userRole
        : (existing?.userRole ?? null),
    tags:
      input.tags !== undefined
        ? sanitizeFeedbackTags(input.tags)
        : (existing?.tags ?? []),
    note:
      input.note !== undefined
        ? input.note.trim().slice(0, 280)
        : (existing?.note ?? ""),
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  let persisted = false;
  if (hasBlobStorageConfigured()) {
    await writePrivateJsonBlob(blobPath, updated);
    persisted = true;
  }

  if (canWriteLocalCommunitySql()) {
    try {
      await upsertFeedbackToSqlite(updated);
      persisted = true;
    } catch (err) {
      if (!persisted) throw err;
    }
  }

  if (!persisted) {
    throw new Error("Không thể cập nhật đánh giá lúc này.");
  }

  return updated;
}

export async function upsertAlertSubscription(input: {
  channel: SubscriptionChannel;
  normalizedContact: string;
  regions: CommunityRegion[];
  userRole?: CommunityRole | null;
  sourceDate?: string;
}): Promise<{
  record: AlertSubscriptionRecord;
  unsubscribeToken: string;
}> {
  const nowIso = new Date().toISOString();
  const id = buildSubscriptionId(input.channel, input.normalizedContact);
  const blobPath = subscriptionBlobPath(input.channel, id);

  const existing = await readPrivateJsonBlob<AlertSubscriptionRecord>(blobPath);
  const uniqueRegions = Array.from(new Set(input.regions));

  const record: AlertSubscriptionRecord = {
    id,
    channel: input.channel,
    contactValue: input.normalizedContact,
    regions: uniqueRegions,
    userRole:
      input.userRole !== undefined
        ? input.userRole
        : (existing?.userRole ?? null),
    sourceDate: input.sourceDate || existing?.sourceDate || "",
    status: "active",
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  let persisted = false;
  if (hasBlobStorageConfigured()) {
    await writePrivateJsonBlob(blobPath, record);
    persisted = true;
  }

  if (canWriteLocalCommunitySql()) {
    try {
      await upsertSubscriptionToSqlite(record);
      persisted = true;
    } catch (err) {
      if (!persisted) throw err;
    }
  }

  if (!persisted) {
    throw new Error("Không tìm thấy kho lưu trữ đăng ký nhận tin khả dụng.");
  }

  const unsubscribeToken = signCommunityToken(
    "subscription",
    `${record.channel}:${record.id}`
  );

  return { record, unsubscribeToken };
}

export async function unsubscribeAlertSubscription(input: {
  id: string;
  channel: SubscriptionChannel;
}): Promise<boolean> {
  const nowIso = new Date().toISOString();
  const blobPath = subscriptionBlobPath(input.channel, input.id);
  const existing = await readPrivateJsonBlob<AlertSubscriptionRecord>(blobPath);

  if (existing && hasBlobStorageConfigured()) {
    const updated: AlertSubscriptionRecord = {
      ...existing,
      status: "unsubscribed",
      updatedAt: nowIso,
    };
    await writePrivateJsonBlob(blobPath, updated);
    if (canWriteLocalCommunitySql()) {
      try {
        await upsertSubscriptionToSqlite(updated);
      } catch {
        // Ignore local SQL error if Blob succeeded
      }
    }
    return true;
  }

  if (canWriteLocalCommunitySql()) {
    const db = await getCommunityDb();
    const rows = await db
      .select()
      .from(alertSubscriptions)
      .where(eq(alertSubscriptions.id, input.id))
      .limit(1);
    if (rows[0]) {
      await db
        .update(alertSubscriptions)
        .set({ status: "unsubscribed", updatedAt: nowIso })
        .where(eq(alertSubscriptions.id, input.id));
      return true;
    }
  }

  return false;
}

/**
 * Dùng cho CLI local (`npm run intel:community`) để kéo toàn bộ phản hồi & danh sách nhận tin
 * từ Private Vercel Blob về `data/community-private.sqlite` (gitignored) phục vụ hiệu chỉnh bản tin.
 */
export async function listAllBlobRecords<T>(prefix: string): Promise<T[]> {
  if (!hasBlobStorageConfigured()) return [];
  const pathnames: string[] = [];
  let cursor: string | undefined;

  do {
    const page = await list({
      prefix,
      cursor,
      limit: 500,
    });
    for (const blob of page.blobs) {
      pathnames.push(blob.pathname);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  const items: T[] = [];
  const batchSize = 20;
  for (let i = 0; i < pathnames.length; i += batchSize) {
    const chunk = pathnames.slice(i, i + batchSize);
    const loaded = await Promise.all(
      chunk.map((p) => readPrivateJsonBlob<T>(p))
    );
    for (const entry of loaded) {
      if (entry) items.push(entry);
    }
  }

  return items;
}

export async function loadAdminCommunitySnapshot(): Promise<{
  feedback: ReportFeedbackRecord[];
  subscriptions: AlertSubscriptionRecord[];
}> {
  if (hasBlobStorageConfigured()) {
    const [feedback, subscriptions] = await Promise.all([
      listAllBlobRecords<ReportFeedbackRecord>("feedback/"),
      listAllBlobRecords<AlertSubscriptionRecord>("subscriptions/"),
    ]);
    feedback.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    subscriptions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { feedback, subscriptions };
  }

  if (canWriteLocalCommunitySql()) {
    const db = await getCommunityDb();
    const [fbRows, subRows] = await Promise.all([
      db.select().from(reportFeedback),
      db.select().from(alertSubscriptions),
    ]);

    const feedback: ReportFeedbackRecord[] = fbRows
      .map((r) => ({
        id: r.id,
        reportDate: r.reportDate,
        rating: r.rating as FeedbackRating,
        region: (r.region as CommunityRegion | null) ?? null,
        userRole: (r.userRole as CommunityRole | null) ?? null,
        tags: JSON.parse(r.tagsJson || "[]") as FeedbackTagCode[],
        note: r.note,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const subscriptions: AlertSubscriptionRecord[] = subRows
      .map((s) => ({
        id: s.id,
        channel: s.channel as SubscriptionChannel,
        contactValue: s.contactValue,
        regions: JSON.parse(s.regionsJson || "[]") as CommunityRegion[],
        userRole: (s.userRole as CommunityRole | null) ?? null,
        sourceDate: s.sourceDate,
        status: s.status as "active" | "unsubscribed",
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return { feedback, subscriptions };
  }

  return { feedback: [], subscriptions: [] };
}
