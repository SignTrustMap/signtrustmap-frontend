import i18n from '@/i18n'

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
  label: string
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
    let label = i18n.t('ops:audit_i18n.action_disable_resource')
    if (a.includes('BAN_USER')) {
      label = i18n.t('ops:audit_i18n.action_ban_user')
    } else if (a.includes('DELETE_SIGN')) {
      label = i18n.t('ops:audit_i18n.action_delete_sign')
    } else if (a.includes('ROLLBACK')) {
      label = i18n.t('ops:audit_i18n.action_rollback_model')
    }
    return {
      label,
      textColor: 'text-red-700 dark:text-red-400',
    }
  }

  if (a.includes('ROLE') || a.includes('PERMISSION') || a === 'ASSIGN_ROLE') {
    return {
      label: i18n.t('ops:audit_i18n.action_change_user_role'),
      textColor: 'text-purple-700 dark:text-purple-400',
    }
  }

  if (a.includes('STATUS') || a.includes('UPDATE_USER')) {
    return {
      label: i18n.t('ops:audit_i18n.action_update_user_status'),
      textColor: 'text-amber-700 dark:text-amber-400',
    }
  }

  if (a.includes('RESOLVE') || a.includes('APPROVE') || a.includes('PROMOTE')) {
    return {
      label: a.includes('PROMOTE')
        ? i18n.t('ops:audit_i18n.action_promote_model')
        : i18n.t('ops:audit_i18n.action_resolve_escalation'),
      textColor: 'text-emerald-700 dark:text-emerald-400',
    }
  }

  if (a === 'UPDATE_SYSTEM_FLAG' || a.includes('SYSTEM_FLAG')) {
    return {
      label: i18n.t('ops:audit_i18n.action_update_system_switch'),
      textColor: 'text-amber-700 dark:text-amber-400',
    }
  }

  if (a.includes('FRESHNESS_RULE')) {
    let label = i18n.t('ops:audit_i18n.action_update_freshness_rule')
    let color = 'text-sky-700 dark:text-sky-400'
    if (a.includes('CREATE')) {
      label = i18n.t('ops:audit_i18n.action_create_freshness_rule')
      color = 'text-emerald-700 dark:text-emerald-400'
    } else if (a.includes('DEACTIVATE')) {
      label = i18n.t('ops:audit_i18n.action_disable_freshness_rule')
      color = 'text-red-700 dark:text-red-400'
    }
    return { label, textColor: color }
  }

  if (a.includes('CONFIG') || a.includes('SETTINGS') || a.includes('MATRIX')) {
    let label = i18n.t('ops:audit_i18n.action_update_settings')
    if (a.includes('CONSENSUS')) {
      label = i18n.t('ops:audit_i18n.action_consensus_config')
    } else if (a.includes('ROUTE')) {
      label = i18n.t('ops:audit_i18n.action_route_matrix')
    } else if (a.includes('ACTIVE_LEARNING')) {
      label = i18n.t('ops:audit_i18n.action_active_learning_config')
    }
    return {
      label,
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
      label: a.includes('RETRAIN')
        ? i18n.t('ops:audit_i18n.action_retrain_model')
        : i18n.t('ops:audit_i18n.action_create_data'),
      textColor: 'text-emerald-700 dark:text-emerald-400',
    }
  }

  return {
    label: action || i18n.t('ops:audit_i18n.action_system'),
    textColor: 'text-gray-700 dark:text-gray-300',
  }
}

