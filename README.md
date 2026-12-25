# Vườn Bùm!

Game 2D cho một người, dùng bàn phím và chuột. Chọn **Đấu Bom** để đấu với hai bot hoặc **Phiêu Lưu** để vượt chín màn. Toàn bộ luật, AI, hình ảnh và dữ liệu trận chạy trên máy. Game không yêu cầu tài khoản và không có quảng cáo, thanh toán hay âm thanh.

## Chơi ngay trên Windows

1. Giải nén toàn bộ thư mục. Cần Node.js 22.12 trở lên, đã thử trên Node.js 24.
2. Nhấp đúp **choi.cmd**. Bản ZIP có sẵn `dist/` nên không cần cài thư viện npm để chơi. Trên hệ điều hành khác, chạy `node scripts/play.mjs` trong thư mục game.
3. Mở [Vườn Bùm!](http://127.0.0.1:4287/) nếu trình duyệt chưa tự mở. Đợi dòng **Sẵn sàng chơi offline**. Dùng Ctrl+C trong cửa sổ lệnh khi muốn dừng máy chủ tĩnh cục bộ.

Dùng cùng địa chỉ và hồ sơ trình duyệt để giữ tiến trình. Nếu trình duyệt vẫn hiển thị phiên bản cũ, mở trang khi trình chạy mới đang hoạt động, chờ bản cập nhật tải xong, đóng mọi tab game rồi mở lại. Nếu bộ nhớ đệm bị thu hồi, chạy lại **choi.cmd**. Trình duyệt hỗ trợ cài ứng dụng web có thể lưu game lên màn hình chính. Tránh mở trực tiếp `index.html` qua `file://` vì game dùng module và service worker.

## Điều khiển

| Thao tác | Phím mặc định |
| --- | --- |
| Di chuyển | WASD hoặc phím mũi tên |
| Đặt bom trong Đấu Bom | Space |
| Nội tại, kỹ năng, tuyệt kỹ | Nội tại tự kích hoạt. Nhấn Q, E cho hai kỹ năng. Nhấn F khi đủ 100 năng lượng |
| Xem tầm kỹ năng | Trỏ chuột lên biểu tượng trên bảng kỹ năng |
| Chọn tâm Mưa Sao của Lumi hoặc Bẫy Từ của Tia | Nhấn F hoặc E tương ứng, đưa chuột đến ô đích, bấm trái hoặc nhấn lại phím. Chuột phải hoặc Esc hủy ngắm |
| Ngắm, tấn công, đòn phụ trong Phiêu Lưu | Di chuột trên sân. Giữ chuột trái hoặc phải. Một số đòn cần thời gian tích lực |
| Nhặt vật phẩm, mở rương, bật công tắc, qua cửa | Đến gần và nhấn G |
| Đổi vũ khí, nạp đạn | 1 cho Súng Sao, 2 cho vũ khí nhặt được, R để nạp |
| Tạm dừng hoặc tiếp tục | Esc. Rời cửa sổ sẽ tự tạm dừng |

**Đổi phím** cho phép thay các phím di chuyển và đặt bom. Nếu phím cũ trùng Q, E, F, G, R, 1 hoặc 2, game chọn một phím mặc định còn trống. Các phím mũi tên vẫn dùng được. Xem **Sổ kỹ năng** để so sánh tác dụng trong hai chế độ và **Sổ vũ khí** để xem sát thương, đạn, tầm và đòn phụ.

## Đấu Bom

Chọn Lumi, Mộc, Tia hoặc Bắp, chọn trang phục rồi chọn một trong sáu sân mở sẵn. Vườn Bình Minh có nhiều thùng. Xưởng Bánh Răng có băng chuyền. Đảo Mây có cầu hẹp. Hầm Pha Lê có hốc trú. Ga Tàu Sao có đường dài. Lâu Đài Kẹo có đường vòng.

- Đặt bom rồi rời ô và rẽ vào đường an toàn. Bom nổ sau hai giây, kích nổ bom khác trên đường và tạo lửa trong 0,4 giây. Lửa dừng ở tường hoặc thùng đầu tiên. Trúng lửa khi không có bảo vệ sẽ bị loại.
- Nhặt vật phẩm để tăng số bom cùng lúc, tầm nổ hoặc tốc độ. Giới hạn lần lượt là 4 bom, 6 ô và cấp 4.
- Phá thùng được 8 năng lượng, nhặt đồ được 10, mỗi 15 giây sống sót được 10, hạ đối thủ được 25. Kỹ năng khống chế giúp tạo cơ hội đặt bom.
- Người sống cuối cùng thắng. Hết ba phút còn nhiều người hoặc tất cả cùng bị loại là hòa. Khi bị loại sớm có thể xem tiếp hoặc chơi lại.

## Phiêu Lưu

Mỗi màn khởi đầu với 100 máu, Súng Sao ở ô 1 và thanh năng lượng trống. Nhấn G cạnh vũ khí đầu màn. Nếu ô 2 đã đầy, đọc tên hai món rồi nhấn G lần nữa để xác nhận đổi, hoặc đi ra xa để hủy. Món cũ sẽ nằm lại trên sàn. Vũ khí nhặt được và đạn chỉ dùng trong màn hiện tại.

Cứ gây đủ 100 sát thương được 12 năng lượng. Hạ quái thường, tinh anh hoặc boss lần lượt được 8, 18 hoặc 30. Máu không tự hồi. Có thể nhặt bình máu hoặc dùng tuyệt kỹ của Mộc. Tấn công Bọ Khiên từ bên cạnh hoặc sau lưng. Tránh đường ngắm của tháp, vị trí đáp của Máy Nhảy và vùng nổ của Hạt Nổ. Hạ hết quái và bật đủ công tắc, sau đó đến cửa và nhấn G để nhận xu.

Màn 1–3 thuộc Khu Vườn, 4–6 thuộc Xưởng Máy và 7–9 thuộc Thành Phố Trên Mây. Mỗi màn rộng 13 × 11 ô, tính cả viền. Tọa độ (x, y) bắt đầu ở (0, 0) phía trên trái. [Dữ liệu gốc](src/adventure/levels.ts) chứa cả sơ đồ, công tắc, cửa khóa và vật cản động.

| Màn | Xuất phát → cửa | Quái | Vũ khí | Rương | Mục tiêu | Xu lần đầu / chơi lại | Màn sau |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Lối vào vườn | (1, 5) → (11, 1) | Bọ Chạy ×3 | Song Tia | (1, 9) Pháo Tán Xạ | Dọn đàn bọ trong vườn | 60 / 10 | 2 |
| 2. Mê cung lá | (1, 9) → (11, 9) | Bọ Chạy ×2, Máy Nhảy, Bọ Khiên | Pháo Tán Xạ | (5, 9) Găng Điện | Cắt đuôi bầy bọ trong mê cung | 80 / 10 | 3 |
| 3. Sân gai | (1, 5) → (11, 1) | Bọ Chạy ×2, Vua Gai | Cung Ánh Trăng | (5, 9) Song Tia | Hạ Vua Gai và đội hộ vệ | 120 / 10 | 4 |
| 4. Trục truyền | (1, 1) → (11, 1) | Tháp Bắn ×2, Bọ Chạy ×2 | Pháo Bọt | (10, 5) Pháo Tán Xạ | Mở cổng và hạ các tháp bắn | 100 / 15 | 5 |
| 5. Xưởng rèn | (1, 5) → (11, 1) | Bọ Chạy, Tháp Bắn, Hạt Nổ, Bọ Khiên, Máy Nhảy | Găng Điện | (10, 9) Pháo Bọt | Bật hai công tắc và dọn xưởng | 120 / 15 | 6 |
| 6. Buồng áp suất | (1, 9) → (11, 1) | Bọ Chạy, Lò Hơi, Tháp Bắn | Trượng Sương | (11, 9) Cung Ánh Trăng | Mở khóa buồng và hạ Lò Hơi | 180 / 15 | 7 |
| 7. Cầu gió | (1, 5) → (11, 1) | Máy Nhảy, Tháp Bắn, Bọ Chạy tinh anh, Hạt Nổ, Bọ Khiên | Phi Tiêu Quay | (1, 9) Trượng Sương | Băng qua cầu và hạ bọ tinh anh | 140 / 20 | 8 |
| 8. Tháp chòm sao | (1, 9) → (6, 1) | Tháp Bắn ×2, Bọ Chạy, Máy Nhảy, Bọ Chạy tinh anh, Hạt Nổ | Cung Ánh Trăng | (11, 1) Phi Tiêu Quay | Dọn sạch hai nhánh tháp | 160 / 20 | 9 |
| 9. Đỉnh trời | (5, 9) → (6, 1) | Chúa Bão, Máy Nhảy, Bọ Khiên | Pháo Bọt | (1, 1) Trượng Sương | Đánh bại ba giai đoạn của Chúa Bão | 240 / 20 | Phá đảo |

## Trang phục và dữ liệu lưu

Qua cả chín màn lần đầu được tổng cộng 1.200 xu, vừa đủ mua tám bộ trang phục. Mỗi nhân vật có bộ Xưởng Máy giá 120 xu và Thành Phố Trên Mây giá 180 xu. Xem trước tại **Cửa hàng**, đổi bộ đã mua tại **Tủ đồ**. Mọi trang phục chỉ thay đổi hình ảnh.

Game lưu nhân vật và phím trong `vuon-bum:v1`, lưu xu, kỷ lục, số trận thắng, quyền sở hữu và trang phục đang mặc trong `vuon-bum:campaign:v1` của localStorage. Màn tiếp theo mở dựa trên các màn đã thắng. Lưu tiến trình sau khi hoàn thành màn, không lưu dở trận. **Cách chơi → Xóa tiến trình** yêu cầu xác nhận và giữ lại thiết lập phím. Xóa dữ liệu trang, dùng cửa sổ riêng tư hoặc chặn lưu trữ có thể làm mất tiến trình.

## Phát triển và kiểm thử

Chạy từ thư mục chứa `package.json`. Chỉ cần cài thư viện nếu phát triển, kiểm thử hoặc tạo lại `dist/`.

```sh
npm ci
npm run dev
```

Sau khi sửa mã, tạo lại bản phát hành để kiểm tra offline. Bộ kiểm thử trình duyệt tự phục vụ bản build ở cổng 4289. Có thể thay bước cài Chromium bằng `$env:CHROME_CHANNEL = "chrome"` trong PowerShell nếu đã có Chrome.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e -- --workers=1
```

- `tests/*.test.ts` kiểm tra va chạm, lối đi, AI, kỹ năng, vũ khí, tạm dừng, năng lượng, kết quả và dữ liệu lưu.
- `tests/campaign.spec.ts` chạy qua chín màn offline bằng sự kiện phím và chuột với đồng hồ mô phỏng, đối chiếu HUD, phần thưởng và mở khóa qua các lần tải lại.
- `tests/game.spec.ts` và `tests/tour.spec.ts` kiểm tra chiến thắng Đấu Bom, sáu sân, đổi phím, mua và trang bị, xóa tiến trình, bắn và nạp đạn. Kiểm thử cửa hàng riêng cấp sẵn 1.200 xu. Kiểm thử chiến dịch tự kiếm xu từ đầu.
- `src/core/skills.ts` chứa thông số năng lượng và kỹ năng. `src/core/maps.ts` chứa sáu bản đồ. `src/adventure/catalog.ts` chứa vũ khí, quái và cân bằng chiến đấu. `src/progress.ts` chứa giá bán và luật lưu.
- `src/engine.ts` điều khiển Phaser và đồng hồ 60 bước/giây. `src/render/`, `src/garden.ts` và `src/heroes.ts` vẽ cảnh, hiệu ứng và nhân vật. `src/main.ts`, `src/controls.ts`, `src/collection.ts`, `src/screens.ts` và `src/hud.ts` xử lý màn hình và thao tác.
- `scripts/precache.mjs` và `scripts/worker.js` lưu tài nguyên offline theo phiên bản. Có thể phục vụ nguyên `dist/` qua HTTPS hoặc localhost.

Xem [nguồn minh họa và prompt](ART.md). Hình ảnh nằm tại `public/art/` và `public/garden/`. Phông Baloo 2 và Nunito được đóng gói từ Fontsource. Giấy phép phông chữ, Phaser và EventEmitter3 nằm trong `public/licenses/`.
