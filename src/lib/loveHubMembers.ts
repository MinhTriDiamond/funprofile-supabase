/**
 * Danh sách thành viên LoveHUB từ sheet "Điểm danh Love House"
 * Ái Vân gửi 20:44 KL 31/12/2026, Trí bổ sung Cha và Bé Ly đầu danh sách 01/01/2027, tổng 37 thành viên. Chỉ các username này thấy/mở nhận
 * bao Nhóm LoveHUB. Không chứa mã ví.
 */
export const LOVEHUB_MEMBER_USERNAMES = [
  'father',
  'camlyd',
  'leminhtri',
  'angelquangvu',
  'angeltotam',
  'angelquan',
  'angelthuongchieu',
  'angelthanhtien',
  'angeldieungoc',
  'angellam',
  'khanhvy',
  'angelanhnguyet',
  'angelhappy',
  'angelqueanh',
  'angelhoangtydo',
  'angelhoangkim',
  'angelhuynhtydo',
  'angelgiau',
  'angelthanhtinh',
  'angelthuha',
  'angelhuukiet',
  'angelnguyenhoa',
  'angelhoaian',
  'angelkimngan',
  'angelkhanhi',
  'angelaivan',
  'angel_thuytram',
  'angelthutrang',
  'kieuphias',
  'angelutopia',
  'angelthuhuyen',
  'angelnguyenloan',
  'angeltriduc',
  'caodinhlam',
  'thanhnghiado',
  'angelbachviet',
  'votiphucoin',
] as const;

/** Tên hiển thị đúng sheet Điểm danh Love House, khớp từng username (Ái Vân chốt 01/01/2027). */
export const LOVEHUB_MEMBER_NAMES: Record<string, string> = {
  father: 'Cha Vũ Trụ',
  camlyd: 'Bé Ly',
  leminhtri: 'Minh Trí',
  angelquangvu: 'Quang Vũ',
  angeltotam: 'Tố Tâm',
  angelquan: 'Minh Quân',
  angelthuongchieu: 'Thượng Chiêu',
  angelthanhtien: 'Thanh Tiên',
  angeldieungoc: 'Diệu Ngọc',
  angellam: 'Ngọc Lắm',
  khanhvy: 'Bé Khánh Vy',
  angelanhnguyet: 'Ánh Nguyệt',
  angelhappy: 'Bé Happy',
  angelqueanh: 'Quế Anh',
  angelhoangtydo: 'Hoàng Tỷ Đô',
  angelhoangkim: 'Cô Kim',
  angelhuynhtydo: 'Bé Ruby',
  angelgiau: 'Ngọc Giàu',
  angelthanhtinh: 'Thành Tính',
  angelthuha: 'Thu Hà',
  angelhuukiet: 'Bé Gấu',
  angelnguyenhoa: 'Nguyễn Hoa',
  angelhoaian: 'Hoài An',
  angelkimngan: 'Kim Ngân',
  angelkhanhi: 'Khả Nhi',
  angelaivan: 'Ái Vân',
  angel_thuytram: 'Thùy Trâm',
  angelthutrang: 'Thu Trang',
  kieuphias: 'Kiều Phi',
  angelutopia: 'Utopia Thuỳ',
  angelthuhuyen: 'Thu Huyền',
  angelnguyenloan: 'Bé Loan',
  angeltriduc: 'Trí Đức',
  caodinhlam: 'Cao Lâm',
  thanhnghiado: 'Thanh Nghĩa',
  angelbachviet: 'Bách Việt',
  votiphucoin: 'Ôn Võ',
};

const LOVEHUB_MEMBER_SET = new Set<string>(LOVEHUB_MEMBER_USERNAMES);

export const normalizeLoveHubUsername = (value?: string | null) =>
  (value || '').trim().replace(/^@/, '').toLowerCase();

export const isLoveHubMember = (username?: string | null) =>
  LOVEHUB_MEMBER_SET.has(normalizeLoveHubUsername(username));

/**
 * Bé Gấu trong sheet Điểm danh Love House là tài khoản cũ
 * wallet_d7242f38lw2k (Kiet Nguyen Huu), ví 0xd724…d89a2a, có avatar/bìa.
 * Username angelhuukiet hiện đang gắn nhầm một tài khoản mới tạo 30/12/2026,
 * không tên/avatar và ví khác. Giữ ánh xạ an toàn ở giao diện/quyền LoveHUB
 * cho tới khi dữ liệu username trong database được sửa gốc.
 */
export const ANGEL_HUU_KIET_CANONICAL = {
  username: 'angelhuukiet',
  userId: '018c6aa1-a3ba-4bbd-b07c-1c1d6146b740',
  storedUsername: 'wallet_d7242f38lw2k',
  displayName: 'Bé Gấu',
  walletAddress: '0xd7242f38cc3470f1db0eef8b4648b8d422d89a2a',
  wrongUserId: 'ce0b52c6-cd6f-4978-9ab7-6d36562bb49a',
  wrongStoredUsername: 'wallet_0x7cc137d9b3facdbe',
} as const;

export const isWrongAngelHuuKietAccount = (userId?: string | null) =>
  userId === ANGEL_HUU_KIET_CANONICAL.wrongUserId;

export const isCanonicalAngelHuuKietAccount = (userId?: string | null) =>
  userId === ANGEL_HUU_KIET_CANONICAL.userId;

export const resolveCanonicalProfileUserId = (username?: string | null) =>
  normalizeLoveHubUsername(username) === ANGEL_HUU_KIET_CANONICAL.username
    ? ANGEL_HUU_KIET_CANONICAL.userId
    : null;

export const isLoveHubMemberIdentity = (
  username?: string | null,
  userId?: string | null,
) => {
  if (isWrongAngelHuuKietAccount(userId)) return false;
  if (isCanonicalAngelHuuKietAccount(userId)) return true;
  return isLoveHubMember(username);
};

export function canonicalizeLoveHubProfileRow<T extends Record<string, any>>(row: T): T | null {
  if (!row || isWrongAngelHuuKietAccount(row.id)) return null;
  if (!isCanonicalAngelHuuKietAccount(row.id)) return row;
  return {
    ...row,
    username: ANGEL_HUU_KIET_CANONICAL.username,
    username_normalized: ANGEL_HUU_KIET_CANONICAL.username,
    display_name: ANGEL_HUU_KIET_CANONICAL.displayName,
    public_wallet_address: row.public_wallet_address || ANGEL_HUU_KIET_CANONICAL.walletAddress,
  };
}

export const LOVEHUB_PROFILE_LOOKUP_USERNAMES = [
  ...LOVEHUB_MEMBER_USERNAMES,
  ANGEL_HUU_KIET_CANONICAL.storedUsername,
] as const;
