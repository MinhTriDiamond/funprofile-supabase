/**
 * Danh sách thành viên LoveHUB từ sheet "Điểm danh Love House"
 * Ái Vân gửi 20:44 KL 31/12/2026. Chỉ các username này thấy/mở nhận
 * bao Nhóm LoveHUB. Không chứa mã ví.
 */
export const LOVEHUB_MEMBER_USERNAMES = [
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
  'angelkim',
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
  'votiphucoin3gyj',
] as const;

const LOVEHUB_MEMBER_SET = new Set<string>(LOVEHUB_MEMBER_USERNAMES);

export const normalizeLoveHubUsername = (value?: string | null) =>
  (value || '').trim().replace(/^@/, '').toLowerCase();

export const isLoveHubMember = (username?: string | null) =>
  LOVEHUB_MEMBER_SET.has(normalizeLoveHubUsername(username));
