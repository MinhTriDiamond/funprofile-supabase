# RTMP trên 4 giờ: triển khai đang thực hiện

Quang Vũ đã xác nhận Telegram và đồng ý triển khai. Nhánh `fix/quangvu-long-rtmp-archive`.

## Kết quả rà soát

- Cloudflare giới hạn xuất MP4 của bản ghi live trên 4 giờ; HLS/DASH vẫn được ghi và phát. Nguồn: https://developers.cloudflare.com/stream/viewing-videos/download-videos/.
- `archiveReplayService.deferLongLiveMp4` hiện chỉ trì hoãn 24 giờ với trạng thái `awaiting_hls_recovery`; chưa có tiến trình tự remux HLS.
- Công cụ `rtmp-recovery-upload` chỉ nhận capability cho đúng một replay, có hạn sử dụng và giới hạn dung lượng; không tự publish hoặc xóa nguồn. Không mở rộng thành endpoint không xác thực.
- Ca phục hồi ngày 28/11 đã thành công, nhưng các script nằm trong backup nội bộ, gắn cứng UID và không phải worker tự động. Hồ sơ: `docs/long-rtmp-replay-2026-11-28/`.
- Giới hạn 240 phút theo đồng hồ ứng dụng không bảo đảm bản ghi Cloudflare dưới 4 giờ: OBS có thể kết nối trước khi bấm phát trực tiếp.

## Thành phần chuẩn bị trong nhánh

`scripts/ops/long-rtmp/remux.py`: xử lý HLS đã tải đầy đủ xuống một thư mục riêng. Kiểm ENDLIST, từ chối đường dẫn từ xa/ngoài thư mục, kiểm các phần dữ liệu, remux H264/AAC không encode lại, kiểm thời lượng và giải mã toàn bộ. Ghi SHA256 và bằng chứng nguồn vào `decode-proof.json`. Không ghi đè đầu ra cũ. Kiểm fingerprint trước/sau để phát hiện nguồn thay đổi. Công cụ này chưa có scheduler, downloader hoặc upload tự động.

```sh
python3 scripts/ops/long-rtmp/test_remux.py
python3 scripts/ops/long-rtmp/remux.py /path/to/staging --audio audio-local.m3u8
```

## Kiến trúc cần hoàn tất trước khi bật tự động

1. Edge nhận diện đúng live > 4 giờ, tạo công việc HLS duy nhất cho replay/Stream UID. VOD upload thường đi luồng MP4 hiện có.
2. Worker FFmpeg chạy trên máy chủ nền liên tục. Claim bằng lease có heartbeat, một công việc tại một thời điểm; lease hết hạn có thể tiếp tục. Dùng credential riêng, không cấp service role cho worker.
3. Edge chỉ cấp manifest của UID đã xác minh: session đã kết thúc, đúng owner, replay chưa xóa. Downloader chỉ nhận HTTPS từ miền Stream đã cho phép, kiểm cả redirect và URI con; ghim playlist đã ENDLIST, tải có retry, ghi file tạm rồi rename, lưu SHA256 để tiếp tục an toàn.
4. Remux và giải mã toàn bộ bằng công cụ trên. Upload multipart vào key riêng gắn replay/UID; lưu receipt và fingerprint để tránh tiếp tục nhầm nguồn.
5. Máy chủ kiểm R2 HEAD/Range, toàn bộ checksum và thời lượng. Callback phải ràng buộc lease, UID, owner và phiên bản nguồn. Chỉ sau đó đổi đúng bài feed hiện tại sang R2 bằng transaction có điều kiện.
6. Đọc lại bài và kiểm phát từ R2; chỉ khi đạt mới cho luồng xóa Stream hiện có chạy. Thất bại giữ nguồn và cảnh báo vận hành, không gửi thông báo “mất bản ghi”. Không áp dụng chính sách dọn orphan 24 giờ cho nguồn còn được tham chiếu.
7. Canary một bản dài (UID người dùng cung cấp: `b1879fadb05334c45cc65945499713aa`) sau khi đọc lại trạng thái production, sao lưu và xác minh chưa được xử lý. Test mất mạng, restart worker, callback lặp, nguồn thay đổi, session còn live, khác owner và lỗi R2 trước khi mở rộng.

## Phụ thuộc chưa xác định

Cần xác định VPS/máy chủ chạy FFmpeg thường trực. Máy local có FFmpeg và chạy được fixture; điều này không chứng minh có worker production 24/7. Đã hỏi Coordinator về hạ tầng hiện có; chưa tạo dịch vụ tính phí, chưa thay đổi cron/database/Edge production, chưa chuyển hoặc xóa video canary. Không báo đã hoàn tất tự động hóa khi các bước trên chưa triển khai và kiểm chứng.

Không cần RTMP relay để phục hồi HLS sau live. Relay kèm ghi song song là giai đoạn dự phòng riêng, cần chốt chi phí, dung lượng và ảnh hưởng đường phát trước khi triển khai.

## Khôi phục

Hiện nhánh chỉ bổ sung công cụ offline và tài liệu. Dừng công cụ, giữ thư mục staging; bỏ các file đầu ra mới nếu cần. Không có thay đổi production cần rollback. Khi triển khai queue/worker phải bổ sung snapshot và hướng dẫn rollback tương ứng trước khi chạy.
