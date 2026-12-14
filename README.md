# Piano 11 · MIDI thành MP3

**Dùng trực tiếp trên GitHub Pages.** Không cần Node.js, API, khóa truy cập, Git LFS hay máy chủ xử lý âm thanh. Mã, phông chữ và 4 bộ tiếng tạo nên 11 cấu hình đều nằm trong gói.

## Đưa lên GitHub

1. Giải nén ZIP. Tạo kho mới và tải **toàn bộ nội dung đã giải nén**, giữ cấu trúc thư mục; không tải nguyên ZIP. Tệp `index.html` phải nằm ngay ở gốc kho, cạnh `banks/`, `assets/`, `fonts/`, `vendor/` và `licenses/`. Nếu dùng giao diện web trên máy tính: **Add file → Upload files**, kéo thả các tệp và thư mục, rồi **Commit changes** vào `main`. Có thể tải từng nhóm nếu mạng yếu. Tổng cộng có **22 tệp .part**, không thiếu tệp nào.
2. Vào **Settings → Pages → Build and deployment → Source: Deploy from a branch → main → / (root) → Save**. Mở đường dẫn GitHub hiển thị khi triển khai xong. [Hướng dẫn GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. Chọn **Thử bài mẫu → Nghe thử**. Kiểm tra có tiếng, rồi bấm **Tải MP3**. Nếu muốn kiểm tra máy tính trước khi đưa lên mạng, chạy `python3 -m http.server 8000` trong thư mục đã giải nén, mở http://localhost:8000/ — đừng mở `index.html` bằng file:// vì có Web Worker và fetch.
4. Nếu người khác truy cập được Pages hoặc kho, họ có thể tải các tệp trong kho. Không đưa MIDI cá nhân hay bản render của bạn lên kho. Chỉ chọn chúng trong web sau khi mở trang. Đây là gói **phi thương mại**; giữ nguyên bộ Nice-Steinway, tệp ghi nguồn và giấy phép, xem [chi tiết](banks/SOURCES.md).

## Cách dùng

- Chọn hoặc thả MIDI. Hỗ trợ Standard MIDI Files loại 0/1 với phân giải PPQ, tối đa 8 MiB, 256 track, 65.000 nốt và 15 phút sau đổi tốc độ. Trình phát biến mọi kênh, kể cả kênh trống, thành piano; không phải trình phát dàn nhạc General MIDI. Nốt ngoài 88 phím được dịch theo quãng tám về âm vực A0–C8.
- Chọn 1 trong 11 cấu hình. Mặc định **11 · Yamaha Disklavier Pro (Zenph/FreePats)**. Chỉ tải bộ tiếng đang dùng từ chính trang, rồi xử lý MIDI ngay trên máy. Lần đầu cần khoảng 13 MiB cho Zenph, 47 MiB cho Iowa, 94 MiB cho Salamander hoặc 205 MiB cho Nice. Nên dùng Wi-Fi và giữ trang mở. Bộ lớn và bài dài cần nhiều RAM. Nếu thiếu bộ nhớ, chọn Zenph hoặc rút ngắn bài. Khi phục vụ nhiều người, kiểm tra [giới hạn băng thông Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
- **Nghe thử** dựng MP3 rồi phát; **Xuất MP3** dựng mà không tự phát. **Tải MP3** lưu kết quả, không phải dựng lần hai. Khi bạn thay đổi cấu hình, trang tìm bản MP3 tương ứng vào lần nghe/xuất tiếp theo. Nếu không có, trang dựng bản mới. Dùng **Hủy** để dừng. **Đặt lại** khôi phục tất cả thông số và tiếng 11 nhưng giữ bài MIDI.
- Vang mặc định **+1,5 dB** trên đường wet so với mốc 0 dB của bộ phối này. Mức thấp nhất là tắt. Phần nâng cao có EQ, biến thiên lực/phách, tốc độ, dịch tông và mục tiêu LUFS. CC64 được chuyển thành độ ngân theo từng nốt, có nội suy cho mức pedal thấp; không có CC64 thì thêm đuôi nhẹ. Biến thiên nhỏ có thể tái lập; đặt về 0% để giữ lực và thời điểm gốc, cùng lực phím và tốc độ 100%.
- Mã hóa LAME MP3 stereo 48 kHz, 320 kbps CBR. Đo âm lượng có trọng số K và hai ngưỡng lọc trước mã hóa, nhắm −17,2 LUFS với giới hạn đỉnh mẫu −2,15 dBFS. Đỉnh thực và âm lượng sau mã hóa còn phụ thuộc bài. Đuôi vang dài khoảng 3–4,4 giây. Không cam kết trùng khớp các MP3 từ bản dựng ngoại tuyến cũ: đây là bộ phối web mới, dùng reverb thuật toán stereo, không dùng hai IR cũ, mô hình Dussek hoặc tệp cài đặt Python cũ. Bộ Zenph có 121 mẫu từ FreePats chứ không phải 166 FLAC theo bài cũ. Các tiếng 07–10 là bản chuyển thể trên mẫu Iowa.
- Không có API ngoài, theo dõi hay bộ thu MIDI trên máy chủ. Chỉ truy cập website ngoài khi bạn chủ động mở các liên kết ghi nguồn. Các yêu cầu HTTP của trình duyệt tới GitHub Pages vẫn có thể được dịch vụ lưu nhật ký.
- Muốn thay đổi cấu hình mặc định lâu dài: sửa bảng `controls` và giá trị `instrument` trong `studio.js`; thông số theo từng tiếng nằm ở `presets.js`. `engine.js` xử lý âm thanh. Các thư viện bên thứ ba và giấy phép được ghi trong [credits.html](credits.html).


## Bản cập nhật bộ nhớ trên máy

Giải nén và chép đè sáu tệp của bản cập nhật vào đúng gốc trang Piano 11 cũ. Giữ nguyên các thư mục và tệp còn lại, đặc biệt là `banks/`. Không đăng riêng bản cập nhật thành một trang mới.

- Lần đầu mỗi bộ tiếng vẫn phải tải. Trước khi lưu hoặc sử dụng bản lưu, trang so dung lượng và SHA-256 với `banks/manifest.json`. Các tiếng dùng chung bộ mẫu sẽ dùng lại bộ đó. Bản cập nhật nhận diện các bộ mới theo mã SHA-256 nên không cần đổi tên tệp .part.
- Chọn lại cùng MIDI và đúng cấu hình rồi nhấn **Nghe thử** hay **Xuất MP3**. Nếu đã lưu MP3, trang dùng lại ngay, kể cả khi tên MIDI đã đổi. Nếu nội dung MIDI, bộ mẫu, phiên bản bộ dựng, tiếng đàn hay thông số thay đổi, trang dựng bản mới. Thông số và tệp MIDI không được tự mở lại. Giữ một bản MP3 tải xuống nếu bạn muốn lưu lâu dài.
- Mở **Bộ nhớ trên máy** để xem dung lượng, tắt lưu trên máy dùng chung, xóa riêng các MP3 hoặc xóa cả bộ tiếng và MP3. Hành động xóa chỉ tác động tới dữ liệu ứng dụng Piano 11 tại đường dẫn này, không xóa tệp đã tải về hay dữ liệu trình duyệt khác.
- Trang lưu trong IndexedDB của trình duyệt hiện tại, không gửi MIDI hoặc MP3 lên máy chủ. Mọi trang cùng nguồn (tên miền, giao thức, cổng) có thể truy cập dữ liệu trình duyệt của nguồn đó; đây không phải kho lưu riêng được mã hóa. Không lưu trên máy công cộng. Chỉ dùng cùng trình duyệt, hồ sơ và địa chỉ gốc. Cần kết nối để truy cập trang và danh mục bộ tiếng; đây không phải chế độ ngoại tuyến hoàn toàn.
- Tối đa bốn bộ tiếng (384 MiB) và 48 MP3 (128 MiB), ưu tiên bản dùng gần đây. Trình duyệt có thể xóa hoặc chặn lưu, nhất là chế độ riêng tư hoặc khi đầy ổ. Nếu không lưu được, bản nhạc vẫn có thể dựng và tải xuống. Nếu tự thay đổi thuật toán/mã hóa trong tương lai, tăng `RENDER_VERSION` trong `engine.js` và cập nhật số phiên bản URL của các tệp mã đã đổi.
