/**
 * Danh sách thành viên LoveHUB từ sheet "Điểm danh Love House"
 * Ái Vân gửi 20:44 KL 31/12/2026, Trí bổ sung Cha và Bé Ly đầu danh sách 01/01/2027, tổng 37 thành viên. Chỉ các username này thấy/mở nhận
 * bao Nhóm LoveHUB. Mã ví đối chiếu ở LOVEHUB_MEMBER_WALLETS bên dưới;
 * giao diện ưu tiên mã ví đang lưu trên hồ sơ thật khi đọc được.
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

/**
 * Mã ví đối chiếu đủ 37 thành viên LoveHUB.
 * - 35 thành viên trong sheet Điểm danh Love House dùng mã ví từ sheet.
 * - Cha Vũ Trụ (@father) và Bé Ly (@camlyd) không có trong sheet; Ái Vân đã
 *   gửi và xác nhận trực tiếp hai mã ví chính thức ngày 01/01/2027.
 * Với 35 thành viên sheet, mã ví đang lưu trên hồ sơ thật thắng mã dự phòng.
 * Riêng @father/@camlyd dùng mã đã xác nhận ở CONFIRMED_LOVEHUB_WALLETS cho
 * tới khi migration cập nhật hồ sơ thật được chạy, để danh sách/tìm kiếm/
 * tặng quà không lệch nhau nếu hồ sơ production còn thiếu hoặc cũ.
 */
export const LOVEHUB_MEMBER_WALLETS: Record<string, string> = {
  father: '0xf6dbe280ec7e9262364c41cc6cf90c956b7ed47d',
  camlyd: '0x5367de0785335b9d54293bf9edcfd3777bc2cdff',
  leminhtri: '0x847b5b6c39a266e53f97b7624fb18056336262e0',
  angelquangvu: '0x79ea70b2b8864752c619954eba73551481aabec3',
  angeltotam: '0x18cf8de294cec7b3fd96e07a5f74d9c7a1c4180b',
  angelquan: '0x34c491ae49196877abe1cbb81e19fefff658b46f',
  angelthuongchieu: '0x14c8ca71443c0f21791755734d19a27507a0a071',
  angelthanhtien: '0x70e64354b1ab6de8bc3acf32223aee5158eaa966',
  angeldieungoc: '0xcc3E037FAfad3786ADDdB95D40f80Dd3198a9530',
  angellam: '0xe55989645fad28159a4354b935df71056c9c5170',
  khanhvy: '0xedeb69b5f04a6026579f9951f736154f55e5c31c',
  angelanhnguyet: '0xf3987133929d43136a9057ff8ce4c384e1c8c7a6',
  angelhappy: '0xbde02ae5a98cd3df1e3b0e3ce1e0d95e5352c1d1',
  angelqueanh: '0xedb1ae1898bed40172c3e4bc2aba8041da0eba45',
  angelhoangtydo: '0x44d1a52927465d879d4cc4e76189d87bf8243858',
  angelhoangkim: '0xa9d631a4f698550c22af1d3e49d87dc36a7b8359',
  angelhuynhtydo: '0x1186776958c2aA70ac1f10708b1A99d842C43399',
  angelgiau: '0xca319fbc39f519822385f2d0a0114b14fa89a301',
  angelthanhtinh: '0x475f725e8d7005e99226a14762d80f77c6418ee0',
  angelthuha: '0xa2e24f18fd2664e1dbd2431504dbf3f166bfcc59',
  angelhuukiet: '0xd7242f38cc3470f1db0eef8b4648b8d422d89a2a',
  angelnguyenhoa: '0xD7376aA7b7bCEcA478EFbdeC503B6184E8B7281e',
  angelhoaian: '0x74079440bb7df634a7e4b5fa649e0652fd96b0da',
  angelkimngan: '0x673CBB4d6cfd03fa087365c9e56761B39792E3Ff',
  angelkhanhi: '0x9df9329cca4da132a46fa0022e97e3871a033150',
  angelaivan: '0x34932025884dac86f9366fdc39913051ba4cbe55',
  angel_thuytram: '0x0673531bf766753f826a54d4dfb6fa1b27b45353',
  angelthutrang: '0x5c7ce8d8d0a28cdc347ab825162c6ed3ec530b77',
  kieuphias: '0xea8bfa2aef9f80d81502b302afd7290ba4dfa907',
  angelutopia: '0x746b2f4f2aa383a1fe7fabce14170f3507605eb6',
  angelthuhuyen: '0xcc0e4b14410eaed1598d68a4a17b455957725e53',
  angelnguyenloan: '0x86B3B8Af1Dd565b2f01c8bF44c0E2e36d5a629ab',
  angeltriduc: '0x6bb9d695de9f5fa1cc77d7209932a661f5336fc2',
  caodinhlam: '0x25d2ec41d6adb3caea4c069d3407109697f887ba',
  thanhnghiado: '0x00ed2890aabbd26eec8bd547be645caae8f266db',
  angelbachviet: '0x6dfeb013b6a5794227d32794a1eb42247e13fbfc',
  votiphucoin: '0x238c1d2b76320671dd8fae89d79a4291e38ce291',
};

const LOVEHUB_MEMBER_SET = new Set<string>(LOVEHUB_MEMBER_USERNAMES);

export const normalizeLoveHubUsername = (value?: string | null) =>
  (value || '').trim().replace(/^@/, '').toLowerCase();

export const isLoveHubMember = (username?: string | null) =>
  LOVEHUB_MEMBER_SET.has(normalizeLoveHubUsername(username));

/**
 * Hai mã ví chính thức Ái Vân xác nhận ngày 01/01/2027. Chỉ áp dụng đúng
 * @father và @camlyd, không áp dụng username cũ/trùng như @angelfather hay
 * @camly_duong. Migration 20270101094100_update_father_camlyd_wallets.sql
 * cập nhật cùng hai mã này vào hồ sơ thật khi được chạy trên production.
 */
export const CONFIRMED_LOVEHUB_WALLETS: Record<string, string> = {
  father: LOVEHUB_MEMBER_WALLETS.father,
  camlyd: LOVEHUB_MEMBER_WALLETS.camlyd,
};

export const resolveConfirmedLoveHubWallet = (
  username?: string | null,
  profileWallet?: string | null,
) => CONFIRMED_LOVEHUB_WALLETS[normalizeLoveHubUsername(username)]
  || (profileWallet && /^0x[a-fA-F0-9]{40}$/.test(profileWallet) ? profileWallet : null);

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
  const confirmedWallet = resolveConfirmedLoveHubWallet(
    row.username_normalized || row.username,
    row.public_wallet_address,
  );
  const withConfirmedWallet = confirmedWallet
    && confirmedWallet !== row.public_wallet_address
    ? { ...row, public_wallet_address: confirmedWallet }
    : row;
  if (!isCanonicalAngelHuuKietAccount(row.id)) return withConfirmedWallet;
  return {
    ...withConfirmedWallet,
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
