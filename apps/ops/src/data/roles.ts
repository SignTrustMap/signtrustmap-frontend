export interface RoleDefinition {
  id: string
  name: { vi: string; en: string }
  desc: { vi: string; en: string }
  isSystemDefault?: boolean
  permissions: {
    userMgt: { read: boolean; create: boolean; update: boolean; delete: boolean }
    taskApproval: { read: boolean; create: boolean; update: boolean; delete: boolean }
    catalog: { read: boolean; create: boolean; update: boolean; delete: boolean }
    financials: { read: boolean; create: boolean; update: boolean; delete: boolean }
    systemLogs: { read: boolean; create: boolean; update: boolean; delete: boolean }
  }
}

export type PermModuleKey = 'userMgt' | 'taskApproval' | 'catalog' | 'financials' | 'systemLogs'
export type PermActionKey = 'read' | 'create' | 'update' | 'delete'

export interface PermCategory {
  key: string
  module: PermModuleKey
  nameKey: string
  actions: PermActionKey[]
}

export const PERMISSION_CATEGORIES: PermCategory[] = [
  {
    key: 'cat_userMgt',
    module: 'userMgt',
    nameKey: 'roles.cat_userMgt',
    actions: ['read', 'create', 'update', 'delete'],
  },
  {
    key: 'cat_taskApproval',
    module: 'taskApproval',
    nameKey: 'roles.cat_taskApproval',
    actions: ['read', 'create', 'update', 'delete'],
  },
  {
    key: 'cat_catalog',
    module: 'catalog',
    nameKey: 'roles.cat_catalog',
    actions: ['read', 'create', 'update', 'delete'],
  },
  {
    key: 'cat_financials',
    module: 'financials',
    nameKey: 'roles.cat_financials',
    actions: ['read', 'create', 'update', 'delete'],
  },
  {
    key: 'cat_systemLogs',
    module: 'systemLogs',
    nameKey: 'roles.cat_systemLogs',
    actions: ['read', 'create', 'update', 'delete'],
  },
]

