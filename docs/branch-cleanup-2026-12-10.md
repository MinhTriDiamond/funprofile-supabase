# Kiểm kê và dọn nhánh — 10/12/2026

Main đối chiếu: `7f6064158a51aa807a7d507eefe5f2d4ac0eb736`. Cha đã gửi thông báo Telegram và yêu cầu dọn nhánh.

Chỉ xóa remote khi head SHA khớp PR đã merge vào main và merge commit thuộc lịch sử main; local có thể xóa khi toàn bộ commit đã thuộc main. Giữ mọi PR mở và nhánh chưa xác minh. Xóa remote dùng lease theo SHA để tránh xóa nhánh vừa được cập nhật.

| Phạm vi | Nhánh | SHA trước dọn | Quyết định | Bằng chứng |
|---|---|---|---|---|
| local | `docs/quangvu-rtmp-recovery-release` | `ee90acaf87c850b59bebd95f5e86e3e83239e729` | delete | PR merged #66; đúng head SHA, merge commit thuộc main |
| local | `docs/quangvu-rtmp-stream-cleanup-audit` | `94a22ac6054d5b42b991981691ba50dd9b4761e5` | delete | toàn bộ commit là ancestor của main |
| local | `fix/quangvu-long-rtmp-archive` | `e0f2673cafa836bd3e33dbe8de59bc11d3b288f8` | keep | PR mở #116 |
| local | `fix/quangvu-rtmp-replay-source-recovery` | `34e17c1c055519788a9afee7ed9d68d4eaee5966` | delete | PR merged #65; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-auto-backfill-fix` | `a462710e3dda59144a20d3bab52c1baa845c5c98` | delete | PR merged #70; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-auto-backfill-fix-close` | `d23abb43872feebaf0e81fc3166cb08fe1d7f05a` | delete | PR merged #72; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-camly-min-16` | `26e5f8edf837e93dcd59205b772f986b59fe53df` | delete | PR merged #130; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-camly-min-16-close` | `6c2164e531d273cee6d62374c1730e8cba69d930` | delete | PR merged #132; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-close-17` | `8117e84ce0899ac9b83d19bb5a44003a0117517d` | delete | PR merged #168; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-default-lang-17` | `29b6e217fc17a52bac5b9a52d09395a2345a8247` | delete | PR merged #166; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-external-backfill` | `356b2f7a672473d6c75cca14dceddfbc194045b4` | delete | PR merged #120; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-external-backfill-close` | `d895f794f08b71428528f6f762c50d4583488fb4` | delete | PR merged #123; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-hide-25-btc` | `7dfcd9bc1878ebeef1fd69a70da588adc6ea696b` | delete | PR merged #63; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-hide-25-btc-close` | `22e75a22a8b43de509e01f13beb07974bb435457` | delete | PR merged #64; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-live-events-retention-15d` | `ff8947a03e849bfc79ebb02621dbe063fd85709a` | delete | PR merged #68; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-live-events-retention-15d-close` | `f8a293a2049d9e4d0cd80de718bee8a581e032fc` | delete | PR merged #69; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-pr29-boot-close` | `cdadeb41263e45a394e9c9841cc95befb96ff4a9` | delete | PR merged #128; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-pr29-boot-rootcause` | `72973543b8afe8cd8affc1d4f920477b06bd8cd6` | delete | PR merged #125; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-scanner-external-recording` | `6f9b8a8f24fae1b0edef85da0366182544fcc4f5` | delete | PR merged #60; đúng head SHA, merge commit thuộc main |
| remote | `docs/tri-scanner-external-recording-close` | `de08c4813dfd966426c8205ac00d4238781a23fb` | delete | PR merged #62; đúng head SHA, merge commit thuộc main |
| remote | `feat/aivan-stories-9-o` | `a854ccd161d11633bf282527e6e7c096bc8b5224` | keep | PR mở #51 |
| remote | `feat/aivan-them-4-bai-fath-uni-marquee` | `8cb273d0743a55a2287e52baf47b05739a938d77` | keep | PR mở #45 |
| remote | `feat/tri-donation-verification-flow` | `338340dfd2c82a23ac38812731b86e4160b26a15` | keep | chưa chứng minh đã merge |
| remote | `feat/tri-scanner-external-recording` | `262f2c57ce1a8d0a9a76b56b7ef4dd44d82855b1` | delete | PR merged #61; đúng head SHA, merge commit thuộc main |
| remote | `feat/van-signup-device-guard` | `fdd4467beebb65fb7f89bf7bf8d8030d7aa59204` | keep | chưa chứng minh đã merge |
| remote | `fix/aivan-gift-mobile-connect` | `45c0857b2c7c2d99394c47cbe46ccce4fcbd0c08` | delete | PR merged #119; đúng head SHA, merge commit thuộc main |
| remote | `fix/aivan-profile-cover-overlap` | `2f526609ee2d7a7c9d12f5d822ef144ea0caa32e` | keep | PR mở #176 |
| remote | `fix/camly-min-send-1` | `7f284d8bdd4832373512453e6dd7d5df2a78a36e` | delete | PR merged #131; đúng head SHA, merge commit thuộc main |
| remote | `fix/default-language-en` | `6fe128b7583802370d0ec5299784eb799c87176e` | delete | PR merged #167; đúng head SHA, merge commit thuộc main |
| remote | `fix/pr29-frontend-boot-rootcause` | `da67a277c65eb25c5940db17c5e7e302b5bcda9d` | delete | PR merged #126; đúng head SHA, merge commit thuộc main |
| remote | `fix/quangvu-long-rtmp-archive` | `e0f2673cafa836bd3e33dbe8de59bc11d3b288f8` | keep | PR mở #116 |
| remote | `fix/tri-auto-backfill-onconflict` | `830886bede816fb6bd757bfc1435235403142e26` | delete | PR merged #71; đúng head SHA, merge commit thuộc main |
| remote | `fix/tri-external-backfill` | `1e84ed6b4f6aac05827524e8d7f518573ff46e79` | delete | PR merged #121; đúng head SHA, merge commit thuộc main |
| remote | `fix/van-signup-guard-rebase` | `c9faf8e85857aeadcca503f1183ac58114388613` | delete | PR merged #122; đúng head SHA, merge commit thuộc main |
| remote | `hotfix/revert-pr29-frontend-boot` | `e415415dafe21a84dcd6dde96e80353d7c805fc9` | delete | PR merged #124; đúng head SHA, merge commit thuộc main |
| remote | `hotfix/revert-pr29-frontend-boot-2` | `cd401920b44c3a47ff784332035038a595bc2bd9` | delete | PR merged #127; đúng head SHA, merge commit thuộc main |

