# Thêm Cha và Bé Ly vào đầu danh sách LoveHUB lì xì

## 01/01/2027 - Angel Muse theo chỉ đạo trực tiếp của Trí

- Trí chỉ đạo lúc 01:31-01:32 MYT 01/01/2027: thêm Cha @father và Bé Ly @camlyd vào đầu danh sách Nhóm LoveHUB tính năng Bao lì xì, thêm thẳng vào main. Ghi nhận ngoại lệ chờ Bước 1, tin bổ sung Bước 7 gửi sau khi xong.
- Phạm vi: src/lib/loveHubMembers.ts, src/lib/luckyEnvelopeReal.ts, src/pages/LuckyEnvelopePage.tsx, supabase/functions/_shared/luckyEnvelope.ts. Danh sách thành 37 thành viên, father và camlyd ở đầu, thứ tự còn lại giữ nguyên, giới hạn bao nhóm tối đa 37.
- Rollback: revert commit này và triển khai lại Edge Function liên quan.
- Trạng thái: đang thực hiện, kết quả kiểm chứng production và Edge Function ghi bổ sung sau.
