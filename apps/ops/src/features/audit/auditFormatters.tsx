/** Format Date string cleanly to HH:mm • DD/MM/YYYY */
export function formatDate(dateStr?: string | Date): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return String(dateStr)
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${hours}:${minutes} • ${day}/${month}/${year}`
}

/** Format Date with seconds cleanly to HH:mm:ss • DD/MM/YYYY */
export function formatFullDate(dateStr?: string | Date): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return String(dateStr)
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const seconds = String(d.getSeconds()).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${hours}:${minutes}:${seconds} • ${day}/${month}/${year}`
}

export interface ActionConfig {
  labelVi: string
  labelEn: string
  textColor: string
}

export function getActionConfig(action?: string): ActionConfig {
  const a = (action || '').toUpperCase()

  if (
    a.includes('BAN') ||
    a.includes('SUSPEND') ||
    a.includes('FREEZE') ||
    a.includes('DELETE') ||
    a.includes('REJECT') ||
    a.includes('ROLLBACK')
  ) {
    let vi = 'Vô hiệu hóa tài nguyên'
    let en = 'Disable resource'
    if (a.includes('BAN_USER')) {
      vi = 'Khóa tài khoản'
      en = 'Ban user'
    } else if (a.includes('DELETE_SIGN')) {
      vi = 'Xóa biển báo'
      en = 'Delete sign'
    } else if (a.includes('ROLLBACK')) {
      vi = 'Thu hồi mô hình'
      en = 'Rollback model'
    }
    return {
      labelVi: vi,
      labelEn: en,
      textColor: 'text-red-700 dark:text-red-400',
    }
  }

  if (a.includes('ROLE') || a.includes('PERMISSION') || a === 'ASSIGN_ROLE') {
    return {
      labelVi: 'Thay đổi vai trò',
      labelEn: 'Change user role',
      textColor: 'text-purple-700 dark:text-purple-400',
    }
  }

  if (a.includes('STATUS') || a.includes('UPDATE_USER')) {
    return {
      labelVi: 'Cập nhật trạng thái người dùng',
      labelEn: 'Update user status',
      textColor: 'text-amber-700 dark:text-amber-400',
    }
  }

  if (a.includes('RESOLVE') || a.includes('APPROVE') || a.includes('PROMOTE')) {
    return {
      labelVi: a.includes('PROMOTE') ? 'Phát hành mô hình' : 'Xử lý ca chuyển tiếp',
      labelEn: a.includes('PROMOTE') ? 'Promote model' : 'Resolve escalation',
      textColor: 'text-emerald-700 dark:text-emerald-400',
    }
  }

  if (a === 'UPDATE_SYSTEM_FLAG' || a.includes('SYSTEM_FLAG')) {
    return {
      labelVi: 'Thay đổi công tắc hệ thống',
      labelEn: 'Update system switch',
      textColor: 'text-amber-700 dark:text-amber-400',
    }
  }

  if (a.includes('FRESHNESS_RULE')) {
    let vi = 'Cập nhật quy tắc độ tươi'
    let en = 'Update freshness rule'
    let color = 'text-sky-700 dark:text-sky-400'
    if (a.includes('CREATE')) {
      vi = 'Tạo quy tắc độ tươi'
      en = 'Create freshness rule'
      color = 'text-emerald-700 dark:text-emerald-400'
    } else if (a.includes('DEACTIVATE')) {
      vi = 'Tắt quy tắc độ tươi'
      en = 'Disable freshness rule'
      color = 'text-red-700 dark:text-red-400'
    }
    return { labelVi: vi, labelEn: en, textColor: color }
  }

  if (a.includes('CONFIG') || a.includes('SETTINGS') || a.includes('MATRIX')) {
    let vi = 'Cập nhật cài đặt'
    let en = 'Update settings'
    if (a.includes('CONSENSUS')) {
      vi = 'Cấu hình đồng thuận'
      en = 'Consensus config'
    } else if (a.includes('ROUTE')) {
      vi = 'Ma trận tuyến đường'
      en = 'Route matrix'
    } else if (a.includes('ACTIVE_LEARNING')) {
      vi = 'Cấu hình học chủ động'
      en = 'Active learning config'
    }
    return {
      labelVi: vi,
      labelEn: en,
      textColor: 'text-sky-700 dark:text-sky-400',
    }
  }

  if (
    a.includes('TRIGGER') ||
    a.includes('CREATE') ||
    a.includes('ADD') ||
    a.includes('RETRAIN')
  ) {
    return {
      labelVi: a.includes('RETRAIN') ? 'Huấn luyện mô hình' : 'Tạo mới dữ liệu',
      labelEn: a.includes('RETRAIN') ? 'Retrain model' : 'Create data',
      textColor: 'text-emerald-700 dark:text-emerald-400',
    }
  }

  return {
    labelVi: action || 'Thao tác hệ thống',
    labelEn: action || 'System action',
    textColor: 'text-gray-700 dark:text-gray-300',
  }
}

