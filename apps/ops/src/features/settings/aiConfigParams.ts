import i18n from '@/i18n'
import type { SystemParameterItem } from '@/api/services/system.service'
import type { SystemConfigGroupName, SystemConfigResponse } from '@/api/services/aiops.service'

export const AI_EDGE_CONFIG_GROUPS: readonly SystemConfigGroupName[] = [
  'detector',
  'classifier',
  'timo',
  'few_shot_support',
  'active_learning',
  'system',
] as const

function inferDataType(value: unknown): 'NUMBER' | 'STRING' | 'BOOLEAN' {
  if (typeof value === 'boolean') return 'BOOLEAN'
  if (typeof value === 'number') return 'NUMBER'
  return 'STRING'
}

export function mapAiConfigToParameters(config: SystemConfigResponse): SystemParameterItem[] {
  const items: SystemParameterItem[] = []

  for (const group of AI_EDGE_CONFIG_GROUPS) {
    const groupObj = config[group] as unknown as Record<string, unknown> | undefined
    if (!groupObj || typeof groupObj !== 'object') continue

    for (const [field, rawValue] of Object.entries(groupObj)) {
      const key = `ai.${group}.${field}`
      const dataType = inferDataType(rawValue)

      items.push({
        key,
        value: rawValue === undefined || rawValue === null ? '' : String(rawValue),
        description: i18n.t('ops:settings_i18n.ai_runtime_config_desc', { group, field }),
        category: 'AIOPS',
        domain: 'AIOPS',
        domainLabel: i18n.t('ops:settings_i18n.ai_domain_label'),
        dataType,
        requiresRestart: false,
      })
    }
  }

  return items
}

export function parseAiEdgeParamKey(
  key: string
): { group: SystemConfigGroupName; field: string } | null {
  const parts = key.split('.')
  if (parts.length !== 3 || parts[0] !== 'ai') return null
  const group = parts[1] as SystemConfigGroupName
  if (!AI_EDGE_CONFIG_GROUPS.includes(group)) return null
  return { group, field: parts[2] }
}

export function parseTypedAiValue(
  rawValue: string,
  dataType: string | undefined
): { ok: true; value: string | number | boolean } | { ok: false; error: string } {
  const type = (dataType || 'STRING').toUpperCase()
  if (type === 'BOOLEAN') {
    const lower = rawValue.trim().toLowerCase()
    if (lower !== 'true' && lower !== 'false') {
      return {
        ok: false,
        error: i18n.t('ops:settings_i18n.err_ai_bool_invalid'),
      }
    }
    return { ok: true, value: lower === 'true' }
  }

  if (type === 'INTEGER') {
    const parsed = Number(rawValue.trim())
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
      return {
        ok: false,
        error: i18n.t('ops:settings_i18n.err_ai_int_invalid'),
      }
    }
    return { ok: true, value: parsed }
  }

  if (type === 'NUMBER') {
    const parsed = Number(rawValue.trim())
    if (!Number.isFinite(parsed)) {
      return {
        ok: false,
        error: i18n.t('ops:settings_i18n.err_ai_number_invalid'),
      }
    }
    return { ok: true, value: parsed }
  }

  return { ok: true, value: rawValue }
}
