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
