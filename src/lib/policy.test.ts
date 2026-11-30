import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, describe, expect, it } from "vitest";
import { loadPolicy, sourceFamilyOf } from "./policy";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "policy-test-"));
afterAll(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

function writeYaml(name: string, content: string): string {
  const p = path.join(tmpDir, name);
  fs.writeFileSync(p, content);
  return p;
}

describe("policy — họ nguồn", () => {
  const policy = loadPolicy(path.join(process.cwd(), "config", "policy.yaml"));

  it("AC6 — config/policy.yaml thật gom đúng họ banggianongsan", () => {
    expect(sourceFamilyOf("thuongtruong", policy)).toBe("banggianongsan");
    expect(sourceFamilyOf("giasaurieng_biz", policy)).toBe("banggianongsan");
    expect(sourceFamilyOf("banggianongsan", policy)).toBe("banggianongsan");
    expect(sourceFamilyOf("doanhnghiephoinhap", policy)).toBe("doanhnghiephoinhap");
    expect(sourceFamilyOf("nongnghiep_vn", policy)).toBe("nongnghiep_vn");
  });

  it("AC7 — nguồn chưa khai báo thì ném lỗi", () => {
    expect(() => sourceFamilyOf("vietnambiz", policy)).toThrow(
      "nguồn chưa khai báo: vietnambiz"
    );
  });

  it("AC8 — một nguồn nằm trong 2 họ thì lỗi cấu hình", () => {
    const p = writeYaml(
      "dup.yaml",
      "source_families:\n  a: [x, y]\n  b: [y]\n"
    );
    expect(() => loadPolicy(p)).toThrow(/y/);
  });

  it("file không tồn tại → lỗi có tên file", () => {
    const p = path.join(tmpDir, "khong-co.yaml");
    expect(() => loadPolicy(p)).toThrow(/khong-co\.yaml/);
  });

  it("YAML sai cú pháp → lỗi có tên file", () => {
    const p = writeYaml("bad.yaml", "source_families: [a: b\n");
    expect(() => loadPolicy(p)).toThrow(/bad\.yaml/);
  });

  it("thiếu source_families → lỗi có tên file", () => {
    const p = writeYaml("empty.yaml", "other: 1\n");
    expect(() => loadPolicy(p)).toThrow(/empty\.yaml/);
  });
});
