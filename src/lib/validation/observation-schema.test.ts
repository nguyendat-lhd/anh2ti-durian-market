import { describe, it, expect } from "vitest";
import {
  PriceObservationInputSchema,
  assertPriceInQuote,
  type PriceObservationInput,
} from "./observation-schema";

const valid: PriceObservationInput = {
  reportDate: "2026-12-01",
  source: "thuongtruong",
  region: "tay_nguyen",
  province: "Đắk Lắk",
  variety: "monthong",
  grade: "A",
  priceBasis: "warehouse",
  priceMinVnd: 86000,
  priceMaxVnd: 86000,
  quoteText: "Đắk Lắk: Thái A 86.000 đồng/kg",
  sourceUrl: "https://thuongtruong.com.vn/news/abc.html",
  method: "agent",
};

const rejects = (patch: Record<string, unknown>) =>
  expect(PriceObservationInputSchema.safeParse({ ...valid, ...patch }).success).toBe(false);

describe("PriceObservationInputSchema", () => {
  it("AC3 — nhận observation hợp lệ", () => {
    expect(PriceObservationInputSchema.parse(valid)).toMatchObject(valid);
  });

  it("AC3 — province có thể null hoặc bỏ trống", () => {
    expect(PriceObservationInputSchema.parse({ ...valid, province: null }).province).toBeNull();
    const noProvince: Partial<PriceObservationInput> = { ...valid };
    delete noProvince.province;
    expect(PriceObservationInputSchema.parse(noProvince).province).toBeNull();
  });

  it("province được trim; chuỗi trắng thành null", () => {
    expect(PriceObservationInputSchema.parse({ ...valid, province: " Lâm Đồng " }).province).toBe("Lâm Đồng");
    expect(PriceObservationInputSchema.parse({ ...valid, province: "   " }).province).toBeNull();
  });

  describe("AC4 — từ chối", () => {
    it("quoteText rỗng", () => rejects({ quoteText: "" }));
    it("quoteText chỉ có khoảng trắng", () => rejects({ quoteText: "   \n " }));
    it("sourceUrl rỗng", () => rejects({ sourceUrl: "" }));
    it("sourceUrl không phải http(s)", () => rejects({ sourceUrl: "ftp://a.vn/x" }));
    it("sourceUrl không phải URL", () => rejects({ sourceUrl: "thuongtruong.com.vn" }));
    it("priceMinVnd = 0", () => rejects({ priceMinVnd: 0 }));
    it("priceMinVnd âm", () => rejects({ priceMinVnd: -1000 }));
    it("priceMaxVnd < priceMinVnd", () =>
      rejects({ priceMinVnd: 95000, priceMaxVnd: 90000 }));
    it("giá không nguyên", () => rejects({ priceMinVnd: 86000.5, priceMaxVnd: 87000 }));
    it("region lạ", () => rejects({ region: "china_hub" }));
    it("variety lạ", () => rejects({ variety: "musang_king" }));
    it("grade lạ", () => rejects({ grade: "C" }));
    it("priceBasis lạ", () => rejects({ priceBasis: "retail" }));
    it("method lạ (backfill)", () => rejects({ method: "backfill" }));
    it("reportDate sai dạng", () => rejects({ reportDate: "01/12/2026" }));
    it("reportDate không có thật", () => rejects({ reportDate: "2026-02-31" }));
    it("priceMaxVnd không nguyên", () => rejects({ priceMinVnd: 86000, priceMaxVnd: 86000.5 }));
    it("thiếu priceBasis", () => {
      const noBasis: Partial<PriceObservationInput> = { ...valid };
      delete noBasis.priceBasis;
      expect(PriceObservationInputSchema.safeParse(noBasis).success).toBe(false);
    });
  });
});

describe("assertPriceInQuote — AC5", () => {
  const obs = {
    ...valid,
    quoteText: "Thái A 95.000 – 98.000 đ/kg",
    priceMinVnd: 95000,
    priceMaxVnd: 99000,
  };

  it("giá max không có trong câu gốc → lỗi có '99.000'", () => {
    const r = assertPriceInQuote(obs);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("99.000");
  });

  it("cả min và max có trong câu gốc → ok", () => {
    expect(assertPriceInQuote({ ...obs, priceMaxVnd: 98000 })).toEqual({ ok: true });
  });

  it("giá min không có trong câu gốc → lỗi có '94.000'", () => {
    const r = assertPriceInQuote({ ...obs, priceMinVnd: 94000, priceMaxVnd: 98000 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("94.000");
  });

  it("giá là chuỗi con của số khác thì không tính (95000 → 5000)", () => {
    expect(assertPriceInQuote({ ...obs, priceMinVnd: 5000, priceMaxVnd: 98000 }).ok).toBe(false);
    expect(assertPriceInQuote({ ...obs, priceMinVnd: 95000, priceMaxVnd: 8000 }).ok).toBe(false);
  });

  it("số đứng riêng sát chữ hoặc dấu vẫn khớp", () => {
    expect(
      assertPriceInQuote({ ...obs, quoteText: "Thái A 86.000đ, giảm 1.000", priceMinVnd: 1000, priceMaxVnd: 1000 })
    ).toEqual({ ok: true });
    expect(
      assertPriceInQuote({ ...obs, quoteText: "(86.000)", priceMinVnd: 86000, priceMaxVnd: 86000 })
    ).toEqual({ ok: true });
  });
});
