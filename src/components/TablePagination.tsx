import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const PAGE_SIZE_OPTIONS = [10, 25, 50];

export function useTablePagination<T>(items: T[], initialPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));

  useEffect(() => {
    setPage(1);
  }, [items]);

  useEffect(() => {
    setPage((current) => Math.min(current, pageCount));
  }, [pageCount]);

  const pageItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  );

  return {
    page,
    setPage,
    pageSize,
    setPageSize: (nextPageSize: number) => {
      setPageSize(nextPageSize);
      setPage(1);
    },
    pageCount,
    pageItems,
    totalCount: items.length,
    startItem: items.length === 0 ? 0 : (page - 1) * pageSize + 1,
    endItem: Math.min(page * pageSize, items.length),
  };
}

interface TablePaginationProps {
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
  startItem: number;
  endItem: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  page,
  pageCount,
  pageSize,
  totalCount,
  startItem,
  endItem,
  onPageChange,
  onPageSizeChange,
}) => {
  if (totalCount === 0) return null;

  return (
    <div className="flex flex-col gap-2 border-t border-[#e4e9f2] bg-[#fafbfd] px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center justify-between gap-3 sm:justify-start">
        <span className="font-mono-num">
          Menampilkan {startItem}–{endItem} dari {totalCount}
        </span>
        <label className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="sr-only">Baris per halaman</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="min-h-[32px] rounded-md border border-[#d6deeb] bg-white px-2 text-xs text-slate-700"
            aria-label="Baris per halaman"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size} / halaman
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#d6deeb] bg-white px-2.5 font-semibold text-[#0f2147] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Sebelumnya
        </button>
        <span className="whitespace-nowrap font-mono-num">
          Halaman {page} / {pageCount}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#d6deeb] bg-white px-2.5 font-semibold text-[#0f2147] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Berikutnya
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
