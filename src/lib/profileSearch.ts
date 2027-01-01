/**
 * Tìm user không phụ thuộc dấu tiếng Việt, khoảng trắng hay gạch dưới.
 * Ví dụ: yeuthuong = yêu thương = yeu thuong = yeu_thuong.
 */

export const normalizeSearchText = (value: string | null | undefined): string =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

export const normalizeSearchCompact = (value: string | null | undefined): string =>
  normalizeSearchText(value).replace(/[^a-z0-9]/g, '');

export const searchTokens = (query: string): string[] =>
  normalizeSearchText(query).split(/[^a-z0-9]+/).filter(Boolean);

const escapeLike = (value: string): string => value.replace(/[%_\\]/g, '\\$&');

/**
 * Điều kiện OR để lấy ứng viên từ Supabase. Database chưa có cột tên
 * không dấu, nên lấy rộng theo username/token rồi lọc + xếp hạng ở client
 * bằng normalizeSearchCompact (xem rankProfileSearchResults).
 */
export function buildProfileSearchOr(
  query: string,
  fields: string[] = ['username', 'username_normalized', 'display_name', 'full_name'],
): string {
  const compact = normalizeSearchCompact(query);
  const tokens = searchTokens(query);
  const original = escapeLike(query.trim().replace(/[,()]/g, ' '));
  const patterns = new Set<string>();

  if (compact) patterns.add(compact);
  if (tokens.length > 1) patterns.add(tokens.join('%'));
  // Token đủ dài giúp lấy ứng viên khi tên hiển thị có dấu/gạch dưới,
  // ví dụ "ví sinh hoạt yêu thương" -> sinh/hoat/yeu/thuong.
  tokens.filter((token) => token.length >= 3).forEach((token) => patterns.add(token));

  const filters: string[] = [];
  for (const field of fields) {
    for (const pattern of patterns) filters.push(`${field}.ilike.%${pattern}%`);
    if (original && (field === 'display_name' || field === 'full_name')) {
      filters.push(`${field}.ilike.%${original}%`);
    }
  }
  return filters.join(',');
}

export function profileSearchScore(
  fields: Array<string | null | undefined>,
  query: string,
): number {
  const compactQuery = normalizeSearchCompact(query);
  if (!compactQuery) return 0;
  const tokens = searchTokens(query);
  const compactFields = fields.map(normalizeSearchCompact).filter(Boolean);
  const combined = compactFields.join(' ');

  let score = 0;
  if (compactFields.some((field) => field === compactQuery)) score += 100;
  if (compactFields.some((field) => field.startsWith(compactQuery))) score += 60;
  if (compactFields.some((field) => field.includes(compactQuery))) score += 50;
  if (combined.includes(compactQuery)) score += 40;

  const matchedTokens = tokens.filter((token) => combined.includes(token)).length;
  if (tokens.length > 0 && matchedTokens === tokens.length) score += 30;
  score += matchedTokens * 2;
  return score;
}

export function profileMatchesSearch(
  fields: Array<string | null | undefined>,
  query: string,
): boolean {
  const compactQuery = normalizeSearchCompact(query);
  if (!compactQuery) return true;
  const tokens = searchTokens(query);
  const combined = fields.map(normalizeSearchCompact).filter(Boolean).join(' ');
  return combined.includes(compactQuery)
    || (tokens.length > 1 && tokens.every((token) => combined.includes(token)));
}

export function rankProfileSearchResults<T>(
  rows: T[],
  query: string,
  getFields: (row: T) => Array<string | null | undefined>,
  limit?: number,
): T[] {
  const ranked = rows
    .map((row, index) => ({ row, index, score: profileSearchScore(getFields(row), query) }))
    .filter(({ row }) => profileMatchesSearch(getFields(row), query))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ row }) => row);
  return typeof limit === 'number' ? ranked.slice(0, limit) : ranked;
}

/**
 * Các lượt lấy ứng viên theo độ chặt giảm dần. Chạy song song rồi gộp
 * khử trùng để tài khoản đích không bị đẩy khỏi limit bởi token phổ biến.
 */
export function buildProfileSearchOrSets(
  query: string,
  fields: string[] = ['username', 'username_normalized', 'display_name', 'full_name'],
): string[] {
  const compact = normalizeSearchCompact(query);
  const tokens = searchTokens(query);
  const original = escapeLike(query.trim().replace(/[,()]/g, ' '));
  const patternSets: string[][] = [];
  if (compact) patternSets.push([compact]);
  const pairs = tokens.slice(0, -1).map((token, i) => `${token}%${tokens[i + 1]}`);
  if (pairs.length) patternSets.push(pairs);
  const broad = tokens.filter((token) => token.length >= 3);
  if (broad.length) patternSets.push(broad);

  return patternSets.map((patterns, setIndex) => {
    const filters: string[] = [];
    for (const field of fields) {
      for (const pattern of patterns) filters.push(`${field}.ilike.%${pattern}%`);
      if (setIndex === patternSets.length - 1 && original && (field === 'display_name' || field === 'full_name')) {
        filters.push(`${field}.ilike.%${original}%`);
      }
    }
    return filters.join(',');
  });
}

export function mergeProfileSearchCandidates<T extends { id: string }>(groups: T[][]): T[] {
  const seen = new Set<string>();
  return groups.flat().filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
}

export type ProfileDisplayNameSource = {
  username?: string | null;
  username_normalized?: string | null;
  full_name?: string | null;
  display_name?: string | null;
  name?: string | null;
};

/**
 * Chỉ trả tên user thật sự đã đặt trong hồ sơ.
 *
 * Không dùng username, mã mặc nhiên, hậu tố ngẫu nhiên hoặc chuỗi số dài
 * làm tên hiển thị. Trả chuỗi rỗng để giao diện chỉ hiện @username.
 */
export function profileDisplayName(row: ProfileDisplayNameSource | null | undefined): string {
  if (!row) return '';
  const usernameKeys = [row.username, row.username_normalized]
    .map((value) => String(value ?? '').trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);

  for (const rawCandidate of [row.full_name, row.display_name, row.name]) {
    const candidate = String(rawCandidate ?? '').trim().replace(/\s+/g, ' ');
    if (!candidate) continue;

    if (!normalizeSearchCompact(candidate)) continue;
    if (usernameKeys.includes(candidate.replace(/^@/, '').toLowerCase())) continue;
    if (/^@/.test(candidate)) continue;
    if (/^wallet[_-]/i.test(candidate)) continue;
    if (/^0x[a-f0-9]{8,}$/i.test(candidate)) continue;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) continue;
    if (/^[\d\s._-]+$/.test(candidate)) continue;

    // Tên mặc nhiên thường là một token không dấu cách kèm hậu tố/mã số,
    // ví dụ nhatnam_ac59c0, chidung115599 hoặc luongminhnghia130882n4744.
    if (!/\s/.test(candidate) && (
      /_[a-z0-9]{4,}$/i.test(candidate)
      || /\d{4,}/.test(candidate)
      || /^[a-z0-9._-]{18,}$/i.test(candidate)
    )) continue;

    return candidate;
  }

  return '';
}
