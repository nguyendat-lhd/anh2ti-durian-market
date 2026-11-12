# Anh 2 Tí — Hệ Thống Dự Báo & Đối Chiếu Giá Sầu Riêng Việt Nam

Chuyên trang tổng hợp dữ liệu khách quan và tính toán khung dự báo giá sầu riêng Việt Nam (**Miền Tây, Miền Đông, Tây Nguyên × Monthong & Ri6**), đồng bộ nhận diện thiết kế với cổng chính [anh2ti.com](https://anh2ti.com).

- **Tài liệu Market Research & Phương pháp luận:** Xem trọn bộ tại [docs/README.md](./docs/README.md).
- **Antigravity Local Skill (Chạy 1 lần/ngày):** [`.agents/skills/durian-market-intel/SKILL.md`](./.agents/skills/durian-market-intel/SKILL.md).

## Quy trình Cập nhật Bản tin Hàng ngày (Dưới máy Local → Vercel)

```bash
# 1. Quét tự động thời tiết 18 huyện trồng trọng điểm + 2 chợ TQ & tỷ giá CNY/VND
npm run intel:fundamentals -- 2026-11-12

# 2. Chạy Engine tính giá Hòa vốn Netback + Khung dự báo 3-5-7 ngày & ghi vào SQLite
npm run intel:ingest -- data/staging/report-2026-11-12.json

# 3. Kiểm tra dữ liệu SQLite & Chạy Unit Test
npm run intel:verify
npm test

# 4. Chạy thử giao diện Web dưới máy (http://localhost:3005)
npm run dev
```

Khi duyệt xong nội dung bản tin, chỉ cần `git add data/durian.sqlite data/staging/ && git commit -m "chore: update daily durian report" && git push` để Vercel tự động build & phân phối trang tĩnh siêu tốc.

