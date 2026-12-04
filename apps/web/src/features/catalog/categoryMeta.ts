import type { CategoryMeta } from './components/CatalogDetailModal'

export function getCategoryBadgeMeta(code?: string): CategoryMeta {
  const upper = (code || '').toUpperCase().trim()

  switch (upper) {
    case 'PROHIBITORY':
      return {
        label: 'Biển báo cấm',
        badgeClass:
          'bg-red-100 text-red-950 border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/30',
        dot: 'bg-red-500',
      }
    case 'WARNING':
      return {
        label: 'Biển báo nguy hiểm',
        badgeClass:
          'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30',
        dot: 'bg-amber-500',
      }
    case 'MANDATORY':
      return {
        label: 'Biển báo hiệu lệnh',
        badgeClass:
          'bg-teal-100 text-teal-950 border-teal-300 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30',
        dot: 'bg-teal-500',
      }
    case 'SPEED_LIMIT':
      return {
        label: 'Biển giới hạn tốc độ',
        badgeClass:
          'bg-purple-100 text-purple-950 border-purple-300 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30',
        dot: 'bg-purple-500',
      }
    case 'INFORMATION':
      return {
        label: 'Biển chỉ dẫn',
        badgeClass:
          'bg-cyan-100 text-cyan-950 border-cyan-300 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/30',
        dot: 'bg-cyan-500',
      }
    case 'TEMPORARY':
      return {
        label: 'Biển tạm thời',
        badgeClass:
          'bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/30',
        dot: 'bg-orange-500',
      }
    default:
      return {
        label: code || 'Biển báo',
        badgeClass:
          'bg-gray-200 text-gray-900 border-gray-300 dark:bg-white/10 dark:text-white dark:border-white/20',
        dot: 'bg-gray-400',
      }
  }
}
