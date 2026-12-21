/**
 * TransactionList — infinite scroll thuần (chưa virtualize, theo quyết định M5).
 */
import { useEffect, useRef } from 'react';
import { TransactionRow } from './TransactionRow';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import type { UnifiedTransactionRow } from './types';
import { useLanguage } from '@/i18n/LanguageContext';

interface Props {
  rows: UnifiedTransactionRow[];
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  loadMore: () => void;
  onRowClick: (row: UnifiedTransactionRow) => void;
  onCardClick?: (row: UnifiedTransactionRow) => void;
  emptyMessage?: string;
  error?: Error | null;
  onRetry?: () => void;
}

export function TransactionList({
  rows, isLoading, isFetchingNextPage, hasNextPage, loadMore, onRowClick, onCardClick, emptyMessage, error, onRetry,
}: Props) {
  const { language } = useLanguage();
  const vi = language === 'vi';
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasNextPage) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) loadMore();
    }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, loadMore]);

  if (isLoading && rows.length === 0) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
      </div>
    );
  }

  if (error && rows.length === 0) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">
        <div className="font-semibold">{vi ? 'Chưa tải được lịch sử giao dịch.' : 'Could not load transaction history.'}</div>
        <div className="mt-1 text-destructive/80">
          {error.message || (vi ? 'Máy chủ tạm thời chưa trả được dữ liệu. Vui lòng thử lại.' : 'The server could not return data right now. Please try again.')}
        </div>
        {onRetry ? (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
{vi ? 'Tải lại lịch sử' : 'Reload history'}
          </Button>
        ) : null}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        {emptyMessage ?? (vi ? 'Chưa có giao dịch nào khớp với bộ lọc.' : 'No transactions match the filters.')}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <TransactionRow
          key={`${r.source_table}:${r.source_id}:${r.direction}`}
          row={r}
          onClick={onRowClick}
          onCardClick={onCardClick ?? onRowClick}
        />
      ))}

      {hasNextPage && (
        <div ref={sentinelRef} className="flex justify-center py-4">
          <Button variant="outline" size="sm" disabled={isFetchingNextPage} onClick={loadMore}>
            {isFetchingNextPage ? (vi ? 'Đang tải…' : 'Loading…') : vi ? 'Tải thêm' : 'Load more'}
          </Button>
        </div>
      )}
    </div>
  );
}
