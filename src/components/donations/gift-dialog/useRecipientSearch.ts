/**
 * SR-2: Gift Dialog — Recipient Search Hook
 * Extracted from UnifiedGiftSendDialog to eliminate God Component.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useDebounce } from '@/hooks/useDebounce';
import { toast } from 'sonner';
import logger from '@/lib/logger';
import type { ResolvedRecipient } from './types';
import { canonicalizeLoveHubProfileRow, isWrongAngelHuuKietAccount } from '@/lib/loveHubMembers';
import { isGiftEligibleProfile } from '@/lib/giftEligibility';

function resolveWalletAddress(profile: Record<string, unknown>): string | null {
  return (profile.public_wallet_address || profile.external_wallet_address || profile.wallet_address) as string | null;
}

function mapProfileToRecipient(input: Record<string, unknown>): ResolvedRecipient {
  const p = (canonicalizeLoveHubProfileRow(input as any) || input) as Record<string, unknown>;
  return {
    id: p.id as string,
    username: p.username as string,
    displayName: (p.full_name as string) || (p.display_name as string) || null,
    avatarUrl: p.avatar_url as string | null,
    walletAddress: resolveWalletAddress(p),
    btcAddress: (p.btc_address as string) || null,
    hasVerifiedWallet: !!(p.public_wallet_address || p.external_wallet_address),
  };
}

interface UseRecipientSearchParams {
  isOpen: boolean;
  isPresetMode: boolean;
  senderUserId: string | null;
  allowExternal?: boolean;
}

export function useRecipientSearch({ isOpen, isPresetMode, senderUserId, allowExternal = false }: UseRecipientSearchParams) {
  const [searchTab, setSearchTab] = useState<'username' | 'address' | 'bulk'>('username');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ResolvedRecipient[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [resolvedRecipients, setResolvedRecipients] = useState<ResolvedRecipient[]>([]);

  const searchVersion = useRef(0);
  const debouncedQuery = useDebounce(searchQuery, 300);

  const performSearch = useCallback(async (query: string, tab: 'username' | 'address') => {
    const version = ++searchVersion.current;
    if (!query.trim()) { setSearchResults([]); setSearchError(''); setIsSearching(false); return; }
    setSearchResults([]);
    setIsSearching(true);
    setSearchError('');
    try {
      const selectFields = 'id, username, username_normalized, full_name, display_name, avatar_url, wallet_address, public_wallet_address, external_wallet_address, btc_address, is_banned, account_status, signup_method, reward_locked';
      if (tab === 'username') {
        const cleanQuery = query.replace(/^@/, '').toLowerCase().trim();
        if (cleanQuery.length < 2) { setSearchResults([]); setIsSearching(false); return; }
        const { data, error } = await supabase
          .from('profiles')
          .select(selectFields)
          .or(`username_normalized.ilike.%${cleanQuery}%,full_name.ilike.%${cleanQuery}%`)
          .limit(20);
        if (version !== searchVersion.current) return;
        if (error) throw error;
        const visible = (data || []).filter((p: any) => !isWrongAngelHuuKietAccount(p.id) && isGiftEligibleProfile(p));
        if (visible.length > 0) {
          setSearchResults(visible.map((p) => mapProfileToRecipient(p as unknown as Record<string, unknown>)));
        } else {
          setSearchResults([]);
          setSearchError('Không tìm thấy người dùng');
        }
      } else {
        const addr = query.trim();
        if (!/^0x[a-fA-F0-9]{40}$/.test(addr) || /^0x0{40}$/i.test(addr)) {
          setSearchResults([]);
          if (addr.length > 3) setSearchError('Địa chỉ ví không hợp lệ');
          setIsSearching(false);
          return;
        }
        const { data, error } = await supabase
          .from('profiles')
          .select(selectFields)
          .or(`wallet_address.ilike.${addr},public_wallet_address.ilike.${addr},external_wallet_address.ilike.${addr}`)
          .limit(1);
        if (version !== searchVersion.current) return;
        if (error) throw error;
        if (data?.some((p: any) => isWrongAngelHuuKietAccount(p.id) || !isGiftEligibleProfile(p))) {
          setSearchResults([]);
          setSearchError('Tài khoản này chưa đăng ký/hoàn tất nên chưa nhận quà qua hồ sơ được ạ.');
        } else if (data && data.length > 0) {
          setSearchResults(data.map((p) => ({ ...mapProfileToRecipient(p as unknown as Record<string, unknown>), walletAddress: addr.toLowerCase() })));
        } else {
          setSearchResults([]);
          if (allowExternal && !/^0x0{40}$/i.test(addr)) {
            const walletAddress = addr.toLowerCase();
            setSearchResults([{ id: `external:${walletAddress}`, username: '', displayName: 'Ví ngoài FUN.Rich', avatarUrl: null, walletAddress, isExternal: true }]);
          } else setSearchError('Không tìm thấy FUN username cho địa chỉ này.');
        }
      }
    } catch (err) {
      if (version !== searchVersion.current) return;
      logger.error('[GIFT] Search error:', err);
      setSearchError('Lỗi khi tìm kiếm');
    } finally {
      if (version === searchVersion.current) setIsSearching(false);
    }
  }, [allowExternal]);

  useEffect(() => {
    if (!isOpen || isPresetMode) return;
    if (searchTab === 'bulk') { setSearchResults([]); setSearchError(''); return; }
    void performSearch(debouncedQuery, searchTab);
    return () => { ++searchVersion.current; };
  }, [debouncedQuery, searchTab, isOpen, isPresetMode, performSearch]);

  const handleSelectRecipient = useCallback((recipient: ResolvedRecipient) => {
    if (isWrongAngelHuuKietAccount(recipient.id)) { toast.error('Tài khoản này đã bị chặn tặng quà.'); return; }
    if (resolvedRecipients.some(r => r.id === recipient.id)) {
      toast.info(`@${recipient.username} đã được chọn rồi`);
      return;
    }
    if (recipient.id === senderUserId) {
      toast.error('Không thể tặng quà cho chính mình');
      return;
    }
    setResolvedRecipients(prev => [...prev, recipient]);
    setSearchQuery('');
    setSearchResults([]);
  }, [resolvedRecipients, senderUserId]);

  const handleRemoveRecipient = useCallback((recipientId: string) => {
    setResolvedRecipients(prev => prev.filter(r => r.id !== recipientId));
  }, []);

  const handleBulkAdd = useCallback((recipients: ResolvedRecipient[]) => {
    if (recipients.length === 0) return;
    setResolvedRecipients(prev => {
      const existingIds = new Set(prev.map(r => r.id));
      const toAdd = recipients.filter(r => !existingIds.has(r.id) && r.id !== senderUserId && !isWrongAngelHuuKietAccount(r.id));
      if (toAdd.length === 0) {
        toast.info('Tất cả người nhận đã có trong danh sách');
        return prev;
      }
      toast.success(`Đã thêm ${toAdd.length} người nhận`);
      return [...prev, ...toAdd];
    });
  }, [senderUserId]);

  const handleClearAll = useCallback(() => {
    setResolvedRecipients([]);
    setSearchQuery('');
    setSearchResults([]);
    setSearchError('');
  }, []);

  const handleChangeTab = useCallback((tab: 'username' | 'address' | 'bulk') => {
    setSearchTab(tab);
    setSearchQuery('');
    setSearchResults([]);
    setSearchError('');
  }, []);

  const resetSearch = useCallback(() => {
    setSearchTab('username');
    setSearchQuery('');
    setSearchResults([]);
    setSearchError('');
    setResolvedRecipients([]);
  }, []);

  return {
    searchTab,
    searchQuery,
    searchResults,
    isSearching,
    searchError,
    resolvedRecipients,
    setSearchQuery: (value: string) => { ++searchVersion.current; setSearchQuery(value); setSearchResults([]); },
    handleChangeTab,
    handleSelectRecipient,
    handleRemoveRecipient,
    handleBulkAdd,
    handleClearAll,
    resetSearch,
  };
}
