# Trạm Ôn Tập · GDQP & MIL1210

Web ôn tập bằng tiếng Việt, chạy trực tiếp trên máy hoặc trên GitHub Pages. Không cần cài thư viện, không cần tài khoản để học.

## Mở trên máy

Mở `index.html` bằng Edge, Chrome hoặc Firefox. Giữ các tệp còn lại và thư mục `sources` cạnh `index.html`.

Bản một tệp `On-tap-GDQP-Local.html` được cung cấp riêng: chỉ cần mở tệp đó, không cần giải nén hay chạy máy chủ. Các tài liệu gốc đã được nhúng trong bản này.

## Đưa lên GitHub Pages

1. Tạo một repository công khai trên GitHub, có thể đặt tên `gdqp-on-tap`.
2. Tải toàn bộ nội dung thư mục này vào gốc repository. `index.html` phải nằm ngay ở gốc, cùng `bank.js`, `core.js`, `app.js`, `styles.css`, `sw.js`, `icon.svg` và thư mục `sources`.
3. Vào **Settings → Pages**.
4. Trong **Source**, chọn **Deploy from a branch**. Chọn nhánh chứa các tệp, thường là `main`, và thư mục **/(root)**, rồi **Save**.
5. Khi GitHub triển khai xong, mở địa chỉ hiển thị trong phần Pages và gửi địa chỉ đó cho người khác.

Hướng dẫn chính thức: [Configuring a publishing source for your GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

GitHub Pages phục vụ nội dung công khai. Không tải tệp sao lưu tiến độ cá nhân lên repository.

## Nội dung

| Nguồn | Lượt câu gốc | Câu sau gộp trùng |
| --- | ---: | ---: |
| MIL1210 Ôn Tập & Thi Thử (120 Câu).html | 120 | 120 |
| quiz (1).html | 505 | 505 |
| FULL.pdf | 110 | 107 |
| Tổng | 735 | 732 |

- Giữ đủ 735 lượt câu hỏi bằng các tham chiếu nguồn; 3 câu trùng hoàn toàn trong PDF được gộp. Các câu gần giống về ý nhưng khác nội dung vẫn được giữ riêng.
- 47 câu chọn nhiều đáp án. Chỉ tính đúng khi chọn đủ và không chọn thừa.
- 33 câu có đáp án được nguồn đánh dấu chưa chắc chắn. Web giữ dấu này và mặc định không đưa vào thi thử.
- Đáp án PDF lấy từ phương án tô đỏ. Đáp án các tệp HTML lấy từ dữ liệu có sẵn. Chưa kiểm chứng đáp án độc lập.
- Thứ tự phương án có tham chiếu A/B/C hoặc vị trí tương đối được giữ khi đảo đáp án.
- `source-audit.json` ghi số lượng và các bộ đề đã nhập.

## Tính năng

- Chọn tài liệu, bộ đề, chủ đề và số câu.
- Luyện câu mới, câu sai, câu đã lưu và câu đến lịch nhắc lại.
- Thi thử với thời gian tùy chọn, giữ bài khi tải lại trang và tự nộp khi hết giờ.
- Tra cứu không dấu, đọc đáp án và mở tài liệu gốc.
- Ghi chú riêng theo câu, theo dõi tiến độ và lịch sử.
- Xuất / nhập tiến độ bằng JSON, ghép dữ liệu theo lần cập nhật mới hơn.

## Tiến độ & ngoại tuyến

Tiến độ nằm trong `localStorage` của trình duyệt. Hai trình duyệt, hai thiết bị hoặc bản local và bản GitHub có thể có dữ liệu riêng. Xuất / nhập tệp để chuyển tiến độ. Chế độ riêng tư hoặc việc xóa dữ liệu duyệt web có thể làm mất tiến độ.

Bản một tệp dùng hoàn toàn ngoại tuyến. Bản thư mục cũng mở trực tiếp không cần mạng. Khi chạy qua HTTPS trên GitHub Pages, web dùng service worker để giữ bản đã tải cho lần truy cập ngoại tuyến sau; lần đầu vẫn cần tải đầy đủ.

Một câu đúng hai lần liên tiếp được đánh dấu “đã vững”. Lịch nhắc lại sau câu đúng là 1, 3, 7, 14 rồi 30 ngày; trả lời sai hoặc xem đáp án sẽ đưa câu đó về ôn ngay. Đây là công cụ tự học theo đáp án nguồn, không phải kết quả thi chính thức.

## Cấu trúc

`index.html`, `styles.css`, `app.js`: giao diện. `bank.js`: dữ liệu. `core.js`: lọc, chấm và lưu tiến độ. `sw.js`: hỗ trợ ngoại tuyến qua HTTPS. `sources/`: ba tài liệu được cung cấp. Không dùng dịch vụ theo dõi hay thư viện tải qua mạng.

