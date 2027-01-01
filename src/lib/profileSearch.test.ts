import { describe, expect, it } from 'vitest';
import { profileDisplayName } from './profileSearch';

describe('profileDisplayName', () => {
  it('shows a real name the user set', () => {
    expect(profileDisplayName({
      username: 'angelhuynhthuy',
      full_name: 'Huỳnh Thu Thủy',
    })).toBe('Huỳnh Thu Thủy');
  });

  it('does not use username or default generated names as a display name', () => {
    expect(profileDisplayName({
      username: 'luongminhnghia130882n4744',
      full_name: 'luongminhnghia130882n4744',
    })).toBe('');
    expect(profileDisplayName({
      username: 'liam',
      display_name: 'liam',
    })).toBe('');
    expect(profileDisplayName({
      username: 'nhatnam',
      full_name: 'nhatnam_ac59c0',
    })).toBe('');
    expect(profileDisplayName({
      username: 'chidung115599',
      full_name: 'chidung115599',
    })).toBe('');
  });

  it('falls through a default full_name to a real display_name', () => {
    expect(profileDisplayName({
      username: 'nhatnam',
      full_name: 'nhatnam_ac59c0',
      display_name: 'Nhật Nam',
    })).toBe('Nhật Nam');
  });
});
