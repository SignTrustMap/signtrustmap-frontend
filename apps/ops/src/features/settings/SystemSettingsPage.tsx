import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import i18n from '@/i18n'
import { useToast } from '@/context/ToastContext'
import { ModalPortal } from '@/components/common/ModalPortal'
import PageHeader from '@/components/common/PageHeader'
import CustomSelect from '@/components/common/CustomSelect'
import {
  systemService,
  catalogService,
  type ConsensusConfigItem,
  type SystemParameterItem,
  type RouteMatrixItem,
  type SystemFeatureFlagItem,
  type FreshnessRuleItem,
  type FreshnessRulePriority,
  type SignCategoryItem,
} from '@/api/services'
import { AiopsService, type SystemConfigResponse } from '@/api/services/aiops.service'
import {
  mapAiConfigToParameters,
  parseAiEdgeParamKey,
  parseTypedAiValue,
} from './aiConfigParams'
import { validateShotBounds } from '@/features/aiops/constants/mlopsLabels'
import {
  ArrowsClockwise,
  CircleNotch,
  X,
} from '@phosphor-icons/react'
import { HardDeleteSignTypeSection } from './components/HardDeleteSignTypeSection'
import { HardDeleteModelVersionSection } from './components/HardDeleteModelVersionSection'
import { DemoSignsMapSection } from './components/DemoSignsMapSection'

interface SwitchDisplayMeta {
  titleKey: string
  descKey: string
}

function mergeParametersWithAiConfig(
  backendParams: SystemParameterItem[],
  aiConfig: SystemConfigResponse | null | undefined
): SystemParameterItem[] {
  if (!aiConfig) return backendParams
  const aiParams = mapAiConfigToParameters(aiConfig)
  const nonAiEdgeBackendParams = backendParams.filter((p) => !parseAiEdgeParamKey(p.key))
  return [...nonAiEdgeBackendParams, ...aiParams]
}

const DEMO_SWITCH_LABELS: Record<string, SwitchDisplayMeta> = {
  DEMO_MODE_ACTIVE: {
    titleKey: 'ops:settings_i18n.switch_demo_mode_active_title',
    descKey: 'ops:settings_i18n.switch_demo_mode_active_desc',
  },
  SINGLE_VOTE_CONSENSUS: {
    titleKey: 'ops:settings_i18n.switch_single_vote_title',
    descKey: 'ops:settings_i18n.switch_single_vote_desc',
  },
  ALLOW_SELF_REVIEW: {
    titleKey: 'ops:settings_i18n.switch_allow_self_review_title',
    descKey: 'ops:settings_i18n.switch_allow_self_review_desc',
  },
  BYPASS_RECAPTURE_GEOFENCE: {
    titleKey: 'ops:settings_i18n.switch_bypass_geofence_title',
    descKey: 'ops:settings_i18n.switch_bypass_geofence_desc',
  },
  AUTO_ASSIGN_RECAPTURE_EMAIL: {
    titleKey: 'ops:settings_i18n.switch_auto_assign_email_title',
    descKey: 'ops:settings_i18n.switch_auto_assign_email_desc',
  },
  ENABLE_TEST_UTILITY_ENDPOINTS: {
    titleKey: 'ops:settings_i18n.switch_enable_test_utils_title',
    descKey: 'ops:settings_i18n.switch_enable_test_utils_desc',
  },
}

const ROAD_TYPE_LABEL_KEYS: Record<string, string> = {
  EXPRESSWAY: 'ops:settings_i18n.road_type_expressway',
  HIGHWAY: 'ops:settings_i18n.road_type_highway',
  NATIONAL_HIGHWAY: 'ops:settings_i18n.road_type_national_highway',
  PROVINCIAL: 'ops:settings_i18n.road_type_provincial',
  PROVINCIAL_ROAD: 'ops:settings_i18n.road_type_provincial',
  URBAN: 'ops:settings_i18n.road_type_urban',
  URBAN_STREET: 'ops:settings_i18n.road_type_urban_street',
  RURAL: 'ops:settings_i18n.road_type_rural',
  RURAL_LOCAL: 'ops:settings_i18n.road_type_rural_local',
  TEMPORARY: 'ops:settings_i18n.road_type_temporary',
}

const ROUTE_NAME_LABEL_KEYS: Record<string, string> = {
  'Urban Corridors / Construction': 'ops:settings_i18n.route_name_urban_corridors',
  'Provincial Roads & Mountain Passes': 'ops:settings_i18n.route_name_provincial_mountain',
  'National Expressways & Highways': 'ops:settings_i18n.route_name_national_expressways',
  'Temporary / Seasonal Speed Alerts': 'ops:settings_i18n.route_name_temporary_alerts',
}

