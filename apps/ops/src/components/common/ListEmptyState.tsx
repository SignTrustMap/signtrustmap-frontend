interface ListEmptyStateProps {
  hasFilter?: boolean
  onReset?: () => void
  isEn?: boolean
  className?: string
}

export function ListEmptyState({
  hasFilter = false,
  onReset,
  isEn = false,
  className = '',
}: ListEmptyStateProps) {
  const label = hasFilter
    ? isEn
      ? 'No matching results'
      : 'Không có kết quả phù hợp'
    : isEn
      ? 'No data yet'
      : 'Chưa có dữ liệu'

  const resetLabel = isEn ? 'Clear filters' : 'Xóa bộ lọc'

  return (
    <div className={`py-12 px-6 text-center ${className}`}>
      <p className="text-sm font-medium text-gray-600 dark:text-gray-300">{label}</p>
      {hasFilter && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-3 inline-flex items-center px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#071317] text-[#007b8b] dark:text-[#00c4de] hover:bg-[#007b8b]/5 dark:hover:bg-[#00c4de]/10 transition-colors cursor-pointer"
        >
          {resetLabel}
        </button>
      )}
    </div>
  )
}

interface TableEmptyRowProps extends ListEmptyStateProps {
  colSpan: number
}

export function TableEmptyRow({
  colSpan,
  hasFilter = false,
  onReset,
  isEn = false,
}: TableEmptyRowProps) {
  return (
    <tr>
      <td colSpan={colSpan} className="p-0">
        <ListEmptyState hasFilter={hasFilter} onReset={onReset} isEn={isEn} />
      </td>
    </tr>
  )
}
