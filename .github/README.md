# Video Downloader Kuro

Bản tùy chỉnh cho Eagle của [ss-kuroz](https://github.com/ss-kuroz), phát triển từ [Eagle Video Downloader của fansanqiu](https://github.com/fansanqiu/eagle-video-downloader). Kuro dùng ID, biểu tượng và thiết lập riêng nên có thể cài cùng bản gốc. Giao diện giữ tiếng Anh và tiếng Trung của upstream.

## Cài đặt

Tải **Video Downloader Kuro.eagleplugin** từ [Releases](https://github.com/ss-kuroz/video-downloader-kuro/releases) và mở bằng Eagle. Làm theo hướng dẫn trong plugin để thiết lập FFmpeg và yt-dlp. Chỉ tải nội dung bạn có quyền lưu.

## Build từ mã nguồn

Dùng Git, Node.js và npm. Thực hiện trong PowerShell.

```powershell
git clone -b kuro https://github.com/ss-kuroz/video-downloader-kuro.git
Set-Location video-downloader-kuro
npm ci
npm test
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
