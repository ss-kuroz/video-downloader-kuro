# Video Downloader Kuro

Bản tùy chỉnh cho Eagle của [ss-kuroz](https://github.com/ss-kuroz), phát triển từ [Eagle Video Downloader của fansanqiu](https://github.com/fansanqiu/eagle-video-downloader). Kuro dùng ID, biểu tượng và thiết lập riêng nên có thể cài cùng bản gốc. Giao diện giữ tiếng Anh và tiếng Trung của upstream.

## Cài đặt

Tải **Video Downloader Kuro.eagleplugin** từ [Releases](https://github.com/ss-kuroz/video-downloader-kuro/releases) và mở bằng Eagle. Làm theo hướng dẫn trong plugin để thiết lập FFmpeg và yt-dlp. Chỉ tải nội dung bạn có quyền lưu.

## Tải lại mục có sẵn

Chọn một hoặc nhiều video có URL trong Eagle rồi mở **Plugins → Video Downloader Kuro** từ menu chuột phải hoặc thanh công cụ. Kuro tự tải lại video đã chọn. Nếu không có video phù hợp, Kuro mở bảng tải mới. Khi bảng ReDownload đang mở, bạn có thể chọn lại mục và bấm **Tải lại mục đã chọn**.

Kuro kiểm tra một khung hình bằng FFmpeg trước khi thay file. Từ bản 3.1.4, Kuro lưu mã băm của Title và Notes trên máy để phát hiện chỉnh sửa. Với mục cũ chưa có dữ liệu đối chiếu, Kuro hỏi nếu sắp ghi đè thông tin khác nguồn.

- **Giữ thông tin cũ** thay file và giữ nguyên Title, Notes.
- **Cập nhật theo link** thay file và cập nhật các trường có dữ liệu từ nguồn.
- **Bỏ qua** giữ nguyên cả file và thông tin rồi chuyển sang video tiếp theo.

Nút **Dừng** hủy phần còn lại của hàng đợi. Bảng lưu 100 kết quả gần nhất trên máy.

Với Instagram, Kuro giữ tiêu đề riêng nếu có. Khi nguồn chỉ trả về tên dạng “Video by …”, Kuro dùng dòng mô tả có nội dung đầu tiên. Nếu dòng này dài hơn 80 ký tự, Kuro ưu tiên câu đầu trọn ý hoặc rút gọn ở cuối từ và thêm dấu “…”. Notes giữ toàn bộ mô tả nhận được. Nếu thiếu mô tả hoặc chỉ có emoji, hashtag, tên tài khoản hay liên kết, Kuro dùng tài khoản, ngày đăng và mã bài khi có. Khi tải lại mà nguồn không có mô tả, Notes cũ được giữ nguyên.

Với Vimeo, khi yt-dlp không trả mô tả, Kuro lấy mô tả từ oEmbed của Vimeo và lưu đầy đủ vào Notes. Khi Vimeo không cung cấp mô tả, ReDownload giữ Notes cũ.

## Build từ mã nguồn

Dùng Git, Node.js và npm. Thực hiện trong PowerShell.

```powershell
git clone -b kuro https://github.com/ss-kuroz/video-downloader-kuro.git
Set-Location video-downloader-kuro
npm ci
npm test
node --test kuro/instagram.test.cjs kuro/vimeo.test.cjs
node kuro/build.cjs
```

Mở `dist/Video Downloader Kuro.eagleplugin` để cài. Thư mục `Plugin/` và gói ở thư mục gốc vẫn thuộc bản gốc. Các thay đổi riêng nằm trong `kuro/` và được áp dụng khi đóng gói.

## Nhận tính năng mới từ upstream

Khi đang ở nhánh `kuro` với thư mục làm việc sạch, chạy lệnh sau trong PowerShell.

```powershell
node kuro/update.cjs
```

Script lấy và merge `fansanqiu/eagle-video-downloader:master`, cài lại thư viện, kiểm thử và tạo gói mới. Nếu có xung đột, giải quyết rồi chạy lại. Chỉ mở gói sau khi build thành công. Eagle dùng cùng ID Kuro để cập nhật. Sau khi kiểm tra trong Eagle, chạy `git push origin kuro` để lưu bản đã merge lên fork. Việc cập nhật yt-dlp trong plugin chỉ cập nhật công cụ tải video.

Xem [hướng dẫn gốc](https://github.com/fansanqiu/eagle-video-downloader/blob/master/README.en.md) và [lịch sử thay đổi](https://github.com/fansanqiu/eagle-video-downloader/blob/master/CHANGELOG.md).
