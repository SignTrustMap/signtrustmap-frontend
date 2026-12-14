import type { SignItem } from '@shared/types'
export type { SignItem }

export interface SignCategory {
  id: string
  label: string
  color: string
  bgHex: string
}

export const signCategories: SignCategory[] = [
  { id: 'ALL', label: 'Tất cả', color: '#ffffff', bgHex: '#00c4de' },
  { id: 'P', label: 'Biển Cấm', color: '#ef4444', bgHex: '#ef4444' },
  { id: 'R', label: 'Biển Hiệu Lệnh', color: '#007b8b', bgHex: '#007b8b' },
  { id: 'W', label: 'Biển Cảnh Báo', color: '#f59e0b', bgHex: '#f59e0b' },
  { id: 'I', label: 'Biển Chỉ Dẫn', color: '#00c4de', bgHex: '#00c4de' },
  { id: 'S', label: 'Biển Phụ', color: '#6b7280', bgHex: '#6b7280' },
]
