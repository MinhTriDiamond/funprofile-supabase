# Angel AI gửi câu hỏi báo lỗi — 15/12/2026

Nhánh `fix/quang-vu-angel-ai-chat-error`, base `b49f38f`.

## Nguyên nhân được xác minh

- Source angel-chat production v99 trùng repo; hardcode upstream `ssjoetiitctqzapymtzl.supabase.co/functions/v1/angel-chat`.
- Curl không phân giải được hostname này. DNS Google trả Status3/NXDOMAIN (không phải lỗi API key trên trình duyệt). Fetch lỗi rơi vào catch trả500 “An unexpected error occurred”, đúng thông báo Cha gửi.
- Site công khai angel.fun.rich hiện dùng `zghvgxwdpsapvuvvdgjl.supabase.co`. Helper angelEndpoint của site ghép /functions/v1/angel-chat. Endpoint mới OPTIONS200; api-key-status trả401/missing_x_api_key khi không gửi key. Tài liệu API công khai xác nhận header x-api-key nhưng ví dụ hostname vẫn còn cũ.
- Không dùng API key thật hoặc gửi câu hỏi có phí trong các probe này. Chưa chứng minh key hiện tại còn hợp lệ sau migration; cần một câu hỏi thực tế từ user sau rollout.
- Client xóa ô nhập ngay và gỡ câu hỏi khỏi history khi lỗi, khiến user mất câu hỏi. Client cũng từng gắn nhãn API key cho lỗi đăng nhập và đọc SSE lỗi/empty không đầy đủ.

## Bản sửa

- Proxy mặc định tới backend Angel AI hiện tại; có override server-only ANGEL_AI_ENDPOINT (HTTPS, không credentials/query). Giữ ANGEL_AI_API_KEY ở server, giữ cùng nhà cung cấp Angel AI, không fallback sang AI khác.
- requireUser/shared admin helper; giữ kiểm tra ban/rate10 mỗi60giây, fail-closed nếu không kiểm tra được. Validate input trước khi gọi upstream; giữ payload message + messages để tương thích.
- Timeout upstream45giây, hỗ trợ cancel. Không retry tự động để tránh hai lượt AI. Tách lỗi provider credential (502) khỏi JWT người dùng (401), giới hạn/quota/network/HTML/empty được trả code/thông báo kiểm soát. Chỉ log code/request_id; không log prompt, key hay body lỗi provider.
- JSON answer được chuyển thành SSE; SSE giữ stream. Client đọc UTF8/CRLF/data không có space/EOF, DONE/error events, hủy reader. Chặn double submit, bỏ callback muộn sau clear/cancel/unmount, timeout60giây.
- Chỉ JWT phiên user dùng làm Bearer, public key dùng header apikey; không giả public key thành JWT user. Gửi thất bại khi chưa có câu trả lời sẽ trả false để widget khôi phục ô nhập, không ghi đè draft mới. Bảo vệ Enter khi IME đang gõ tiếng Việt, giới hạn4000 ký tự.
- Không sửa create-post/pplp dù các function đó cũng có hostname cũ (ngoài scope); không thay DB, secrets hoặc Bitcoin.

## Kiểm chứng

- 12 tests frontend/client đạt: authenticated send, SSE, giữ câu hỏi, guest, single-flight, clear/cancel, error/empty stream, timeout, widget restore/draft/IME.
- 7 Deno proxy tests đạt: current endpoint/header contract, JSON/SSE, DNS lỗi, provider status mapping, HTML/error envelope, input và URL invalid. Mock fetch, không gọi AI thật.
- tsgo phạm vi source/test + widget/dependencies đạt; Deno check angel-chat đạt; git diff --check đạt.
- Chưa test end-to-end câu trả lời thật vì không lấy JWT hội thoại/tài khoản riêng hoặc API key ra ngoài server. Không tuyên bố chat production đã hoạt động chỉ dựa trên OPTIONS.

## Triển khai backend và rollback

Project hiện tại theo quy trình điều phối/config: `tljfqavndndfsvtazibe` (ref bht... trong tài liệu cũ đã lỗi thời).

Backup source live trước sửa: `/private/tmp/angel-chat-backup-20261215/supabase/functions/angel-chat/index.ts`, SHA256 `57fa147fddc0949b6b119e254e60c829efa93ec12b7547561d7bad81549f3e46`; trùng base main nên Git base cũng là nguồn khôi phục bền vững. Không sao lưu hoặc đưa secret vào repo.

Trước deploy: kiểm tra lại version/source tránh ghi đè người khác; chỉ deploy angel-chat, giữ verify_jwt=false vì handler tự requireUser. Không rotate key. Backend này giữ contract message/SSE nên tương thích client hiện tại; có thể triển khai riêng để khôi phục kết nối trước khi frontend merge. Ghi kết quả thực tế vào phần sau; chưa có kết quả nghĩa là chưa deploy.

```
supabase functions deploy angel-chat --project-ref tljfqavndndfsvtazibe --no-verify-jwt
```

Kiểm tra sau deploy: version tăng; OPTIONS/CORS, POST không JWT vẫn401. Câu hỏi user đã đăng nhập là bước xác minh thật. Nếu key không hợp lệ, cần đội Angel AI xác minh key qua kênh bảo mật; không yêu cầu user dán key vào chat.

Rollback: deploy lại backup bằng `--workdir /private/tmp/angel-chat-backup-20261215 --no-verify-jwt`; frontend PR revert. Rollback backend trở về host cũ NXDOMAIN nên chỉ dùng nếu phát sinh regression, không được coi là phục hồi dịch vụ. Không có migration hoặc dữ liệu phải sửa.

## Kết quả rollout 15/12/2026

- Cha duyệt merge và cập nhật backend trong chat. PR #233 đã squash merge thành `ef284c29037c99c335de24d2f7bcc526de8de99d`.
- Trước deploy tải lại source production vào `/private/tmp/angel-chat-predeploy-20261215`: v99 ACTIVE, SHA256 vẫn `57fa147fddc0949b6b119e254e60c829efa93ec12b7547561d7bad81549f3e46`, không có thay đổi đồng thời.
- Đã chạy lệnh deploy nêu trên, chỉ function `angel-chat` trên project `tljfqavndndfsvtazibe`; kết quả v100 ACTIVE. Không thay secrets/database.
- Smoke test production: OPTIONS200; POST `{}` không JWT trả401/UNAUTHORIZED với thông báo đăng nhập lại. Không gọi model trả phí, chưa xác minh key bằng câu hỏi đăng nhập thật.
- Frontend production đang được Cloudflare build từ commit merge; bổ sung trạng thái cuối khi xác nhận xong.
- Cloudflare production SUCCESS: https://dd9652af.funprofile-supabase.pages.dev ; fun.rich và deployment cùng entry `/assets/index-ByRBe6D_.js`, xác nhận giao diện mới đã lên. Python local thiếu CA nên probe chuyển sang curl xác minh TLS bình thường, không tắt kiểm tra chứng chỉ.
