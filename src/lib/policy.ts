import fs from "fs";
import path from "path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

export const DEFAULT_POLICY_PATH = path.join(process.cwd(), "config", "policy.yaml");

const PolicySchema = z.object({
  source_families: z.record(z.string().min(1), z.array(z.string().min(1)).min(1)),
});

export type Policy = {
  /** họ nguồn → danh sách nguồn */
  sourceFamilies: Record<string, string[]>;
};

/** Đọc và kiểm `config/policy.yaml`. Ném lỗi có tên file nếu thiếu file, YAML sai hoặc cấu hình mâu thuẫn. */
export function loadPolicy(policyPath: string = DEFAULT_POLICY_PATH): Policy {
  const name = path.basename(policyPath);
  let raw: unknown;
  try {
    raw = parseYaml(fs.readFileSync(policyPath, "utf-8"));
  } catch (err) {
    throw new Error(`Không đọc được ${name}: ${(err as Error).message}`);
  }

  const parsed = PolicySchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Cấu hình ${name} không hợp lệ: ${parsed.error.message}`);
  }

  const owner = new Map<string, string>();
  for (const [family, sources] of Object.entries(parsed.data.source_families)) {
    for (const source of sources) {
      const existing = owner.get(source);
      if (existing && existing !== family) {
        throw new Error(
          `Cấu hình ${name} không hợp lệ: nguồn ${source} nằm trong 2 họ (${existing}, ${family})`
        );
      }
      owner.set(source, family);
    }
  }

  return { sourceFamilies: parsed.data.source_families };
}

/** Họ nguồn của một nguồn. Hàm thuần. Nguồn chưa khai báo thì ném lỗi. */
export function sourceFamilyOf(source: string, policy: Policy): string {
  for (const [family, sources] of Object.entries(policy.sourceFamilies)) {
    if (sources.includes(source)) return family;
  }
  throw new Error(`nguồn chưa khai báo: ${source}`);
}
