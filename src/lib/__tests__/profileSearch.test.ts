import { describe, expect, it } from 'vitest';
import {
  buildProfileSearchOr,
  normalizeSearchCompact,
  profileMatchesSearch,
  rankProfileSearchResults,
} from '../profileSearch';

const yeuThuong = {
  username: 'sinhhoat_yeuthuongthuankh',
  display_name: 'Ví sinh hoạt_yêu thươngthuankh',
  full_name: 'Ví sinh hoạt_yêu thươngthuankh',
};
const fields = (p: typeof yeuThuong) => [p.username, p.display_name, p.full_name];

describe('profileSearch', () => {
  it('chuẩn hóa dấu, khoảng trắng và gạch dưới', () => {
    expect(normalizeSearchCompact('Yêu Thương')).toBe('yeuthuong');
    expect(normalizeSearchCompact('yeu_thuong')).toBe('yeuthuong');
    expect(normalizeSearchCompact('Ý Cha')).toBe('ycha');
  });

  it.each([
    'yeuthuong',
    'yêu thương',
    'yeu thuong',
    'ví sinh hoạt yêu thương',
    'visinhhoatyeuthuong',
    'sinhhoat_yeuthuong',
  ])('tìm thấy ví sinh hoạt Yêu Thương với "%s"', (query) => {
    expect(profileMatchesSearch(fields(yeuThuong), query)).toBe(true);
    expect(rankProfileSearchResults([yeuThuong], query, fields)).toEqual([yeuThuong]);
  });

  it.each(['ycha', 'ý cha', 'y cha'])('tìm thấy tài khoản Ý Cha với "%s"', (query) => {
    const account = { username: 'lovehub_ycha', display_name: 'LoveHUB Ý Cha', full_name: null };
    expect(profileMatchesSearch([account.username, account.display_name, account.full_name], query)).toBe(true);
  });

  it('điều kiện Supabase lấy ứng viên theo username, tên hiển thị và họ tên', () => {
    const or = buildProfileSearchOr('yêu thương');
    expect(or).toContain('username.ilike.%yeuthuong%');
    expect(or).toContain('username_normalized.ilike.%yeuthuong%');
    expect(or).toContain('display_name.ilike.%yeu%thuong%');
    expect(or).toContain('full_name.ilike.%yêu thương%');
  });

  it('xếp kết quả khớp chặt lên trước', () => {
    const other = { username: 'yeuthuongabc', display_name: 'Yêu thương ABC', full_name: null };
    const exact = { username: 'yeuthuong', display_name: 'Yêu Thương', full_name: null };
    expect(rankProfileSearchResults([other, exact], 'yêu thương', fields as never)[0]).toBe(exact);
  });
});
