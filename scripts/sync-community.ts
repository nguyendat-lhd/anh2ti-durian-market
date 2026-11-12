import fs from "fs";
import path from "path";
import { desc } from "drizzle-orm";
import { REGION_META, type RegionCode } from "../src/db/constants";
import { alertSubscriptions, reportFeedback } from "../src/db/schema";
import {
  COMMUNITY_ROLE_LABELS,
  FEEDBACK_RATING_LABELS,
  FEEDBACK_TAG_META,
  type AlertSubscriptionRecord,
  type CommunityRole,
  type FeedbackRating,
  type FeedbackTagCode,
  type ReportFeedbackRecord,
} from "../src/lib/community/schemas";
import {
  getCommunityDb,
  hasBlobStorageConfigured,
  listAllBlobRecords,
  upsertFeedbackToSqlite,
  upsertSubscriptionToSqlite,
} from "../src/lib/community/storage";

function loadDotEnvLocalIfPresent() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadDotEnvLocalIfPresent();

  const db = await getCommunityDb();

  if (hasBlobStorageConfigured()) {
    console.log(
      "🔄 Đang đồng bộ phản hồi thực địa & danh sách nhận tin từ Vercel Private Blob..."
    );
    const [remoteFeedback, remoteSubscriptions] = await Promise.all([
      listAllBlobRecords<ReportFeedbackRecord>("feedback/"),
      listAllBlobRecords<AlertSubscriptionRecord>("subscriptions/"),
    ]);

    for (const fb of remoteFeedback) {
      await upsertFeedbackToSqlite(fb);
    }
    for (const sub of remoteSubscriptions) {
      await upsertSubscriptionToSqlite(sub);
    }
    console.log(
      `✅ Đã đồng bộ ${remoteFeedback.length} lượt đánh giá & ${remoteSubscriptions.length} hồ sơ nhận tin về data/community-private.sqlite.`
    );
  } else {
    console.log(
      "ℹ️ Chưa có BLOB_READ_WRITE_TOKEN trong .env.local — đọc dữ liệu từ data/community-private.sqlite."
    );
  }

  const allFeedback = await db
    .select()
    .from(reportFeedback)
    .orderBy(desc(reportFeedback.updatedAt));

  const allSubs = await db
    .select()
    .from(alertSubscriptions)
    .orderBy(desc(alertSubscriptions.updatedAt));

  const activeSubs = allSubs.filter((s) => s.status === "active");

  console.log("\n==========================================================");
  console.log("📊 TỔNG HỢP ĐÁNH GIÁ CHẤT LƯỢNG BẢN TIN (ĐỂ HIỆU CHỈNH)");
  console.log("==========================================================");
  if (allFeedback.length === 0) {
    console.log("Chưa có lượt đánh giá nào từ người dùng.");
  } else {
    const ratingCounts: Record<FeedbackRating, number> = {
      accurate: 0,
      slight_diff: 0,
      inaccurate: 0,
    };
    const tagCounts: Record<string, number> = {};
    const regionStats: Record<
      string,
      { total: number; higher: number; lower: number }
    > = {};

    for (const fb of allFeedback) {
      const r = fb.rating as FeedbackRating;
      if (r in ratingCounts) ratingCounts[r]++;

      const parsedTags = JSON.parse(fb.tagsJson || "[]") as FeedbackTagCode[];
      for (const t of parsedTags) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      }

      const regKey = fb.region || "unspecified";
      if (!regionStats[regKey]) {
        regionStats[regKey] = { total: 0, higher: 0, lower: 0 };
      }
      regionStats[regKey].total++;
      if (parsedTags.includes("actual_higher")) regionStats[regKey].higher++;
      if (parsedTags.includes("actual_lower")) regionStats[regKey].lower++;
    }

    const total = allFeedback.length;
    console.log(`Tổng lượt phản hồi: ${total}`);
    for (const key of ["accurate", "slight_diff", "inaccurate"] as const) {
      const pct = ((ratingCounts[key] / total) * 100).toFixed(1);
      console.log(
        `  - ${FEEDBACK_RATING_LABELS[key]}: ${ratingCounts[key]} (${pct}%)`
      );
    }

    const sortedTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
    if (sortedTags.length > 0) {
      console.log("\nCác tín hiệu chi tiết nổi bật:");
      for (const [tag, count] of sortedTags) {
        const meta = FEEDBACK_TAG_META[tag as FeedbackTagCode];
        console.log(`  • ${meta ? meta.label : tag}: ${count} lượt`);
      }
    }

    console.log("\nĐộ lệch theo khu vực:");
    for (const [regKey, st] of Object.entries(regionStats)) {
      const label =
        regKey in REGION_META
          ? REGION_META[regKey as RegionCode].shortName
          : "Chưa chọn vùng";
      console.log(
        `  • ${label}: ${st.total} lượt (Báo thực tế CAO hơn: ${st.higher} | THẤP hơn: ${st.lower})`
      );
    }

    const withNotes = allFeedback.filter((f) => f.note.trim().length > 0);
    if (withNotes.length > 0) {
      console.log("\nGhi chú giá thực tế gần nhất từ nhà vườn / thương lái:");
      for (const item of withNotes.slice(0, 10)) {
        const regLabel =
          item.region && item.region in REGION_META
            ? REGION_META[item.region as RegionCode].shortName
            : "Toàn quốc";
        const roleLabel = item.userRole
          ? COMMUNITY_ROLE_LABELS[item.userRole as CommunityRole]
          : "Người xem";
        console.log(
          `  [${item.reportDate}] (${regLabel} · ${roleLabel}): "${item.note}"`
        );
      }
    }
  }

  console.log("\n==========================================================");
  console.log("🔔 DANH SÁCH ĐĂNG KÝ NHẬN BẢN TIN SÁNG (ZALO / EMAIL)");
  console.log("==========================================================");
  const zaloSubs = activeSubs.filter((s) => s.channel === "zalo");
  const emailSubs = activeSubs.filter((s) => s.channel === "email");
  console.log(
    `Tổng đang hoạt động: ${activeSubs.length} (Zalo: ${zaloSubs.length} | Email: ${emailSubs.length})`
  );

  // Xuất file danh sách gửi tin riêng tư trong data/private/ (đã gitignore)
  const privateDir = path.join(process.cwd(), "data", "private");
  if (!fs.existsSync(privateDir)) {
    fs.mkdirSync(privateDir, { recursive: true });
  }
  const exportPath = path.join(privateDir, "active-subscribers.json");
  fs.writeFileSync(
    exportPath,
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        totalActive: activeSubs.length,
        zalo: zaloSubs.map((s) => ({
          phone: s.contactValue,
          regions: JSON.parse(s.regionsJson || "[]"),
          role: s.userRole,
        })),
        email: emailSubs.map((s) => ({
          email: s.contactValue,
          regions: JSON.parse(s.regionsJson || "[]"),
          role: s.userRole,
        })),
      },
      null,
      2
    ),
    "utf8"
  );
  console.log(`📁 Đã xuất danh sách gửi tin sáng tại: ${exportPath}`);
}

main().catch((err) => {
  console.error("❌ Lỗi đồng bộ dữ liệu cộng đồng:", err);
  process.exit(1);
});

