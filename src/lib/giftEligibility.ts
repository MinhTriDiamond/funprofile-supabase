import {
  isCanonicalAngelHuuKietAccount,
  isLoveHubMemberIdentity,
  isWrongAngelHuuKietAccount,
} from '@/lib/loveHubMembers';

export const GIFT_REGISTRATION_REQUIRED_MESSAGE =
  'Hãy đăng ký/hoàn tất tài khoản trước khi nhận quà';

export type GiftEligibilityProfile = {
  id?: string | null;
  username?: string | null;
  username_normalized?: string | null;
  full_name?: string | null;
  display_name?: string | null;
  name?: string | null;
  avatar_url?: string | null;
  avatarUrl?: string | null;
  is_banned?: boolean | null;
  account_status?: string | null;
  signup_method?: string | null;
  reward_locked?: boolean | null;
  gift_eligible?: boolean | null;
};

const TEMP_WALLET_USERNAME = /^wallet_0x[0-9a-f]{16}$/i;

const clean = (value?: string | null) => (value || '').trim();

/**
 * Nguồn sự thật ở giao diện cho việc một hồ sơ có được nhận quà qua fun.rich
 * hay không.
 *
 * - Tài khoản nhầm ví đuôi 089 và tài khoản bị cấm luôn bị chặn.
 * - 37 LoveHUB (gồm Bé Gấu thật, @father, @camlyd) luôn được nhận, kể cả khi
 *   dữ liệu trạng thái của họ lệch.
 * - Khi máy chủ đã có cột gift_eligible, dùng đúng cột đó.
 * - Khi đọc được trạng thái thật của chính user, hồ sơ limited/reward_locked
 *   hoặc đăng ký bằng ví nhưng chưa active/unlocked là chưa hoàn tất.
 * - Trước khi migration gift_eligible chạy, chỉ dùng dấu hiệu hồ sơ tạm rất
 *   hẹp (username wallet_0x… và chưa có tên/hình) để ẩn khỏi chọn người nhận.
 *   Username dạng ví một mình không đủ kết luận: người thật đã active vẫn
 *   được nhận dù chưa đổi username.
 */
export function isGiftEligibleProfile(
  profile?: GiftEligibilityProfile | null,
): boolean {
  if (!profile?.id) return false;
  if (isWrongAngelHuuKietAccount(profile.id)) return false;
  if (profile.is_banned) return false;
  if (
    isCanonicalAngelHuuKietAccount(profile.id)
    || isLoveHubMemberIdentity(profile.username, profile.id)
    || isLoveHubMemberIdentity(profile.username_normalized, profile.id)
  ) {
    return true;
  }

  if (typeof profile.gift_eligible === 'boolean') {
    return profile.gift_eligible;
  }

  const hasAccountStatus = clean(profile.account_status).length > 0;
  const hasSignupMethod = clean(profile.signup_method).length > 0;
  const hasRewardLock = typeof profile.reward_locked === 'boolean';
  if (hasAccountStatus || hasSignupMethod || hasRewardLock) {
    if (profile.account_status === 'limited') return false;
    if (profile.reward_locked === true) return false;
    if (
      profile.signup_method === 'wallet'
      && !(profile.account_status === 'active' && profile.reward_locked === false)
    ) {
      return false;
    }
    return profile.account_status === 'active' || !hasAccountStatus;
  }

  const username = clean(profile.username_normalized || profile.username);
  const displayName = clean(profile.full_name || profile.display_name || profile.name);
  const hasRealName = displayName.length > 0
    && displayName.toLowerCase() !== username.toLowerCase();
  const hasAvatar = clean(profile.avatar_url || profile.avatarUrl).length > 0;
  if (TEMP_WALLET_USERNAME.test(username) && !hasRealName && !hasAvatar) {
    return false;
  }
  return true;
}

export const isGiftRegistrationIncomplete = (
  profile?: GiftEligibilityProfile | null,
) => !isGiftEligibleProfile(profile);

/**
 * Đọc public_profiles kèm gift_eligible khi migration đã chạy; nếu production
 * chưa có cột này thì tự quay về các cột cũ để trang không sập. Phần chặn
 * thật phía máy chủ vẫn là trigger/Edge Function, fallback này chỉ giúp giao
 * diện ẩn hồ sơ tạm rõ ràng trong lúc chờ migration.
 */
export async function selectPublicProfilesWithGiftEligibility<T>(
  buildQuery: (fields: string) => PromiseLike<{ data: T; error: any }>,
  fields: string,
): Promise<{ data: T; error: any }> {
  const fieldsWithEligibility = fields.includes('gift_eligible')
    ? fields
    : `${fields},gift_eligible`;
  const first = await buildQuery(fieldsWithEligibility);
  const message = String(first.error?.message || first.error?.details || '');
  const missingColumn = first.error
    && (first.error.code === '42703'
      || first.error.code === 'PGRST204'
      || /gift_eligible/i.test(message));
  if (!missingColumn) return first;
  return buildQuery(fields);
}