const PRIORITY_LABELS: Record<string, { labelKey: string; className: string }> = {
  LOW: {
    labelKey: 'ops:settings_i18n.priority_low',
    className: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300',
  },
  MEDIUM: {
    labelKey: 'ops:settings_i18n.priority_medium',
    className: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  HIGH: {
    labelKey: 'ops:settings_i18n.priority_high',
    className: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
}

function getCategoryDisplayName(
  rule: FreshnessRuleItem,
  categories: SignCategoryItem[]
): string {
  const isEnLang = i18n.language?.startsWith('en')
  if (isEnLang && rule.categoryNameEn) return rule.categoryNameEn
  if (!isEnLang && rule.categoryNameVi) return rule.categoryNameVi.replace(/\s*\/\s*/g, ' và ')
  if (rule.signCategoryId != null) {
    const matched = categories.find((c) => c.id === rule.signCategoryId)
    if (matched) {
      const name = isEnLang ? matched.nameEn || matched.nameVi : matched.nameVi
      return name.replace(/\s*\/\s*/g, ' và ')
    }
    return i18n.t('ops:settings_i18n.category_fallback', { id: rule.signCategoryId })
  }
  return i18n.t('ops:settings_i18n.all_categories')
}

function getRouteDisplayName(item: RouteMatrixItem): string {
  if (item.name && ROUTE_NAME_LABEL_KEYS[item.name]) {
    return i18n.t(ROUTE_NAME_LABEL_KEYS[item.name])
  }
  const typeKey = (item.roadType || item.road_type || item.routeClass || item.route_class || '').toUpperCase()
  const mappedKey = ROAD_TYPE_LABEL_KEYS[typeKey]
  if (mappedKey) return i18n.t(mappedKey)
  if (item.name) return item.name.replace(/\s*\/\s*/g, ' và ')
  return typeKey || i18n.t('ops:settings_i18n.route_fallback', { id: item.id })
}

function formatDomainName(rawDomain: string | undefined | null): string {
  if (!rawDomain) return ''
  const trimmed = rawDomain.trim()
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase()
}

function getDataTypeName(type: string | undefined): string {
  const t = (type || '').toUpperCase()
  if (t === 'NUMBER') return i18n.t('ops:settings_i18n.data_type_number')
  if (t === 'INTEGER') return i18n.t('ops:settings_i18n.data_type_integer')
  if (t === 'BOOLEAN') return i18n.t('ops:settings_i18n.data_type_boolean')
  if (t === 'PERCENTAGE') return i18n.t('ops:settings_i18n.data_type_percentage')
  if (t === 'DURATION') return i18n.t('ops:settings_i18n.data_type_duration')
  if (t === 'JSON') return i18n.t('ops:settings_i18n.data_type_json')
  return i18n.t('ops:settings_i18n.data_type_string')
}

export interface ParamTreeNode {
  id: string
  label: string
  isFolder: boolean
  param?: SystemParameterItem
  children?: ParamTreeNode[]
}

interface ItemWithSegments {
  param: SystemParameterItem
  segments: string[]
}

function countLeaves(node: ParamTreeNode): number {
  if (!node.isFolder) return 1
  if (!node.children) return 0
  return node.children.reduce((acc, child) => acc + countLeaves(child), 0)
}

function buildParamTree(items: SystemParameterItem[], parentPath = ''): ParamTreeNode[] {
  if (!items || items.length === 0) return []

  let wrapped: ItemWithSegments[] = items.map((p) => ({
    param: p,
    segments: p.key.split('.'),
  }))

  // Strip redundant common root namespace segments when all items in this domain group share them
  // (e.g. all items in CONSENSUS share 'consensus', all items in AIOPS share 'ai', all in INGESTION share 'survey').
  // The domain header itself already represents the root container, keeping the domain at the root
  // and avoiding duplicate nesting like Aiops -> ai or Consensus -> consensus.
  if (wrapped.length > 0) {
    while (true) {
      const firstSeg = wrapped[0].segments[0]
      if (!firstSeg) break
      const allShareFirstSeg = wrapped.every(
        (item) => item.segments.length > 1 && item.segments[0].toLowerCase() === firstSeg.toLowerCase()
      )
      if (allShareFirstSeg) {
        wrapped = wrapped.map((item) => ({
          param: item.param,
          segments: item.segments.slice(1),
        }))
      } else {
        break
      }
    }
  }

  return buildSubTree(wrapped, parentPath)
}

function buildSubTree(items: ItemWithSegments[], parentPath: string): ParamTreeNode[] {
  const groupMap = new Map<string, ItemWithSegments[]>()

  for (const item of items) {
    const seg = item.segments[0]
    if (!seg) {
      if (!groupMap.has('__leaf__')) {
        groupMap.set('__leaf__', [])
      }
      groupMap.get('__leaf__')!.push(item)
      continue
    }
    if (!groupMap.has(seg)) {
      groupMap.set(seg, [])
    }
    groupMap.get(seg)!.push(item)
  }

  const nodes: ParamTreeNode[] = []

  if (groupMap.has('__leaf__')) {
    for (const item of groupMap.get('__leaf__')!) {
      nodes.push({
        id: item.param.key,
        label: item.param.key.split('.').pop() || item.param.key,
        isFolder: false,
        param: item.param,
      })
    }
    groupMap.delete('__leaf__')
  }

  for (const [segment, groupItems] of groupMap.entries()) {
    const currentPath = parentPath ? `${parentPath}.${segment}` : segment

    if (groupItems.length === 1) {
      const single = groupItems[0]
      const leafLabel = single.segments.join('.')
      nodes.push({
        id: single.param.key,
        label: leafLabel,
        isFolder: false,
        param: single.param,
      })
    } else {
      const childItems: ItemWithSegments[] = groupItems.map((gi) => ({
        param: gi.param,
        segments: gi.segments.slice(1),
      }))

      const children = buildSubTree(childItems, currentPath)

      nodes.push({
        id: currentPath,
        label: segment,
        isFolder: true,
        children,
      })
    }
  }

  return nodes.sort((a, b) => {
    if (a.isFolder && !b.isFolder) return -1
    if (!a.isFolder && b.isFolder) return 1
    return a.label.localeCompare(b.label)
  })
}

function collectAllFolderKeys(groups: { domainKey: string; treeNodes: ParamTreeNode[] }[]): Set<string> {
  const set = new Set<string>()
  function traverse(nodes: ParamTreeNode[], domainKey: string) {
    for (const n of nodes) {
      if (n.isFolder) {
        set.add(`${domainKey}/${n.id}`)
        if (n.children) traverse(n.children, domainKey)
      }
    }
  }
  for (const g of groups) {
    set.add(g.domainKey)
    traverse(g.treeNodes, g.domainKey)
  }
  return set
}

function ParamTreeItem({
  node,
  isLast,
  domainKey,
  expandedKeys,
  onToggle,
  onSelectParam,
}: {
  node: ParamTreeNode
  isLast: boolean
  domainKey: string
  expandedKeys: Set<string>
  onToggle: (key: string) => void
  onSelectParam: (param: SystemParameterItem) => void
}) {
  const { t } = useTranslation('ops')
  const globalKey = `${domainKey}/${node.id}`
  const isExpanded = expandedKeys.has(globalKey)

  if (node.isFolder) {
    const leafCount = countLeaves(node)
    return (
      <div className="relative">
        {/* Sibling vertical trunk line */}
        <span
          className={`absolute left-0 w-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none ${isLast ? 'top-0 h-[14px]' : 'top-0 bottom-0'
            }`}
        />

        {/* Horizontal branch line from sibling trunk to this folder toggle */}
        <span className="absolute left-0 top-[14px] w-[14px] h-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none" />

        {/* Folder row */}
        <div
          onClick={() => onToggle(globalKey)}
          className="relative ml-[14px] flex items-center justify-between py-1 pl-0 pr-1.5 rounded-md hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
        >
          {/* Drop line from folder toggle button down to children */}
          {isExpanded && (
            <span className="absolute left-[8px] top-[22px] bottom-0 w-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none" />
          )}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggle(globalKey)
              }}
              className="w-4 h-4 shrink-0 flex items-center justify-center border border-gray-400 dark:border-white/30 rounded-xs bg-white dark:bg-[#061115] text-gray-700 dark:text-gray-200 font-mono text-[10px] font-bold select-none cursor-pointer hover:border-gray-600 transition-colors"
              aria-label={isExpanded ? t('ops:settings_i18n.aria_collapse') : t('ops:settings_i18n.aria_expand')}
            >
              {isExpanded ? '−' : '+'}
            </button>
            <span className="text-left font-mono font-bold text-xs text-gray-800 dark:text-gray-200 group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] transition-colors truncate">
              {node.label}
            </span>
            <span className="text-[11px] text-gray-400 dark:text-gray-500 font-normal">
              {t('ops:settings_i18n.parameters_count', { count: leafCount })}
            </span>
          </div>
        </div>

        {/* Children of this folder */}
        {isExpanded && node.children && node.children.length > 0 && (
          <div className="relative space-y-0.5 mt-0 mb-0.5" style={{ marginLeft: '22px' }}>
            {node.children.map((child, idx) => (
              <ParamTreeItem
                key={child.id}
                node={child}
                isLast={idx === node.children!.length - 1}
                domainKey={domainKey}
                expandedKeys={expandedKeys}
                onToggle={onToggle}
                onSelectParam={onSelectParam}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  // Leaf Node
  const param = node.param!
  return (
    <div className="relative">
      {/* Sibling vertical trunk line */}
      <span
        className={`absolute left-0 w-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none ${isLast ? 'top-0 h-[14px]' : 'top-0 bottom-0'
          }`}
      />

      {/* Horizontal branch line from sibling trunk to this leaf */}
      <span className="absolute left-0 top-[14px] w-[14px] h-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none" />

      {/* Leaf content row: Click anywhere on line opens modal */}
      <div
        onClick={() => onSelectParam(param)}
        className="relative ml-[14px] flex items-center justify-between py-1 pl-1 pr-1.5 rounded-md hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          {/* Config key */}
          <span
            className="font-mono text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] group-hover:underline"
            title={param.key}
          >
            {node.label}
          </span>

          {/* Value badge: placed right after config name */}
          <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 font-mono text-[11px] text-gray-700 dark:text-gray-300 border border-gray-200/60 dark:border-white/10 font-medium">
            {typeof param.value === 'object' ? JSON.stringify(param.value) : String(param.value)}
          </span>
        </div>

        {/* Description: placed on the far right */}
        {param.description && (
          <span
            className="text-[11px] text-gray-400 dark:text-gray-500 truncate text-right ml-4 min-w-0"
            title={param.description}
          >
            {param.description}
          </span>
        )}
      </div>
    </div>
  )
}

export default function SystemSettingsPage() {
  const { t } = useTranslation('ops')
  const toast = useToast()

  const [searchParams, setSearchParams] = useSearchParams()
  const tabFromUrl = searchParams.get('tab')
  const validTabs = ['consensus', 'freshness', 'routes', 'parameters', 'demo_mode'] as const
  type TabKey = (typeof validTabs)[number]

  const activeTab: TabKey =
    tabFromUrl && (validTabs as readonly string[]).includes(tabFromUrl)
      ? (tabFromUrl as TabKey)
      : 'consensus'

  const setActiveTab = useCallback(
    (tab: TabKey) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('tab', tab)
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )
  const [isLoading, setIsLoading] = useState(true)

  // ── Tab 1: Consensus Config ──
  const [approvalThreshold, setApprovalThreshold] = useState(2.0)
  const [rejectionThreshold, setRejectionThreshold] = useState(-2.0)
  const [minVotesRequired, setMinVotesRequired] = useState(3)
  const [maxVotesLimit, setMaxVotesLimit] = useState(9)
  const [alphaSmoothingFactor, setAlphaSmoothingFactor] = useState(0.1)
  const [weightCorrect, setWeightCorrect] = useState(1.0)
  const [penaltyFalse, setPenaltyFalse] = useState(2.0)
  const [provisionalVoteWeight, setProvisionalVoteWeight] = useState(0.5)
  const [minSampleBaseline, setMinSampleBaseline] = useState(5)
  const [minReliabilityThreshold, setMinReliabilityThreshold] = useState(50)
  const [consecutiveErrorLimit, setConsecutiveErrorLimit] = useState(3)
  const [suspensionCooldownDays, setSuspensionCooldownDays] = useState(7)
  const [provisionalMinReliabilityThreshold, setProvisionalMinReliabilityThreshold] = useState(40)
  const [provisionalConsecutiveErrorLimit, setProvisionalConsecutiveErrorLimit] = useState(2)
  const [provisionalAutoBanEnabled, setProvisionalAutoBanEnabled] = useState(true)
  const [consensusReason, setConsensusReason] = useState('')
  const [isSavingConsensus, setIsSavingConsensus] = useState(false)
  const [consensusLoaded, setConsensusLoaded] = useState(false)
  const [consensusError, setConsensusError] = useState<string | null>(null)

  // ── Tab 2: Freshness Rules & Route Matrix ──
  const [categories, setCategories] = useState<SignCategoryItem[]>([])
  const [freshnessRules, setFreshnessRules] = useState<FreshnessRuleItem[]>([])
  const [isRuleFormOpen, setIsRuleFormOpen] = useState(false)
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null)
  const [editingRule, setEditingRule] = useState<FreshnessRuleItem | null>(null)
  const [rulePeriodDays, setRulePeriodDays] = useState<number>(30)
  const [rulePriority, setRulePriority] = useState<FreshnessRulePriority>('MEDIUM')
  const [ruleProximityMeters, setRuleProximityMeters] = useState<number>(50)
  const [ruleDailyLimit, setRuleDailyLimit] = useState<number>(3)
  const [ruleReason, setRuleReason] = useState('')
  const [isSavingRule, setIsSavingRule] = useState(false)
  const [togglingRuleId, setTogglingRuleId] = useState<number | null>(null)

  const [routeMatrix, setRouteMatrix] = useState<RouteMatrixItem[]>([])
  const [routeReason, setRouteReason] = useState('')
  const [isSavingRoutes, setIsSavingRoutes] = useState(false)

  // ── Tab 3: System Parameters ──
  const [rawParameters, setRawParameters] = useState<SystemParameterItem[]>([])
  const [paramSearch, setParamSearch] = useState('')
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set())
  const [hasInitializedExpand, setHasInitializedExpand] = useState(false)
  const [isParamModalOpen, setIsParamModalOpen] = useState(false)
  const [editingParam, setEditingParam] = useState<SystemParameterItem | null>(null)
  const [editValue, setEditValue] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editReason, setEditReason] = useState('')
  const [isSavingParam, setIsSavingParam] = useState(false)
  const [isResettingAiConfig, setIsResettingAiConfig] = useState(false)
  const [confirmResetAiOpen, setConfirmResetAiOpen] = useState(false)

  // ── Tab 4: Dynamic Demo Switchboard ──
  const [systemSwitches, setSystemSwitches] = useState<SystemFeatureFlagItem[]>([])
  const [demoTargetEmail, setDemoTargetEmail] = useState('demo@stm.dev')
  const [switchReason, setSwitchReason] = useState('')
  const [togglingSwitchKey, setTogglingSwitchKey] = useState<string | null>(null)
  const [isBulkTogglingDemo, setIsBulkTogglingDemo] = useState(false)

  const applyConsensusConfig = useCallback((c: Partial<ConsensusConfigItem>) => {
    if (!c || typeof c !== 'object') return
    if (c.approvalThreshold !== undefined && c.approvalThreshold !== null) {
      setApprovalThreshold(Number(c.approvalThreshold))
    }
    if (c.rejectionThreshold !== undefined && c.rejectionThreshold !== null) {
      setRejectionThreshold(Number(c.rejectionThreshold))
    }
    if (c.minVotesRequired !== undefined && c.minVotesRequired !== null) {
      setMinVotesRequired(Number(c.minVotesRequired))
    }
    if (c.maxVotesLimit !== undefined && c.maxVotesLimit !== null) {
      setMaxVotesLimit(Number(c.maxVotesLimit))
    }
    if (c.alphaSmoothingFactor !== undefined && c.alphaSmoothingFactor !== null) {
      setAlphaSmoothingFactor(Number(c.alphaSmoothingFactor))
    }
    if (c.weightCorrect !== undefined && c.weightCorrect !== null) {
      setWeightCorrect(Number(c.weightCorrect))
    }
    if (c.penaltyFalse !== undefined && c.penaltyFalse !== null) {
      setPenaltyFalse(Number(c.penaltyFalse))
    }
    if (c.provisionalVoteWeight !== undefined && c.provisionalVoteWeight !== null) {
      setProvisionalVoteWeight(Number(c.provisionalVoteWeight))
    }
    if (c.minSampleBaseline !== undefined && c.minSampleBaseline !== null) {
      setMinSampleBaseline(Number(c.minSampleBaseline))
    }
    if (c.minReliabilityThreshold !== undefined && c.minReliabilityThreshold !== null) {
      setMinReliabilityThreshold(Number(c.minReliabilityThreshold))
    }
    if (c.consecutiveErrorLimit !== undefined && c.consecutiveErrorLimit !== null) {
      setConsecutiveErrorLimit(Number(c.consecutiveErrorLimit))
    }
    if (c.suspensionCooldownDays !== undefined && c.suspensionCooldownDays !== null) {
      setSuspensionCooldownDays(Number(c.suspensionCooldownDays))
    }
    if (
      c.provisionalMinReliabilityThreshold !== undefined &&
      c.provisionalMinReliabilityThreshold !== null
    ) {
      setProvisionalMinReliabilityThreshold(Number(c.provisionalMinReliabilityThreshold))
    }
    if (
      c.provisionalConsecutiveErrorLimit !== undefined &&
      c.provisionalConsecutiveErrorLimit !== null
    ) {
      setProvisionalConsecutiveErrorLimit(Number(c.provisionalConsecutiveErrorLimit))
    }
    if (c.provisionalAutoBanEnabled !== undefined && c.provisionalAutoBanEnabled !== null) {
      setProvisionalAutoBanEnabled(Boolean(c.provisionalAutoBanEnabled))
    }
  }, [])

  const loadSettings = useCallback(async () => {
    setIsLoading(true)
    try {
      const [paramsRes, aiConfigRes, consensusRes, matrixRes, rulesRes, catsRes, switchesRes] =
        await Promise.allSettled([
          systemService.getParameters(),
          AiopsService.getConfig(),
          systemService.getConsensusConfig(),
          systemService.getRouteMatrix(),
          systemService.listFreshnessRules(),
          catalogService.getCategories(),
          systemService.getSystemSwitches(),
        ])

      const backendParams =
        paramsRes.status === 'fulfilled' && Array.isArray(paramsRes.value) ? paramsRes.value : []
      const aiConfig = aiConfigRes.status === 'fulfilled' ? aiConfigRes.value : null
      if (backendParams.length > 0 || aiConfig) {
        setRawParameters(mergeParametersWithAiConfig(backendParams, aiConfig))
      }

      if (consensusRes.status === 'fulfilled' && consensusRes.value) {
        applyConsensusConfig(consensusRes.value)
        setConsensusLoaded(true)
        setConsensusError(null)
      } else if (consensusRes.status === 'rejected') {
        const err: any = consensusRes.reason
        const msg = err?.message || (typeof err === 'string' ? err : '')
        setConsensusError(msg || t('ops:settings_i18n.err_load_consensus'))
        setConsensusLoaded(false)
      }

      if (matrixRes.status === 'fulfilled' && Array.isArray(matrixRes.value)) {
        setRouteMatrix(matrixRes.value)
      }

      if (rulesRes.status === 'fulfilled' && Array.isArray(rulesRes.value)) {
        setFreshnessRules(rulesRes.value)
      }

      if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) {
        setCategories(catsRes.value)
      }

      if (switchesRes.status === 'fulfilled' && Array.isArray(switchesRes.value)) {
        setSystemSwitches(switchesRes.value)
        const autoEmailFlag = switchesRes.value.find(
          (f) => f.key === 'AUTO_ASSIGN_RECAPTURE_EMAIL' || f.key === 'DEMO_MODE_ACTIVE'
        )
        const storedEmail = autoEmailFlag?.metadata?.targetEmail
        if (typeof storedEmail === 'string' && storedEmail.trim()) {
          setDemoTargetEmail(storedEmail.trim())
        }
      }
    } catch (err) {
      console.warn('Could not load some settings from backend:', err)
    } finally {
      setIsLoading(false)
    }
  }, [applyConsensusConfig, t])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  // ── Consensus Save ──
  async function handleSaveConsensus(e: React.FormEvent) {
    e.preventDefault()
    if (minVotesRequired < 1 || maxVotesLimit < minVotesRequired) {
      toast.warning(t('ops:settings_i18n.warn_max_votes_lt_min'))
      return
    }
    setIsSavingConsensus(true)
    try {
      const updated = await systemService.updateConsensusConfig({
        approvalThreshold,
        rejectionThreshold,
        minVotesRequired,
        maxVotesLimit,
        alphaSmoothingFactor,
        weightCorrect,
        penaltyFalse,
        provisionalVoteWeight,
        minSampleBaseline,
        minReliabilityThreshold,
        consecutiveErrorLimit,
        suspensionCooldownDays,
        provisionalMinReliabilityThreshold,
        provisionalConsecutiveErrorLimit,
        provisionalAutoBanEnabled,
        reason: consensusReason.trim() || undefined,
      })
      if (updated) {
        applyConsensusConfig(updated)
        setConsensusLoaded(true)
        setConsensusError(null)
      }
      setConsensusReason('')
      toast.success(t('ops:settings_i18n.toast_consensus_saved'))
    } catch (err: any) {
      toast.error(err?.message || t('ops:settings_i18n.err_save_consensus'))
    } finally {
      setIsSavingConsensus(false)
    }
  }

  const reloadConsensus = useCallback(async () => {
    setIsLoading(true)
    setConsensusError(null)
    try {
      const c = await systemService.getConsensusConfig()
      if (c) {
        applyConsensusConfig(c)
        setConsensusLoaded(true)
        setConsensusError(null)
      }
    } catch (err: any) {
      setConsensusError(err?.message || t('ops:settings_i18n.err_load_consensus'))
      setConsensusLoaded(false)
    } finally {
      setIsLoading(false)
    }
  }, [applyConsensusConfig, t])

  // ── Freshness Rule Helpers ──
  function openEditRuleForm(rule: FreshnessRuleItem) {
    setEditingRuleId(rule.id)
    setEditingRule(rule)
    setRulePeriodDays(rule.freshnessPeriodDays)
    const p = (rule.defaultPriority || 'MEDIUM').toUpperCase()
    setRulePriority(p === 'LOW' || p === 'HIGH' ? p : 'MEDIUM')
    setRuleProximityMeters(rule.maxProximityMeters)
    setRuleDailyLimit(rule.dailySubmissionLimit)
    setRuleReason('')
    setIsRuleFormOpen(true)
  }

  async function handleSaveRule(e: React.FormEvent) {
    e.preventDefault()
    if (editingRuleId == null) return
    setIsSavingRule(true)
    try {
      await systemService.updateFreshnessRule(editingRuleId, {
        freshnessPeriodDays: rulePeriodDays,
        defaultPriority: rulePriority,
        maxProximityMeters: ruleProximityMeters,
        dailySubmissionLimit: ruleDailyLimit,
        reason: ruleReason.trim() || undefined,
      })
      toast.success(t('ops:settings_i18n.toast_rule_updated'))
      setIsRuleFormOpen(false)
      setEditingRuleId(null)
      setEditingRule(null)
      loadSettings()
    } catch (err: any) {
      toast.error(err?.message || t('ops:settings_i18n.err_save_rule'))
    } finally {
      setIsSavingRule(false)
    }
  }

  async function handleToggleRuleActive(rule: FreshnessRuleItem) {
    setTogglingRuleId(rule.id)
    try {
      if (rule.isActive) {
        await systemService.deleteFreshnessRule(rule.id)
        toast.success(t('ops:settings_i18n.toast_rule_disabled'))
      } else {
        await systemService.updateFreshnessRule(rule.id, { isActive: true })
        toast.success(t('ops:settings_i18n.toast_rule_enabled'))
      }
      loadSettings()
    } catch (err: any) {
      toast.error(err?.message || t('ops:settings_i18n.err_toggle_rule'))
    } finally {
      setTogglingRuleId(null)
    }
  }

  // ── Route Matrix Helpers ──
  function handleRouteFieldChange(id: number, field: keyof RouteMatrixItem, val: string | number) {
    setRouteMatrix((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: val } : item))
    )
  }

  async function handleSaveRoutes(e: React.FormEvent) {
    e.preventDefault()
    if (routeMatrix.length === 0) return
    setIsSavingRoutes(true)
    try {
      await Promise.all(
        routeMatrix.map((item) =>
          systemService.updateRouteMatrix(item.id, {
            roadType: item.roadType || item.road_type || undefined,
            defaultLifetimeDays: Number(item.defaultLifetimeDays ?? item.default_lifetime_days ?? 180),
            revalidationThresholdDays: Number(
              item.revalidationThresholdDays ??
              item.revalidation_threshold_days ??
              item.revalThresholdDays ??
              30
            ),
            spatialBufferMeters: Number(item.spatialBufferMeters ?? item.spatial_buffer_meters ?? 15),
            reason: routeReason.trim() || undefined,
          })
        )
      )
      setRouteReason('')
      toast.success(t('ops:settings_i18n.toast_routes_saved'))
      loadSettings()
    } catch (err: any) {
      toast.error(err?.message || t('ops:settings_i18n.err_save_routes'))
    } finally {
      setIsSavingRoutes(false)
    }
  }

  // ── System Parameter Tree & Modal Helpers ──
  const domainGroups = useMemo(() => {
    const query = paramSearch.trim().toLowerCase()
    const map = new Map<
      string,
      { domainKey: string; domainName: string; items: SystemParameterItem[]; treeNodes: ParamTreeNode[] }
    >()

    for (const p of rawParameters) {
      const domainKey = (
        p.domain ||
        (p.key.includes('.') ? p.key.split('.')[0].toUpperCase() : 'INFRASTRUCTURE')
      ).toUpperCase()

      const domainName = formatDomainName(domainKey)

      if (query) {
        const matchesKey = p.key.toLowerCase().includes(query)
        const matchesDesc = (p.description || '').toLowerCase().includes(query)
        const matchesDomain = domainKey.toLowerCase().includes(query) || domainName.toLowerCase().includes(query)
        const matchesVal = String(p.value || '').toLowerCase().includes(query)
        if (!matchesKey && !matchesDesc && !matchesDomain && !matchesVal) {
          continue
        }
      }

      if (!map.has(domainKey)) {
        map.set(domainKey, { domainKey, domainName, items: [], treeNodes: [] })
      }
      map.get(domainKey)!.items.push(p)
    }

    const groups = Array.from(map.values()).sort((a, b) => a.domainName.localeCompare(b.domainName))
    for (const g of groups) {
      g.treeNodes = buildParamTree(g.items)
    }
    return groups
  }, [rawParameters, paramSearch])

  useEffect(() => {
    if (!hasInitializedExpand && domainGroups.length > 0) {
      setExpandedKeys(collectAllFolderKeys(domainGroups))
      setHasInitializedExpand(true)
    }
  }, [domainGroups, hasInitializedExpand])

  const toggleKey = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  const expandAllKeys = () => {
    setExpandedKeys(collectAllFolderKeys(domainGroups))
  }

  const collapseAllKeys = () => {
    setExpandedKeys(new Set())
  }

  async function handleResetAiConfig() {
    setIsResettingAiConfig(true)
    try {
      const res = await AiopsService.resetConfig()
      if (res?.config) {
        setRawParameters((prev) => mergeParametersWithAiConfig(prev, res.config))
      } else {
        const latest = await AiopsService.getConfig()
        setRawParameters((prev) => mergeParametersWithAiConfig(prev, latest))
      }
      setConfirmResetAiOpen(false)
      toast.success(t('ops:settings_i18n.toast_ai_reset'))
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      const detailMsg = typeof detail === 'string' ? detail : undefined
      toast.error(
        detailMsg || err?.message || t('ops:settings_i18n.err_ai_reset')
      )
    } finally {
      setIsResettingAiConfig(false)
    }
  }

  function handleOpenUpdateModal(item: SystemParameterItem) {
    setEditingParam(item)
    setEditValue(typeof item.value === 'object' ? JSON.stringify(item.value) : String(item.value ?? ''))
    setEditDesc(item.description || '')
    setEditReason('')
    setIsParamModalOpen(true)
  }

  function handleCloseModal() {
    setIsParamModalOpen(false)
    setEditingParam(null)
    setEditReason('')
  }

  useEffect(() => {
    if (!isParamModalOpen && !isRuleFormOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isParamModalOpen) handleCloseModal()
        if (isRuleFormOpen) setIsRuleFormOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isParamModalOpen, isRuleFormOpen])

  const initialParamValStr = editingParam
    ? typeof editingParam.value === 'object'
      ? JSON.stringify(editingParam.value)
      : String(editingParam.value ?? '')
    : ''
  const initialParamDescStr = editingParam?.description || ''

  const isParamValueChanged = editValue !== initialParamValStr
  const isParamDescChanged = editDesc !== initialParamDescStr
  const hasParamChanges = isParamValueChanged || isParamDescChanged

  // Compute validation range and allowed values for the active parameter in update modal
  const modalRules = (editingParam?.validationRules || (editingParam as any)?.validation_rules || {}) as Record<string, any>
  let modalRangeMin = typeof modalRules.min === 'number' ? modalRules.min : undefined
  let modalRangeMax = typeof modalRules.max === 'number' ? modalRules.max : undefined
  let modalRangeStep = typeof modalRules.step === 'number' ? modalRules.step : undefined

  if ((modalRangeMin === undefined || modalRangeMax === undefined) && editingParam?.range) {
    const rangeMatch = editingParam.range.match(/^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/)
    if (rangeMatch) {
      if (modalRangeMin === undefined) modalRangeMin = parseFloat(rangeMatch[1])
      if (modalRangeMax === undefined) modalRangeMax = parseFloat(rangeMatch[2])
    }
  }

  const isModalParamInteger = editingParam?.dataType === 'INTEGER'
  if (modalRangeMin !== undefined && modalRangeMax !== undefined && modalRangeStep === undefined) {
    modalRangeStep = isModalParamInteger ? 1 : (modalRangeMax - modalRangeMin <= 2 ? 0.05 : (modalRangeMax - modalRangeMin <= 10 ? 0.1 : 1))
  }

  const rawModalAllowed = modalRules.allowedValues || modalRules.allowed_values
  const modalAllowedValues: string[] | undefined =
    Array.isArray(rawModalAllowed) && rawModalAllowed.length > 0 ? rawModalAllowed.map(String) : undefined

  const isModalBoolean = editingParam?.dataType === 'BOOLEAN' || editValue === 'true' || editValue === 'false'
  const hasModalSlider = !isModalBoolean && modalRangeMin !== undefined && modalRangeMax !== undefined && modalRangeMin < modalRangeMax
  const hasModalDropdown = !isModalBoolean && !hasModalSlider && modalAllowedValues && modalAllowedValues.length > 0

  function handleResetModal() {
    if (!hasParamChanges) return
    setEditValue(initialParamValStr)
    setEditDesc(initialParamDescStr)
    setEditReason('')
  }

  const clampModalValue = (raw: string) => {
    const num = parseFloat(raw)
    if (!isNaN(num) && modalRangeMin !== undefined && modalRangeMax !== undefined) {
      let clamped = Math.min(Math.max(num, modalRangeMin), modalRangeMax)
      if (isModalParamInteger) {
        clamped = Math.round(clamped)
      }
      return clamped.toString()
    }
    return raw
  }

  async function handleUpdateParameter(e: React.FormEvent) {
    e.preventDefault()
    if (!editingParam || !hasParamChanges) return
    let valToSave = editValue.trim()
    if (hasModalSlider) {
      valToSave = clampModalValue(valToSave)
    }
    if (!valToSave) {
      toast.warning(t('ops:settings_i18n.warn_enter_param_value'))
      return
    }
    const targetKey = editingParam.key
    const aiTarget = parseAiEdgeParamKey(targetKey)
    const trimmedDesc = isParamDescChanged && editDesc.trim() ? editDesc.trim() : undefined
    setIsSavingParam(true)
    try {
      if (aiTarget) {
        if (aiTarget.field === 'active_model') {
          toast.warning(t('ops:settings_i18n.warn_active_model_readonly'))
          return
        }
        const parsed = parseTypedAiValue(valToSave, editingParam.dataType)
        if (!parsed.ok) {
          toast.warning(parsed.error)
          return
        }
        if (
          aiTarget.group === 'few_shot_support' &&
          (aiTarget.field === 'min_shots_per_class' || aiTarget.field === 'shots_per_class')
        ) {
          const siblingKey =
            aiTarget.field === 'min_shots_per_class'
              ? 'ai.few_shot_support.shots_per_class'
              : 'ai.few_shot_support.min_shots_per_class'
          const siblingVal = rawParameters.find((p) => p.key === siblingKey)?.value
          const minShots = aiTarget.field === 'min_shots_per_class' ? parsed.value : siblingVal
          const maxShots = aiTarget.field === 'shots_per_class' ? parsed.value : siblingVal
          const shotError = validateShotBounds(minShots, maxShots)
          if (shotError) {
            toast.warning(shotError)
            return
          }
        }
        const updatedGroup = await AiopsService.updateConfigGroup(aiTarget.group, {
          [aiTarget.field]: parsed.value,
        })
        const nextVal =
          updatedGroup && updatedGroup[aiTarget.field] !== undefined
            ? String(updatedGroup[aiTarget.field])
            : String(parsed.value)

        setRawParameters((prev) =>
          prev.map((item) =>
            item.key === targetKey
              ? {
                  ...item,
                  value: nextVal,
                  description: trimmedDesc ?? item.description,
                }
              : item
          )
        )

        toast.success(t('ops:settings_i18n.toast_param_updated', { key: targetKey }))
        setIsParamModalOpen(false)
        setEditingParam(null)

        AiopsService.getConfig()
          .then((cfg) => {
            if (cfg) {
              setRawParameters((prev) => mergeParametersWithAiConfig(prev, cfg))
            }
          })
          .catch(() => {})
        return
      }

      const res: any = await systemService.upsertParameter(targetKey, {
        value: valToSave,
        description: trimmedDesc,
        changeReason: editReason.trim() || t('ops:settings_i18n.default_param_change_reason'),
      })
      const updatedParam: Partial<SystemParameterItem> | undefined = res?.key ? res : res?.data

      // Update tree state immediately from PUT response without waiting for all 6 endpoints in loadSettings()
      setRawParameters((prev) =>
        prev.map((item) =>
          item.key === targetKey
            ? {
                ...item,
                ...(updatedParam && typeof updatedParam === 'object' ? updatedParam : {}),
                value: updatedParam?.value ?? valToSave,
                description:
                  updatedParam?.description !== undefined
                    ? updatedParam.description
                    : trimmedDesc ?? item.description,
              }
            : item
        )
      )

      toast.success(t('ops:settings_i18n.toast_param_updated', { key: targetKey }))
      setIsParamModalOpen(false)
      setEditingParam(null)

      // Silent background sync of parameters list only (preserving live AI Edge params)
      systemService
        .getParameters()
        .then((list) => {
          if (Array.isArray(list)) {
            setRawParameters((prev) => {
              const currentAiParams = prev.filter((p) => parseAiEdgeParamKey(p.key))
              if (currentAiParams.length === 0) return list
              return [
                ...list.filter((p) => !parseAiEdgeParamKey(p.key)),
                ...currentAiParams,
              ]
            })
          }
        })
        .catch(() => {})
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      const detailMsg = Array.isArray(detail)
        ? detail.map((d: any) => d?.msg || JSON.stringify(d)).join('; ')
        : typeof detail === 'string'
          ? detail
          : undefined
      toast.error(detailMsg || err?.message || t('ops:settings_i18n.err_save_param'))
    } finally {
      setIsSavingParam(false)
    }
  }

  // ── Demo Switchboard Helpers ──
  async function handleToggleSwitch(flag: SystemFeatureFlagItem) {
    setTogglingSwitchKey(flag.key)
    try {
      const nextState = !flag.isEnabled
      const metadata =
        flag.key === 'AUTO_ASSIGN_RECAPTURE_EMAIL' || flag.key === 'DEMO_MODE_ACTIVE'
          ? { ...flag.metadata, targetEmail: demoTargetEmail.trim() || 'demo@stm.dev' }
          : flag.metadata
      const updated = await systemService.updateSystemSwitch(flag.key, {
        isEnabled: nextState,
        metadata,
        reason: switchReason.trim() || undefined,
      })
      setSystemSwitches((prev) => {
        const exists = prev.some((item) => item.key === flag.key)
        if (!exists) return [...prev, updated]
        return prev.map((item) => (item.key === flag.key ? { ...item, ...updated } : item))
      })
      const meta = DEMO_SWITCH_LABELS[flag.key]
      const label = meta ? t(meta.titleKey) : flag.key
      toast.success(
        nextState
          ? t('ops:settings_i18n.toast_switch_enabled', { label })
          : t('ops:settings_i18n.toast_switch_disabled', { label })
      )
    } catch (err: any) {
      toast.error(err?.message || t('ops:settings_i18n.err_update_switch'))
    } finally {
      setTogglingSwitchKey(null)
    }
  }

  async function handleEnableDemoMode() {
    setIsBulkTogglingDemo(true)
    try {
      const updatedList = await systemService.enableDemoMode({
        targetEmail: demoTargetEmail.trim() || 'demo@stm.dev',
        reason: switchReason.trim() || undefined,
      })
      setSystemSwitches(updatedList)
      toast.success(t('ops:settings_i18n.toast_demo_enabled'))
    } catch (err: any) {
      toast.error(err?.message || t('ops:settings_i18n.err_enable_demo'))
    } finally {
      setIsBulkTogglingDemo(false)
    }
  }

  async function handleDisableDemoMode() {
    setIsBulkTogglingDemo(true)
    try {
      const updatedList = await systemService.disableDemoMode({
        reason: switchReason.trim() || undefined,
      })
      setSystemSwitches(updatedList)
      toast.success(t('ops:settings_i18n.toast_demo_disabled'))
    } catch (err: any) {
      toast.error(err?.message || t('ops:settings_i18n.err_disable_demo'))
    } finally {
      setIsBulkTogglingDemo(false)
    }
  }

  const isAnyDemoActive = systemSwitches.some((f) => f.isEnabled)

  return (
    <div className="p-4 sm:p-6 lg:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-5 w-full">
      <PageHeader
        title={t('ops:settings_i18n.page_title')}
        actions={
          <button
            type="button"
            onClick={loadSettings}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
            <span>{t('ops:settings_i18n.btn_refresh')}</span>
          </button>
        }
      />

      {/* Sleek Segmented Tab Navigation Bar - Compact, Icon-Free, Never Wraps */}
      <div className="p-1 bg-neutral-100 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-white/10 rounded-xl inline-flex items-center gap-1 shadow-2xs max-w-full overflow-x-auto flex-nowrap scrollbar-none">
        {/* Tab 1: Consensus */}
        <button
          type="button"
          onClick={() => setActiveTab('consensus')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'consensus'
            ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
        >
          <span>{t('ops:settings_i18n.tab_consensus')}</span>
        </button>

        {/* Tab 2: Sign Categories (Thời hạn theo loại biển) */}
        <button
          type="button"
          onClick={() => setActiveTab('freshness')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'freshness'
            ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
        >
          <span>{t('ops:settings_i18n.tab_freshness')}</span>
        </button>

        {/* Tab 3: Road Types (Thời hạn theo loại đường) */}
        <button
          type="button"
          onClick={() => setActiveTab('routes')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'routes'
            ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
        >
          <span>{t('ops:settings_i18n.tab_routes')}</span>
        </button>

        {/* Tab 4: System parameters */}
        <button
          type="button"
          onClick={() => setActiveTab('parameters')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'parameters'
            ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
        >
          <span>{t('ops:settings_i18n.tab_parameters')}</span>
        </button>

        {/* Tab 4: Demo mode */}
        <button
          type="button"
          onClick={() => setActiveTab('demo_mode')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'demo_mode'
            ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
        >
          <span>{t('ops:settings_i18n.tab_demo_mode')}</span>
          {isAnyDemoActive && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
          )}
        </button>
      </div>

      {/* Main Content */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-6">
        {/* TAB 1: Consensus Configuration */}
        {activeTab === 'consensus' && (
          isLoading && !consensusLoaded && !consensusError ? (
            <div className="space-y-6 animate-pulse">
              <div className="space-y-2">
                <div className="h-5 w-52 bg-gray-200 dark:bg-white/10 rounded-lg" />
                <div className="h-3 w-96 bg-gray-100 dark:bg-white/5 rounded-lg" />
              </div>

              <div className="space-y-3">
                <div className="h-3.5 w-48 bg-gray-200 dark:bg-white/10 rounded" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl space-y-2.5 border border-gray-200/60 dark:border-white/5">
                      <div className="h-3.5 w-32 bg-gray-200 dark:bg-white/10 rounded" />
                      <div className="h-9 w-full bg-gray-200/60 dark:bg-white/10 rounded-lg" />
                      <div className="h-2.5 w-48 bg-gray-100 dark:bg-white/5 rounded" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="h-3.5 w-56 bg-gray-200 dark:bg-white/10 rounded" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-2 border border-gray-200/60 dark:border-white/5">
                      <div className="h-3 w-36 bg-gray-200 dark:bg-white/10 rounded" />
                      <div className="h-9 w-full bg-gray-200/60 dark:bg-white/10 rounded-lg" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : !consensusLoaded && consensusError ? (
            <div className="py-14 px-6 flex flex-col items-center justify-center text-center gap-4">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t('ops:settings_i18n.consensus_load_failed')}
              </p>
              <button
                type="button"
                onClick={reloadConsensus}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#007b8b] hover:bg-[#00606d] text-white shadow-2xs transition-colors cursor-pointer"
              >
                {t('ops:settings_i18n.btn_retry')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveConsensus} className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.consensus_title')}
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('ops:settings_i18n.consensus_desc')}
                </p>
              </div>

              {/* Group 1: Approval & Vote Quorums */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                  {t('ops:settings_i18n.consensus_group_thresholds')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl space-y-2 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_approval_threshold')}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={approvalThreshold}
                      onChange={(e) => setApprovalThreshold(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#007b8b]/30 focus:border-[#007b8b]"
                    />
                    <p className="text-[11px] text-gray-400">
                      {t('ops:settings_i18n.desc_approval_threshold')}
                    </p>
                  </div>

                  <div className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl space-y-2 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_rejection_threshold')}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      max="-0.1"
                      value={rejectionThreshold}
                      onChange={(e) => setRejectionThreshold(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#007b8b]/30 focus:border-[#007b8b]"
                    />
                    <p className="text-[11px] text-gray-400">
                      {t('ops:settings_i18n.desc_rejection_threshold')}
                    </p>
                  </div>

                  <div className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl space-y-2 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_min_votes')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={minVotesRequired}
                      onChange={(e) => setMinVotesRequired(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#007b8b]/30 focus:border-[#007b8b]"
                    />
                    <p className="text-[11px] text-gray-400">
                      {t('ops:settings_i18n.desc_min_votes')}
                    </p>
                  </div>

                  <div className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl space-y-2 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_max_votes')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={maxVotesLimit}
                      onChange={(e) => setMaxVotesLimit(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#007b8b]/30 focus:border-[#007b8b]"
                    />
                    <p className="text-[11px] text-gray-400">
                      {t('ops:settings_i18n.desc_max_votes')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Group 2: Reviewer Weights & Discipline */}
              <div className="pt-4 border-t border-gray-200 dark:border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                  {t('ops:settings_i18n.consensus_group_weights')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_weight_correct')}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={weightCorrect}
                      onChange={(e) => setWeightCorrect(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>

                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_penalty_false')}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={penaltyFalse}
                      onChange={(e) => setPenaltyFalse(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>

                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_alpha_smoothing')}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="1"
                      value={alphaSmoothingFactor}
                      onChange={(e) => setAlphaSmoothingFactor(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>

                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_provisional_vote_weight')}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="2"
                      value={provisionalVoteWeight}
                      onChange={(e) => setProvisionalVoteWeight(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>

                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_min_sample_baseline')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={minSampleBaseline}
                      onChange={(e) => setMinSampleBaseline(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>

                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_min_reliability')}
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="100"
                      value={minReliabilityThreshold}
                      onChange={(e) => setMinReliabilityThreshold(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>

                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_consecutive_error_limit')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={consecutiveErrorLimit}
                      onChange={(e) => setConsecutiveErrorLimit(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>

                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_suspension_days')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={suspensionCooldownDays}
                      onChange={(e) => setSuspensionCooldownDays(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>
                </div>
              </div>

              {/* Group 3: Provisional Reviewer Autoban Governance */}
              <div className="pt-4 border-t border-gray-200 dark:border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                  {t('ops:settings_i18n.consensus_group_provisional')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  {/* Toggle: Tự động cấm tài khoản mới */}
                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-2 border border-gray-200/60 dark:border-white/5 flex flex-col justify-between">
                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-300">
                        {t('ops:settings_i18n.lbl_provisional_autoban')}
                      </label>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {t('ops:settings_i18n.desc_provisional_autoban')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setProvisionalAutoBanEnabled(true)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${provisionalAutoBanEnabled
                          ? 'bg-[#007b8b] text-white'
                          : 'bg-white dark:bg-[#061115] text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-white/10 hover:bg-gray-50'
                          }`}
                      >
                        {t('ops:settings_i18n.btn_on')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setProvisionalAutoBanEnabled(false)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${!provisionalAutoBanEnabled
                          ? 'bg-red-600 text-white'
                          : 'bg-white dark:bg-[#061115] text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-white/10 hover:bg-gray-50'
                          }`}
                      >
                        {t('ops:settings_i18n.btn_off')}
                      </button>
                    </div>
                  </div>

                  {/* Input: Ngưỡng uy tín tối thiểu tài khoản mới */}
                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_provisional_min_reliability')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={provisionalMinReliabilityThreshold}
                        onChange={(e) => setProvisionalMinReliabilityThreshold(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                      />
                      <span className="absolute right-3 top-2 text-xs text-gray-400 font-bold">%</span>
                    </div>
                    <p className="text-[11px] text-gray-400">
                      {t('ops:settings_i18n.desc_provisional_min_reliability')}
                    </p>
                  </div>

                  {/* Input: Giới hạn đánh giá sai liên tiếp */}
                  <div className="p-3.5 bg-gray-50 dark:bg-white/5 rounded-xl space-y-1.5 border border-gray-200/60 dark:border-white/5">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_provisional_consecutive_errors')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={provisionalConsecutiveErrorLimit}
                      onChange={(e) => setProvisionalConsecutiveErrorLimit(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                    <p className="text-[11px] text-gray-400">
                      {t('ops:settings_i18n.desc_provisional_consecutive_errors')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Save Footer */}
              <div className="pt-4 border-t border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  type="text"
                  value={consensusReason}
                  onChange={(e) => setConsensusReason(e.target.value)}
                  placeholder={t('ops:settings_i18n.placeholder_reason_update')}
                  className="flex-1 px-3.5 py-2 bg-gray-50 dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
                />
                <button
                  type="submit"
                  disabled={isSavingConsensus}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#007b8b] hover:bg-[#00606d] text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-colors duration-150 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isSavingConsensus && (
                    <CircleNotch size={16} className="animate-spin" />
                  )}
                  <span>
                    {isSavingConsensus
                      ? t('ops:settings_i18n.btn_updating')
                      : t('ops:settings_i18n.btn_update_consensus')}
                  </span>
                </button>
              </div>
            </form>
          ))}

        {/* TAB 2: Freshness Rules */}
        {activeTab === 'freshness' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                {t('ops:settings_i18n.freshness_title')}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {t('ops:settings_i18n.freshness_desc')}
              </p>
            </div>

            {/* Freshness Rules Table */}
            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-100 dark:bg-white/5 uppercase text-[10px] font-bold text-gray-500 dark:text-gray-400">
                  <tr>
                    <th className="px-3.5 py-2.5">{t('ops:settings_i18n.th_sign_category')}</th>
                    <th className="px-3.5 py-2.5">{t('ops:settings_i18n.th_recapture_cycle')}</th>
                    <th className="px-3.5 py-2.5">{t('ops:settings_i18n.th_priority')}</th>
                    <th className="px-3.5 py-2.5">{t('ops:settings_i18n.th_radius')}</th>
                    <th className="px-3.5 py-2.5">{t('ops:settings_i18n.th_daily_limit')}</th>
                    <th className="px-3.5 py-2.5 text-center">{t('ops:settings_i18n.th_status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {freshnessRules.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                        {t('ops:settings_i18n.empty_freshness_rules')}
                      </td>
                    </tr>
                  ) : (
                    freshnessRules.map((rule) => {
                      const pri = PRIORITY_LABELS[String(rule.defaultPriority).toUpperCase()] || PRIORITY_LABELS.MEDIUM
                      return (
                        <tr
                          key={rule.id}
                          onClick={() => openEditRuleForm(rule)}
                          className="hover:bg-teal-50/50 dark:hover:bg-white/5 cursor-pointer transition-colors group"
                          title={t('ops:settings_i18n.click_to_edit')}
                        >
                          <td className="px-3.5 py-3 font-semibold text-gray-900 dark:text-white group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de]">
                            {getCategoryDisplayName(rule, categories)}
                          </td>
                          <td className="px-3.5 py-3 font-mono font-medium">
                            {t('ops:settings_i18n.days_count', { count: rule.freshnessPeriodDays })}
                          </td>
                          <td className="px-3.5 py-3">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${pri.className}`}>
                              {t(pri.labelKey)}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 font-mono">{rule.maxProximityMeters}m</td>
                          <td className="px-3.5 py-3 font-mono">{rule.dailySubmissionLimit}</td>
                          <td className="px-3.5 py-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              disabled={togglingRuleId === rule.id}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleToggleRuleActive(rule)
                              }}
                              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 ${rule.isActive
                                ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'bg-gray-100 hover:bg-gray-200 text-gray-600 dark:bg-white/10 dark:text-gray-400'
                                }`}
                              title={
                                rule.isActive
                                  ? t('ops:settings_i18n.click_to_disable')
                                  : t('ops:settings_i18n.click_to_enable')
                              }
                            >
                              {rule.isActive
                                ? t('ops:settings_i18n.status_active')
                                : t('ops:settings_i18n.status_inactive')}
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Route Matrix */}
        {activeTab === 'routes' && (
          <form onSubmit={handleSaveRoutes} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.routes_title')}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('ops:settings_i18n.routes_desc')}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-100 dark:bg-white/5 uppercase text-[10px] font-bold text-gray-500 dark:text-gray-400">
                  <tr>
                    <th className="px-4 py-3">{t('ops:settings_i18n.th_road')}</th>
                    <th className="px-4 py-3 text-center">{t('ops:settings_i18n.th_type_code')}</th>
                    <th className="px-4 py-3 text-center">{t('ops:settings_i18n.th_lifetime')}</th>
                    <th className="px-4 py-3 text-center">{t('ops:settings_i18n.th_recapture_trigger')}</th>
                    <th className="px-4 py-3 text-center">{t('ops:settings_i18n.th_buffer')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {routeMatrix.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center font-sans text-gray-400">
                        {t('ops:settings_i18n.empty_route_matrix')}
                      </td>
                    </tr>
                  ) : (
                    routeMatrix.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                        <td className="px-4 py-3 font-sans font-bold text-gray-900 dark:text-white">
                          {getRouteDisplayName(item)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="text"
                            value={item.roadType ?? item.road_type ?? ''}
                            onChange={(e) => handleRouteFieldChange(item.id, 'roadType', e.target.value)}
                            className="w-32 px-2.5 py-1.5 text-center uppercase font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-xs focus:outline-none focus:border-[#007b8b]"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max="2000"
                            value={item.defaultLifetimeDays ?? item.default_lifetime_days ?? 180}
                            onChange={(e) =>
                              handleRouteFieldChange(item.id, 'defaultLifetimeDays', Number(e.target.value))
                            }
                            className="w-24 px-2.5 py-1.5 text-center font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-xs focus:outline-none focus:border-[#007b8b]"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max="365"
                            value={
                              item.revalidationThresholdDays ??
                              item.revalidation_threshold_days ??
                              item.revalThresholdDays ??
                              30
                            }
                            onChange={(e) =>
                              handleRouteFieldChange(item.id, 'revalidationThresholdDays', Number(e.target.value))
                            }
                            className="w-24 px-2.5 py-1.5 text-center font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-xs focus:outline-none focus:border-[#007b8b]"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max="500"
                            value={item.spatialBufferMeters ?? item.spatial_buffer_meters ?? 15}
                            onChange={(e) =>
                              handleRouteFieldChange(item.id, 'spatialBufferMeters', Number(e.target.value))
                            }
                            className="w-24 px-2.5 py-1.5 text-center font-mono font-bold bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-xs focus:outline-none focus:border-[#007b8b]"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {routeMatrix.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <input
                  type="text"
                  value={routeReason}
                  onChange={(e) => setRouteReason(e.target.value)}
                  placeholder={t('ops:settings_i18n.placeholder_reason_update')}
                  className="flex-1 px-3.5 py-2 bg-gray-50 dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
                />
                <button
                  type="submit"
                  disabled={isSavingRoutes}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#007b8b] hover:bg-[#00606d] text-white text-xs font-bold rounded-xl shadow-sm transition-colors duration-150 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isSavingRoutes && (
                    <CircleNotch size={15} className="animate-spin" />
                  )}
                  <span>
                    {isSavingRoutes
                      ? t('ops:settings_i18n.btn_saving')
                      : t('ops:settings_i18n.btn_save_routes')}
                  </span>
                </button>
              </div>
            )}
          </form>
        )}

        {/* TAB 3: Global System Parameters */}
        {activeTab === 'parameters' && (
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.params_title')}
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {t('ops:settings_i18n.params_desc')}
                </p>
              </div>

              <div className="flex items-center flex-wrap sm:flex-nowrap gap-2">
                <button
                  type="button"
                  onClick={expandAllKeys}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                >
                  {t('ops:settings_i18n.btn_expand_all')}
                </button>
                <button
                  type="button"
                  onClick={collapseAllKeys}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                >
                  {t('ops:settings_i18n.btn_collapse_all')}
                </button>

                {!confirmResetAiOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetAiOpen(true)}
                    disabled={isResettingAiConfig}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {t('ops:settings_i18n.btn_reset_ai_params')}
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-500/40 px-2 py-1 rounded-lg text-xs font-mono shrink-0">
                    <span className="text-rose-700 dark:text-rose-300 font-bold">
                      {t('ops:settings_i18n.confirm_reset_ai_label')}
                    </span>
                    <button
                      type="button"
                      onClick={handleResetAiConfig}
                      disabled={isResettingAiConfig}
                      className="px-2 py-0.5 bg-rose-600 text-white rounded font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isResettingAiConfig ? '...' : t('ops:settings_i18n.btn_yes')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetAiOpen(false)}
                      disabled={isResettingAiConfig}
                      className="px-1.5 py-0.5 text-gray-600 dark:text-gray-400 hover:underline cursor-pointer"
                    >
                      {t('ops:settings_i18n.btn_cancel')}
                    </button>
                  </div>
                )}

                {/* Thanh tìm kiếm đặt ngay sau 2 nút mở rộng và thu gọn */}
                <div className="relative flex items-center min-w-[220px] sm:w-64">
                  <input
                    type="text"
                    placeholder={t('ops:settings_i18n.search_params_placeholder')}
                    value={paramSearch}
                    onChange={(e) => setParamSearch(e.target.value)}
                    className="w-full pl-3 pr-7 py-1.5 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-xs focus:outline-none focus:border-[#007b8b] transition-colors"
                  />
                  {paramSearch && (
                    <button
                      type="button"
                      onClick={() => setParamSearch('')}
                      className="absolute right-2 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                      aria-label={t('ops:settings_i18n.aria_clear')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Tree View */}
            <div className="bg-white dark:bg-[#061115] rounded-xl border border-gray-200 dark:border-white/10 p-4 font-sans select-none">
              {domainGroups.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  {t('ops:settings_i18n.empty_params')}
                </div>
              ) : (
                <div className="relative pl-1">
                  {domainGroups.map((group, groupIdx) => {
                    const isFirstGroup = groupIdx === 0
                    const isLastGroup = groupIdx === domainGroups.length - 1
                    const isExpanded = expandedKeys.has(group.domainKey)

                    return (
                      <div key={group.domainKey} className="relative">
                        {/* Vertical trunk line connecting domain to domain */}
                        <span
                          className={`absolute left-[7px] w-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none ${isFirstGroup && isLastGroup
                            ? 'hidden'
                            : isFirstGroup
                              ? 'top-[14px] bottom-0'
                              : isLastGroup
                                ? 'top-0 h-[14px]'
                                : 'top-0 bottom-0'
                            }`}
                        />

                        {/* Horizontal branch line from trunk to domain toggle */}
                        <span className="absolute left-[7px] top-[14px] w-[13px] h-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none" />

                        {/* Domain Header Row */}
                        <div
                          onClick={() => toggleKey(group.domainKey)}
                          className="relative ml-[20px] flex items-center justify-between py-1 pl-0 pr-1.5 rounded-md hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
                        >
                          {/* Drop line from domain toggle button down to children */}
                          {isExpanded && (
                            <span className="absolute left-[8px] top-[22px] bottom-0 w-px bg-gray-300 dark:bg-white/20 z-10 pointer-events-none" />
                          )}
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                toggleKey(group.domainKey)
                              }}
                              className="w-4 h-4 shrink-0 flex items-center justify-center border border-gray-400 dark:border-white/30 rounded-xs bg-white dark:bg-[#061115] text-gray-700 dark:text-gray-200 font-mono text-[10px] font-bold select-none cursor-pointer hover:border-gray-600 transition-colors"
                              aria-label={isExpanded ? t('ops:settings_i18n.aria_collapse') : t('ops:settings_i18n.aria_expand')}
                            >
                              {isExpanded ? '−' : '+'}
                            </button>
                            <span className="text-left font-semibold text-xs text-gray-900 dark:text-white group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] transition-colors truncate">
                              {group.domainName}
                            </span>
                            <span className="text-[11px] text-gray-400 dark:text-gray-500 font-normal">
                              {t('ops:settings_i18n.parameters_count', { count: group.items.length })}
                            </span>
                          </div>
                        </div>

                        {/* Expanded child parameters and sub-folders */}
                        {isExpanded && group.treeNodes && group.treeNodes.length > 0 && (
                          <div className="relative space-y-0.5 mt-0 mb-0.5" style={{ marginLeft: '28px' }}>
                            {group.treeNodes.map((child, idx) => (
                              <ParamTreeItem
                                key={child.id}
                                node={child}
                                isLast={idx === group.treeNodes.length - 1}
                                domainKey={group.domainKey}
                                expandedKeys={expandedKeys}
                                onToggle={toggleKey}
                                onSelectParam={handleOpenUpdateModal}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: Dynamic Demo Switchboard */}
        {activeTab === 'demo_mode' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.demo_title')}
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {t('ops:settings_i18n.demo_desc')}
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${isAnyDemoActive
                  ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                  : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                  }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${isAnyDemoActive ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                    }`}
                />
                <span>
                  {isAnyDemoActive
                    ? t('ops:settings_i18n.demo_badge_active')
                    : t('ops:settings_i18n.demo_badge_standard')}
                </span>
              </span>
            </div>

            {/* Master Controls Card */}
            <div className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-200/80 dark:border-white/10 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    {t('ops:settings_i18n.lbl_demo_target_email')}
                  </label>
                  <input
                    type="email"
                    value={demoTargetEmail}
                    onChange={(e) => setDemoTargetEmail(e.target.value)}
                    placeholder="demo@stm.dev"
                    className="w-full px-3 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/30 focus:border-[#007b8b]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    {t('ops:settings_i18n.lbl_change_reason')}
                  </label>
                  <input
                    type="text"
                    value={switchReason}
                    onChange={(e) => setSwitchReason(e.target.value)}
                    placeholder={t('ops:settings_i18n.placeholder_reason_update')}
                    className="w-full px-3 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/30 focus:border-[#007b8b]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isBulkTogglingDemo}
                  onClick={handleEnableDemoMode}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors duration-150 cursor-pointer disabled:opacity-50"
                >
                  {isBulkTogglingDemo && <CircleNotch size={14} className="animate-spin" />}
                  <span>{t('ops:settings_i18n.btn_enable_all_demo')}</span>
                </button>

                <button
                  type="button"
                  disabled={isBulkTogglingDemo}
                  onClick={handleDisableDemoMode}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white text-xs font-bold transition-colors duration-150 cursor-pointer disabled:opacity-50"
                >
                  {isBulkTogglingDemo && <CircleNotch size={14} className="animate-spin" />}
                  <span>{t('ops:settings_i18n.btn_restore_standard')}</span>
                </button>
              </div>
            </div>

            {/* Granular Switches List */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {t('ops:settings_i18n.demo_switches_heading')}
              </h3>

              {isLoading && systemSwitches.length === 0 ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-gray-400">
                  <CircleNotch size={16} className="animate-spin text-[#007b8b]" />
                  <span>{t('ops:settings_i18n.loading_switches')}</span>
                </div>
              ) : systemSwitches.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-center text-xs text-gray-500 dark:text-gray-400">
                  {t('ops:settings_i18n.empty_switches')}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {systemSwitches.map((flag) => {
                    const meta = DEMO_SWITCH_LABELS[flag.key]
                    const title = meta ? t(meta.titleKey) : flag.name || flag.key
                    const desc = meta ? t(meta.descKey) : flag.description || ''
                    const isRowLoading = togglingSwitchKey === flag.key || isBulkTogglingDemo

                    return (
                      <div
                        key={flag.key}
                        className={`p-4 rounded-xl border transition-colors flex items-center justify-between gap-4 ${flag.isEnabled
                          ? 'bg-amber-50/50 dark:bg-amber-500/5 border-amber-200/80 dark:border-amber-500/20'
                          : 'bg-gray-50/70 dark:bg-white/[0.02] border-gray-200/70 dark:border-white/10'
                          }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-gray-900 dark:text-white">
                              {title}
                            </span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-200/70 dark:bg-white/10 text-gray-600 dark:text-gray-400">
                              {flag.key}
                            </span>
                          </div>
                          {desc && (
                            <p className="text-xs text-gray-500 dark:text-gray-400">{desc}</p>
                          )}
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={flag.isEnabled}
                          disabled={isRowLoading}
                          onClick={() => handleToggleSwitch(flag)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${flag.isEnabled ? 'bg-amber-500' : 'bg-gray-300 dark:bg-white/20'
                            }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${flag.isEnabled ? 'translate-x-6' : 'translate-x-1'
                              }`}
                          />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {activeTab === 'demo_mode' && (
        <div className="space-y-6">
          <HardDeleteSignTypeSection />
          <HardDeleteModelVersionSection />
          <DemoSignsMapSection />
        </div>
      )}

      {/* ─── Modal: Cập nhật tham số ─── */}
      {isParamModalOpen && editingParam && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={handleCloseModal}
          >
            <div
              className="bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 text-xs"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header: Chỉ có nút đóng ở trên */}
              <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-white/10">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.modal_update_param_title')}
                </h3>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  aria-label={t('ops:settings_i18n.btn_close')}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <form onSubmit={handleUpdateParameter} className="space-y-3.5">
                {/* Thông tin tham số */}
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5 space-y-2.5">
                  <div>
                    <span className="block text-[11px] text-gray-500 dark:text-gray-400 font-medium mb-0.5">
                      {t('ops:settings_i18n.lbl_param_key')}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] break-all select-all">
                      {editingParam.key}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-gray-200/60 dark:border-white/10 grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="block text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                        {t('ops:settings_i18n.lbl_domain')}
                      </span>
                      <span className="font-semibold text-gray-800 dark:text-gray-200 text-xs">
                        {formatDomainName(editingParam.domain || (editingParam.key.includes('.') ? editingParam.key.split('.')[0] : ''))}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                        {t('ops:settings_i18n.lbl_data_type')}
                      </span>
                      <span className="font-semibold text-gray-800 dark:text-gray-200 text-xs">
                        {getDataTypeName(editingParam.dataType)}
                      </span>
                    </div>
                    {!hasModalSlider && !hasModalDropdown && editingParam.range && (
                      <div className="col-span-2">
                        <span className="block text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                          {t('ops:settings_i18n.lbl_allowed_range')}
                        </span>
                        <span className="font-mono text-[11px] text-[#007b8b] dark:text-[#00c4de] font-semibold">
                          {editingParam.range}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Nhập giá trị */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    {t('ops:settings_i18n.lbl_value')}
                  </label>
                  {isModalBoolean ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditValue('true')}
                        className={`px-4 py-2 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer ${editValue === 'true'
                          ? 'bg-[#007b8b] text-white border-[#007b8b]'
                          : 'bg-white dark:bg-[#061115] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:bg-gray-50'
                          }`}
                      >
                        true
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditValue('false')}
                        className={`px-4 py-2 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer ${editValue === 'false'
                          ? 'bg-[#007b8b] text-white border-[#007b8b]'
                          : 'bg-white dark:bg-[#061115] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:bg-gray-50'
                          }`}
                      >
                        false
                      </button>
                    </div>
                  ) : hasModalDropdown ? (
                    <CustomSelect
                      value={editValue}
                      onChange={(val) => setEditValue(val)}
                      options={modalAllowedValues!.map((opt) => ({ value: opt, label: opt }))}
                      size="sm"
                      portal={true}
                      className="w-full"
                      buttonClassName="rounded-lg py-2"
                    />
                  ) : hasModalSlider ? (
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-mono font-medium text-gray-400 dark:text-gray-500 select-none shrink-0 min-w-[24px] text-right">
                        {modalRangeMin}
                      </span>
                      <input
                        type="range"
                        min={modalRangeMin}
                        max={modalRangeMax}
                        step={isModalParamInteger ? 1 : modalRangeStep}
                        value={Number(editValue) || modalRangeMin}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="flex-1 h-2 bg-gray-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#007b8b]"
                      />
                      <span className="text-[11px] font-mono font-medium text-gray-400 dark:text-gray-500 select-none shrink-0 min-w-[24px]">
                        {modalRangeMax}
                      </span>
                      <input
                        type="number"
                        min={modalRangeMin}
                        max={modalRangeMax}
                        step={isModalParamInteger ? 1 : 'any'}
                        value={editValue}
                        onKeyDown={(e) => {
                          if (isModalParamInteger && (e.key === '.' || e.key === ',' || e.key === 'e' || e.key === 'E')) {
                            e.preventDefault()
                          }
                        }}
                        onChange={(e) => {
                          let val = e.target.value
                          if (isModalParamInteger) {
                            val = val.replace(/[^0-9-]/g, '')
                          }
                          setEditValue(val)
                        }}
                        onBlur={() => setEditValue(clampModalValue(editValue))}
                        className="w-20 px-2.5 py-1.5 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg font-mono font-semibold text-xs text-right focus:outline-none focus:border-[#007b8b]"
                      />
                    </div>
                  ) : (
                    <input
                      type={isModalParamInteger ? 'number' : 'text'}
                      step={isModalParamInteger ? '1' : undefined}
                      value={editValue}
                      onKeyDown={(e) => {
                        if (isModalParamInteger && (e.key === '.' || e.key === ',' || e.key === 'e' || e.key === 'E')) {
                          e.preventDefault()
                        }
                      }}
                      onChange={(e) => {
                        let val = e.target.value
                        if (isModalParamInteger) {
                          val = val.replace(/[^0-9-]/g, '')
                        }
                        setEditValue(val)
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg font-mono font-semibold text-xs focus:outline-none focus:border-[#007b8b]"
                    />
                  )}
                </div>

                {/* Nhập mô tả */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    {t('ops:settings_i18n.lbl_description')}
                  </label>
                  <input
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-xs focus:outline-none focus:border-[#007b8b]"
                  />
                </div>

                {/* Nhập lý do thay đổi */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    {t('ops:settings_i18n.lbl_change_reason')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('ops:settings_i18n.placeholder_operational_justification')}
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-xs focus:outline-none focus:border-[#007b8b]"
                  />
                </div>

                {/* Footer: 2 nút cập nhật và đặt lại, chỉ bấm khi có thay đổi */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={handleResetModal}
                    disabled={!hasParamChanges || isSavingParam}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {t('ops:settings_i18n.btn_reset')}
                  </button>
                  <button
                    type="submit"
                    disabled={!hasParamChanges || isSavingParam}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {isSavingParam && <CircleNotch size={13} className="animate-spin" />}
                    <span>
                      {isSavingParam
                        ? t('ops:settings_i18n.btn_updating')
                        : t('ops:settings_i18n.btn_update')}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal Thêm mới hoặc Cập nhật loại biển báo */}
      {isRuleFormOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsRuleFormOpen(false)
                setEditingRule(null)
                setEditingRuleId(null)
              }
            }}
          >
            <div
              className="relative w-full max-w-lg bg-white dark:bg-[#0A171C] rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-white/10">
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    {t('ops:settings_i18n.modal_update_rule_title')}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {t('ops:settings_i18n.modal_update_rule_desc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsRuleFormOpen(false)
                    setEditingRule(null)
                    setEditingRuleId(null)
                  }}
                  aria-label={t('ops:settings_i18n.btn_close')}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSaveRule} className="space-y-4 text-xs">
                {editingRule && (
                  <div className="p-3 bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-200/70 dark:border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block">
                        {t('ops:settings_i18n.th_sign_category')}
                      </span>
                      <span className="text-sm font-bold text-gray-900 dark:text-white mt-0.5 block">
                        {getCategoryDisplayName(editingRule, categories)}
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${editingRule.isActive
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400'
                        }`}
                    >
                      {editingRule.isActive
                        ? t('ops:settings_i18n.status_active')
                        : t('ops:settings_i18n.status_inactive')}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Hạn chụp lại với inline suffix ngày */}
                  <div className="space-y-1">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.th_recapture_cycle')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        required
                        value={rulePeriodDays}
                        onChange={(e) => setRulePeriodDays(Number(e.target.value))}
                        className="w-full pl-3 pr-14 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg font-mono font-bold focus:outline-none focus:border-[#007b8b]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none select-none">
                        {t('ops:settings_i18n.unit_days')}
                      </span>
                    </div>
                  </div>

                  {/* Mức ưu tiên */}
                  <div className="space-y-1">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.th_priority')}
                    </label>
                    <CustomSelect
                      value={rulePriority}
                      onChange={(val) => setRulePriority(val as FreshnessRulePriority)}
                      options={[
                        { value: 'LOW', label: t('ops:settings_i18n.priority_low') },
                        { value: 'MEDIUM', label: t('ops:settings_i18n.priority_medium') },
                        { value: 'HIGH', label: t('ops:settings_i18n.priority_high') },
                      ]}
                      size="sm"
                      portal={true}
                      className="w-full"
                      buttonClassName="rounded-lg py-2"
                    />
                  </div>

                  {/* Bán kính với inline suffix m */}
                  <div className="space-y-1">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.th_radius')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="5"
                        max="500"
                        required
                        value={ruleProximityMeters}
                        onChange={(e) => setRuleProximityMeters(Number(e.target.value))}
                        className="w-full pl-3 pr-10 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg font-mono font-bold focus:outline-none focus:border-[#007b8b]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none select-none">
                        m
                      </span>
                    </div>
                  </div>

                  {/* Giới hạn mỗi ngày với inline suffix ảnh/ngày */}
                  <div className="space-y-1">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_daily_limit')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max="50"
                        required
                        value={ruleDailyLimit}
                        onChange={(e) => setRuleDailyLimit(Number(e.target.value))}
                        className="w-full pl-3 pr-18 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg font-mono font-bold focus:outline-none focus:border-[#007b8b]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none select-none">
                        {t('ops:settings_i18n.unit_photos_per_day')}
                      </span>
                    </div>
                  </div>

                  {/* Lý do thay đổi */}
                  <div className="space-y-1 sm:col-span-2">
                    <label className="block font-semibold text-gray-700 dark:text-gray-300">
                      {t('ops:settings_i18n.lbl_change_reason')}
                    </label>
                    <input
                      type="text"
                      value={ruleReason}
                      onChange={(e) => setRuleReason(e.target.value)}
                      placeholder={t('ops:settings_i18n.placeholder_rule_reason')}
                      className="w-full px-3 py-2 bg-white dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRuleFormOpen(false)
                      setEditingRule(null)
                      setEditingRuleId(null)
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    {t('ops:settings_i18n.btn_cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingRule}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isSavingRule && <CircleNotch size={13} className="animate-spin" />}
                    <span>
                      {isSavingRule
                        ? t('ops:settings_i18n.btn_saving')
                        : t('ops:settings_i18n.btn_save_changes')}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
