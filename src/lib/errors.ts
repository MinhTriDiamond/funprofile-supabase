/**
 * AppError — Standardized error handling for FUN Profile
 *
 * Usage:
 *   throw new AppError('NOT_FOUND', 'Post not found');
 *   catch (err) { if (err instanceof AppError) ... }
 */

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'DUPLICATE'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'WALLET_ERROR'
  | 'REWARD_LOCKED'
  | 'ACCOUNT_LIMITED'
  | 'BANNED'
  | 'INTERNAL';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly userMessage: string;
  readonly statusCode: number;

  constructor(code: ErrorCode, userMessage: string, options?: { cause?: unknown; statusCode?: number }) {
    super(userMessage);
    this.name = 'AppError';
    this.code = code;
    this.userMessage = userMessage;
    this.statusCode = options?.statusCode ?? ERROR_STATUS_MAP[code] ?? 500;
  }
}

const ERROR_STATUS_MAP: Partial<Record<ErrorCode, number>> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 400,
  DUPLICATE: 409,
  RATE_LIMITED: 429,
  NETWORK: 503,
  TIMEOUT: 408,
  INTERNAL: 500,
};

/**
 * Extract a user-friendly message from any error shape.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof AppError) return error.userMessage;
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Đã xảy ra lỗi không xác định';
}

/**
 * describeBackendError — chuẩn hoá lỗi từ Data API (PostgrestError) / RPC /
 * edge function thành thông báo tiếng Việt rõ ràng cho admin.
 *
 * LƯU Ý: PostgrestError KHÔNG phải instance của `Error`, nên `err instanceof Error`
 * sẽ bỏ sót và làm mất toàn bộ message/code/details/hint.
 */
export function describeBackendError(error: unknown, fallback = 'Không thể thực hiện hành động'): string {
  if (error instanceof AppError) return error.userMessage;
  if (typeof error === 'string' && error.trim()) return error;

  const e = (error ?? {}) as Record<string, unknown>;
  const code = typeof e.code === 'string' ? e.code : '';
  const raw = [e.message, e.details, e.hint, e.error_description]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' — ');
  const lower = `${code} ${raw}`.toLowerCase();

  if (code === '42501' || lower.includes('permission denied') || lower.includes('row-level security')) {
    return 'Tài khoản của bạn chưa có quyền admin trên hệ thống (hoặc phiên đăng nhập đã hết hạn). Hãy đăng nhập lại rồi thử lại.';
  }
  if (code === 'PGRST116' || lower.includes('0 rows')) {
    return 'Không tìm thấy hoặc không có quyền cập nhật user này.';
  }
  if (lower.includes('user not found or not banned')) {
    return 'User này hiện không bị cấm.';
  }
  if (lower.includes('only admins')) {
    return 'Chỉ admin mới thực hiện được hành động này.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Không kết nối được tới máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }

  if (raw) return code ? `${raw} (mã lỗi ${code})` : raw;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}


/**
 * Standard edge function error response shape.
 */
export interface EdgeErrorResponse {
  error: string;
  code?: ErrorCode;
}

/**
 * Standard edge function success response shape.
 */
export interface EdgeSuccessResponse<T = unknown> {
  success: true;
  data?: T;
}

export type EdgeResponse<T = unknown> = EdgeSuccessResponse<T> | EdgeErrorResponse;


/**
 * Đọc lỗi thật trong body của Edge Function.
 * Supabase JS chỉ cho message chung "Edge Function returned a non-2xx
 * status code"; lỗi tiếng Việt nằm trong error.context (Response).
 */
export async function describeEdgeFunctionError(
  error: unknown,
  fallback = 'Máy chủ chưa thực hiện được hành động',
): Promise<string> {
  const e = (error ?? {}) as Record<string, any>;
  const context = e.context;
  const status = typeof context?.status === 'number' ? context.status : undefined;
  try {
    const response = typeof context?.clone === 'function' ? context.clone() : context;
    if (response && typeof response.json === 'function') {
      const payload = await response.json();
      const failed = payload?.deletionResults
        ? Object.entries(payload.deletionResults)
            .filter(([, v]) => String(v).startsWith('Error'))
            .map(([k, v]) => `${k}: ${v}`)
            .join('; ')
        : '';
      const detail = [payload?.error, payload?.details, failed]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .join(' — ');
      if (detail) return status ? `${detail} (mã ${status})` : detail;
    }
  } catch { /* thử đọc text bên dưới */ }
  try {
    const response = typeof context?.clone === 'function' ? context.clone() : context;
    if (response && typeof response.text === 'function') {
      const text = (await response.text()).trim();
      if (text && !text.startsWith('<')) return status ? `${text} (mã ${status})` : text;
    }
  } catch { /* dùng fallback bên dưới */ }
  if (status === 401) return 'Phiên đăng nhập đã hết hạn hoặc chưa hợp lệ. Hãy đăng nhập lại rồi thử lại. (mã 401)';
  if (status === 403) return 'Tài khoản hiện tại chưa có quyền admin để thực hiện hành động này. (mã 403)';
  if (status === 404) return 'Chưa tìm thấy hàm xử lý trên máy chủ. Cần admin/bé Trí triển khai lại Edge Function. (mã 404)';
  const described = describeBackendError(error, fallback);
  if (/non-2xx/i.test(described)) {
    return status
      ? `Máy chủ trả lỗi ${status} nhưng không gửi chi tiết. Chưa xác nhận hành động đã thành công.`
      : 'Máy chủ trả lỗi nhưng không gửi chi tiết. Chưa xác nhận hành động đã thành công.';
  }
  return described;
}
