import { lazy, Suspense } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'

const CandidateDetailPage = lazy(() => import('@/features/candidates/CandidateDetailPage'))
const TaskDetailPage = lazy(() => import('@/features/tasks/TaskDetailPage'))

export const BOUNTY_BOARD_RETURN_STORAGE_KEY = 'stm_ops_bounty_board_return'

function DetailFallback() {
  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full flex items-center justify-center min-h-[50vh]">
      <CircleNotch size={20} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
    </div>
  )
}

export default function BountyQuestDetailPage() {
  const { targetType } = useParams<{ targetType: string; targetId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation('ops')
  const backUrl = (location.state as { backTo?: string } | null)?.backTo || '/bounty-board'

  if (targetType === 'CANDIDATE_VALIDATION') {
    return (
      <Suspense fallback={<DetailFallback />}>
        <CandidateDetailPage />
      </Suspense>
    )
  }

  if (targetType === 'REVALIDATION_TASK') {
    return (
      <Suspense fallback={<DetailFallback />}>
        <TaskDetailPage />
      </Suspense>
    )
  }

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          {t('ops:tasks_i18n.quest_type_not_found')}
        </p>
        <button
          type="button"
          onClick={() => navigate(backUrl)}
          className="px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-bold hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
        >
          ← {t('ops:tasks_i18n.back')}
        </button>
      </div>
    </div>
  )
}