export function formatResourceName(resourceName?: string, isEn?: boolean): string {
  const r = (resourceName || '').toLowerCase()
  if (r === 'user_roles') return isEn ? 'User Role' : 'Vai trò người dùng'
  if (r === 'users' || r === 'user') return isEn ? 'User' : 'Người dùng'
  if (r === 'signs' || r === 'sign' || r === 'candidate') return isEn ? 'Sign' : 'Biển báo'
  if (r === 'consensus_configs') return isEn ? 'Consensus Config' : 'Cấu hình đồng thuận'
  if (r === 'route_classifications') return isEn ? 'Route Classification' : 'Tuyến đường'
  if (r === 'model_training_jobs') return isEn ? 'Training Job' : 'Tác vụ huấn luyện'
  if (r === 'ai_model_versions') return isEn ? 'AI Model' : 'Mô hình AI'
  if (r === 'system_parameters' || r === 'settings') return isEn ? 'System Parameter' : 'Tham số hệ thống'
  if (r === 'system_feature_flags') return isEn ? 'System Switch' : 'Công tắc hệ thống'
  if (r === 'freshness_rules') return isEn ? 'Freshness Rule' : 'Quy tắc độ tươi'
  if (r === 'moderation_cases' || r === 'escalations') return isEn ? 'Escalation Case' : 'Ca chuyển tiếp'
  return resourceName || (isEn ? 'Resource' : 'Đối tượng')
}

export function formatIpAddress(ip?: string | null): string {
  if (!ip) return '127.0.0.1'
  let cleanIp = ip.trim()
  if (cleanIp.startsWith('::ffff:')) {
    cleanIp = cleanIp.slice(7)
  }
  if (cleanIp === '::1') {
    return '127.0.0.1'
  }
  return cleanIp
}

export function formatFieldValue(val: any, isEn?: boolean): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'boolean') {
    if (isEn) return val ? 'Enabled' : 'Disabled'
    return val ? 'Bật' : 'Tắt'
  }
  if (typeof val === 'string') {
    const s = val.toUpperCase()
    if (s === 'ACTIVE') return isEn ? 'Active' : 'Hoạt động'
    if (s === 'SUSPENDED') return isEn ? 'Suspended' : 'Tạm khóa'
    if (s === 'BANNED') return isEn ? 'Banned' : 'Đã khóa'
    if (s === 'PENDING') return isEn ? 'Pending' : 'Chờ xử lý'
    if (s === 'RESOLVED') return isEn ? 'Resolved' : 'Đã giải quyết'
    if (s === 'DISMISSED') return isEn ? 'Dismissed' : 'Đã bác bỏ'
    if (s === 'ADMIN') return isEn ? 'Administrator' : 'Quản trị viên'
    if (s === 'STAFF') return isEn ? 'Staff Moderator' : 'Nhân viên kiểm duyệt'
    if (s === 'SURVEYOR') return isEn ? 'Surveyor' : 'Cộng tác viên thu thập'
    if (s === 'USER') return isEn ? 'Standard User' : 'Người dùng thông thường'
    return val
  }
  if (typeof val === 'object') {
    return JSON.stringify(val, null, 2)
  }
  return String(val)
}

export function formatFieldKey(key: string, isEn?: boolean): string {
  const k = key.toLowerCase()
  if (k === 'status') return isEn ? 'Status' : 'Trạng thái'
  if (k === 'role' || k === 'rolecode') return isEn ? 'Role' : 'Vai trò'
  if (k === 'isactive') return isEn ? 'Active status' : 'Trạng thái kích hoạt'
  if (k === 'email') return 'Email'
  if (k === 'name') return isEn ? 'Full name' : 'Họ và tên'
  if (k === 'phone') return isEn ? 'Phone number' : 'Số điện thoại'
  if (k === 'trust_score' || k === 'trustscore') return isEn ? 'Trust score' : 'Điểm uy tín'
  if (k === 'reason') return isEn ? 'Reason' : 'Lý do'
  if (k === 'note' || k === 'notes') return isEn ? 'Note' : 'Ghi chú'
  return key
}

export function renderValuesCard(values: any, isEn?: boolean, isAfter?: boolean) {
  if (!values || (typeof values === 'object' && Object.keys(values).length === 0)) {
    return (
      <div className="py-4 text-center text-gray-400 font-mono text-[11px]">
        {isAfter
          ? (isEn ? 'Resource removed from system' : 'Đã xóa khỏi hệ thống')
          : (isEn ? 'No previous data' : 'Không có dữ liệu trước')}
      </div>
    )
  }

  if (typeof values !== 'object') {
    return (
      <div className="font-mono text-xs text-gray-800 dark:text-gray-200 break-all">
        {String(values)}
      </div>
    )
  }

  const entries = Object.entries(values).filter(([k]) => k.toLowerCase() !== 'reason')
  if (entries.length === 0) {
    return (
      <div className="py-4 text-center text-gray-400 font-mono text-[11px]">
        {isEn ? 'No other field changes' : 'Không có thay đổi trường khác'}
      </div>
    )
  }

  return (
    <div className="divide-y divide-gray-200/40 dark:divide-white/5">
      {entries.map(([key, val]) => (
        <div key={key} className="py-1.5 flex items-baseline justify-between gap-2">
          <span className="text-gray-500 dark:text-gray-400 text-[11px]">
            {formatFieldKey(key, isEn)}
          </span>
          <span className="font-mono font-medium text-gray-900 dark:text-gray-100 text-right break-all">
            {formatFieldValue(val, isEn)}
          </span>
        </div>
      ))}
    </div>
  )
}