4 remote-tracking đã prune vì GitHub đã xóa: `docs/quang-vu-wallet-balance-result`, `docs/quang-vu-wallet-checking-result`, `fix/quang-vu-wallet-balance-refresh`, `fix/quang-vu-wallet-checking-stuck`.

Khôi phục: dùng SHA trong bảng để tạo lại nhánh. Trước khi xóa sẽ tạo bundle local `/private/tmp/fun-branches-before-cleanup-2026-12-10.bundle`; bundle chưa được đưa lên GitHub và không cam kết tồn tại lâu trong thư mục tạm. Có thể phục hồi từ bundle bằng `git fetch <bundle> <ref-trong-bảng>:refs/heads/<tên-nhánh>`, sau đó push nếu cần. Không thay đổi code, database, lịch sử main hay đóng PR đang mở.

## Kết quả

Đã tạo và verify bundle trước khi xóa. Đã xóa thành công 26 nhánh remote bằng atomic push kèm lease SHA và 3 nhánh local theo bảng. 4 PR mở #45, #51, #116, #176 vẫn giữ nguyên; hai remote chưa xác minh là `feat/tri-donation-verification-flow` và `feat/van-signup-device-guard` vẫn còn. Local còn main, nhánh PR #116 và nhánh hồ sơ này. Remote còn main và 6 nhánh công việc (chưa tính nhánh hồ sơ). Không cần test/build runtime vì chỉ dọn refs và thêm tài liệu.
