/**
 * BTC feature — mở lại ngày 11/12/2026 (vòng #18, mailbox #18).
 *
 * Trước đây đóng băng từ 03/09/2026 theo quyết định của Cha
 * (`BTC_NEW_TX_DISABLED = true` ⇒ ĐÓNG mọi luồng TẠO giao dịch BTC mới).
 * Vòng #18 mở lại sau khi đã vá xác minh phía server trong `record-donation` /
 * `manual-create-donation` (tự kiểm tra txid/số tiền/địa chỉ qua mempool.space).
 *
 * KHÔNG ảnh hưởng lịch sử BTC cũ: mọi giao dịch đã ghi vẫn hiển thị công khai
 * đầy đủ theo chính sách 31/08/2026. Không ẩn/xoá bất kỳ dòng nào.
 */
export const BTC_NEW_TX_DISABLED = false;

export const BTC_MAINTENANCE_MESSAGE = 'Tính năng đang bảo trì';

export const BTC_MAINTENANCE_DETAIL =
  'Tính năng gửi/tặng BTC đang bảo trì. Lịch sử giao dịch BTC cũ vẫn xem được đầy đủ.';