export function formatResourceName(resourceName?: string): string {
  const r = (resourceName || '').toLowerCase()
  if (r === 'user_roles') return i18n.t('ops:audit_i18n.resource_user_role')
  if (r === 'users' || r === 'user') return i18n.t('ops:audit_i18n.resource_user')
  if (r === 'signs' || r === 'sign' || r === 'candidate') return i18n.t('ops:audit_i18n.resource_sign')
  if (r === 'consensus_configs') return i18n.t('ops:audit_i18n.resource_consensus_config')
  if (r === 'route_classifications') return i18n.t('ops:audit_i18n.resource_route_classification')
  if (r === 'model_training_jobs') return i18n.t('ops:audit_i18n.resource_training_job')
  if (r === 'ai_model_versions') return i18n.t('ops:audit_i18n.resource_ai_model')
  if (r === 'system_parameters' || r === 'settings') return i18n.t('ops:audit_i18n.resource_system_parameter')
  if (r === 'system_feature_flags') return i18n.t('ops:audit_i18n.resource_system_switch')
  if (r === 'freshness_rules') return i18n.t('ops:audit_i18n.resource_freshness_rule')
  if (r === 'moderation_cases' || r === 'escalations') return i18n.t('ops:audit_i18n.resource_escalation_case')
  return resourceName || i18n.t('ops:audit_i18n.resource_default')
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

export function formatFieldValue(val: any): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'boolean') {
    return val ? i18n.t('ops:audit_i18n.value_enabled') : i18n.t('ops:audit_i18n.value_disabled')
  }
  if (typeof val === 'string') {
    const s = val.toUpperCase()
    if (s === 'ACTIVE') return i18n.t('ops:audit_i18n.value_active')
    if (s === 'SUSPENDED') return i18n.t('ops:audit_i18n.value_suspended')
    if (s === 'BANNED') return i18n.t('ops:audit_i18n.value_banned')
    if (s === 'PENDING') return i18n.t('ops:audit_i18n.value_pending')
    if (s === 'RESOLVED') return i18n.t('ops:audit_i18n.value_resolved')
    if (s === 'DISMISSED') return i18n.t('ops:audit_i18n.value_dismissed')
    if (s === 'ADMIN') return i18n.t('ops:audit_i18n.role_admin_full')
    if (s === 'STAFF') return i18n.t('ops:audit_i18n.role_staff_full')
    if (s === 'SURVEYOR') return i18n.t('ops:audit_i18n.role_surveyor_full')
    if (s === 'USER') return i18n.t('ops:audit_i18n.role_user_full')
    return val
  }
  if (typeof val === 'object') {
    return JSON.stringify(val, null, 2)
  }
  return String(val)
}

export function formatFieldKey(key: string): string {
  const k = key.toLowerCase()
  if (k === 'status') return i18n.t('ops:audit_i18n.field_status')
  if (k === 'role' || k === 'rolecode') return i18n.t('ops:audit_i18n.field_role')
  if (k === 'isactive') return i18n.t('ops:audit_i18n.field_active_status')
  if (k === 'email') return i18n.t('ops:audit_i18n.field_email')
  if (k === 'name') return i18n.t('ops:audit_i18n.field_full_name')
  if (k === 'phone') return i18n.t('ops:audit_i18n.field_phone')
  if (k === 'trust_score' || k === 'trustscore') return i18n.t('ops:audit_i18n.field_trust_score')
  if (k === 'reason') return i18n.t('ops:audit_i18n.field_reason')
  if (k === 'note' || k === 'notes') return i18n.t('ops:audit_i18n.field_note')
  return key
}

export function renderValuesCard(values: any, isAfter?: boolean) {
  if (!values || (typeof values === 'object' && Object.keys(values).length === 0)) {
    return (
      <div className="py-4 text-center text-gray-400 font-mono text-[11px]">
        {isAfter
          ? i18n.t('ops:audit_i18n.values_removed')
          : i18n.t('ops:audit_i18n.values_no_previous')}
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
        {i18n.t('ops:audit_i18n.values_no_other_changes')}
      </div>
    )
  }

  return (
    <div className="divide-y divide-gray-200/40 dark:divide-white/5">
      {entries.map(([key, val]) => (
        <div key={key} className="py-1.5 flex items-baseline justify-between gap-2">
          <span className="text-gray-500 dark:text-gray-400 text-[11px]">
            {formatFieldKey(key)}
          </span>
          <span className="font-mono font-medium text-gray-900 dark:text-gray-100 text-right break-all">
            {formatFieldValue(val)}
          </span>
        </div>
      ))}
    </div>
  )
}
