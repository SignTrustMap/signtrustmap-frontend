import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { DailyTaskItem, MissionsOverviewResponse } from '@/api/services/daily-tasks.service'

interface WalletMissionsTabProps {
  isDark: boolean
  missions: MissionsOverviewResponse | null
  dailyTasks: DailyTaskItem[]
  currentStreak: number
  claimingTaskId: number | null
  onClaimTaskReward: (task: DailyTaskItem) => void
}

/**
 * Contributor missions tab showing streak progress, weekly goal, and daily tasks.
 */
export function WalletMissionsTab({
  isDark,
  missions,
  dailyTasks,
  currentStreak,
  claimingTaskId,
  onClaimTaskReward,
}: WalletMissionsTabProps) {
  const { t } = useTranslation('common')

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Column (5 cols): Combined Streak & Weekly Challenges */}
      <div className="lg:col-span-5 h-full">
        <div
          className={`rounded-2xl border p-6 shadow-xs h-full flex flex-col justify-between ${
            isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
          }`}
        >
          <div className="space-y-5">
            {/* Streak Challenge */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white">
                    {missions?.streak?.title || t('wallet.streak_default_title')}
                  </h3>
                  {missions?.streak?.badgeEarned && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      {t('wallet.badge_achieved')}
                    </span>
                  )}
                </div>
                <span className="font-bold text-amber-500 dark:text-amber-400">
                  {t('wallet.streak_bonus', { credits: missions?.streak?.bonusCredits || 50 })}
                </span>
              </div>

              {/* Visual 7-day progress bars */}
              <div className="grid grid-cols-7 gap-1.5 pt-1">
                {Array.from({ length: missions?.streak?.requiredDays || 7 }).map((_, index) => {
                  const dayNum = index + 1
                  const isReached = currentStreak >= dayNum
                  return (
                    <div key={dayNum} className="space-y-1.5 text-center">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          isReached
                            ? isDark
                              ? 'bg-[#00c4de]'
                              : 'bg-[#007b8b]'
                            : 'bg-gray-200 dark:bg-white/10'
                        }`}
                      />
                      <span className="text-[11px] font-mono font-medium text-gray-400 block">
                        {dayNum}
                      </span>
                    </div>
                  )
                })}
              </div>

              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-1">
                <span>
                  <strong className="text-gray-900 dark:text-white">
                    {t('wallet.progress_days', {
                      current: currentStreak,
                      target: missions?.streak?.requiredDays || 7,
                    })}
                  </strong>
                </span>
                <span>
                  {currentStreak >= (missions?.streak?.requiredDays || 7)
                    ? t('wallet.streak_milestone_reached')
                    : t('wallet.streak_days_left', {
                        days: (missions?.streak?.requiredDays || 7) - (currentStreak % (missions?.streak?.requiredDays || 7)),
                      })}
                </span>
              </div>
            </div>

            {/* Weekly Missions Section */}
            {missions?.weekly && (
              <div className="border-t border-gray-100 dark:border-white/10 pt-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <h4 className="font-extrabold text-sm text-gray-900 dark:text-white">
                    {missions.weekly.title}
                  </h4>
                  <span className="font-bold text-amber-500 dark:text-amber-400">
                    {t('wallet.weekly_bonus', { credits: missions.weekly.bonusCredits })}
                  </span>
                </div>

                <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      missions.weekly.completed
                        ? 'bg-emerald-500'
                        : isDark
                        ? 'bg-[#00c4de]'
                        : 'bg-[#007b8b]'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (missions.weekly.completedMissions / missions.weekly.target) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-gray-400">
                  <span>
                    {t('wallet.weekly_progress', {
                      completed: missions.weekly.completedMissions,
                      target: missions.weekly.target,
                    })}
                  </span>
                  <span>
                    {missions.weekly.completed
                      ? t('wallet.status_completed')
                      : t('wallet.status_in_progress')}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column (7 cols): Daily Contributor Challenges List */}
      <div className="lg:col-span-7 h-full">
        <div
          className={`rounded-2xl border p-6 shadow-xs h-full flex flex-col justify-between ${
            isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-gray-900 dark:text-white">
                {t('wallet.daily_missions_title')}
              </h3>
              <span className="text-xs text-gray-500 font-medium">
                {dailyTasks.length > 0
                  ? t('wallet.daily_progress', {
                      done: dailyTasks.filter((task) => task.isCompleted).length,
                      total: dailyTasks.length,
                    })
                  : t('wallet.contribute_earn')}
              </span>
            </div>

            {dailyTasks.length > 0 ? (
              <div className="space-y-2.5">
                {dailyTasks.map((task) => {
                  const isTaskDone = task.isCompleted || task.isClaimed
                  const canClaim = task.isClaimable && !task.isClaimed
                  const progressPercent = Math.min(
                    100,
                    Math.round((task.progress / (task.targetCount || 1)) * 100)
                  )

                  return (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-xl border border-gray-100 dark:border-white/5 bg-gray-50/60 dark:bg-white/5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-bold text-gray-900 dark:text-white truncate">
                            {task.name}
                          </span>
                          <span className="font-bold text-amber-500 ml-2 shrink-0">
                            +{task.rewardCredits} Credits
                          </span>
                        </div>

                        <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isTaskDone
                                ? 'bg-emerald-500'
                                : isDark
                                ? 'bg-[#00c4de]'
                                : 'bg-[#007b8b]'
                            }`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1">
                          <span>
                            {t('wallet.task_progress', {
                              progress: task.progress,
                              target: task.targetCount,
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 ml-1">
                        {canClaim ? (
                          <button
                            type="button"
                            disabled={claimingTaskId === task.id}
                            onClick={() => onClaimTaskReward(task)}
                            className="px-3.5 py-1.5 rounded-lg font-bold text-xs bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer"
                          >
                            {claimingTaskId === task.id
                              ? t('wallet.btn_claiming')
                              : t('wallet.btn_claim_reward')}
                          </button>
                        ) : task.isClaimed ? (
                          <span className="text-emerald-500 font-bold text-xs px-2">
                            {t('wallet.btn_claimed')}
                          </span>
                        ) : (
                          <Link
                            to={task.activityType === 'SURVEY' ? '/studio' : '/reviews/candidates'}
                            className="inline-block px-3 py-1.5 rounded-lg font-bold text-xs border border-[#007b8b]/30 text-[#007b8b] hover:bg-[#007b8b]/10 dark:border-[#00c4de]/30 dark:text-[#00c4de] dark:hover:bg-[#00c4de]/10 transition-colors"
                          >
                            {t('wallet.btn_do_now')}
                          </Link>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-xl border border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/5 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-amber-600 dark:text-amber-400 block">+20 Credits</span>
                    <span className="text-gray-500 text-[11px]">{t('wallet.quick_survey_desc')}</span>
                  </div>
                  <Link
                    to="/studio"
                    className="px-3 py-1 rounded-lg font-bold text-xs border border-[#007b8b]/30 text-[#007b8b] hover:bg-[#007b8b]/10 dark:border-[#00c4de]/30 dark:text-[#00c4de]"
                  >
                    {t('wallet.quick_survey_btn')}
                  </Link>
                </div>
                <div className="p-3 rounded-xl border border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/5 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 block">+5 Credits</span>
                    <span className="text-gray-500 text-[11px]">{t('wallet.quick_review_desc')}</span>
                  </div>
                  <Link
                    to="/reviews/candidates"
                    className="px-3 py-1 rounded-lg font-bold text-xs border border-[#007b8b]/30 text-[#007b8b] hover:bg-[#007b8b]/10 dark:border-[#00c4de]/30 dark:text-[#00c4de]"
                  >
                    {t('wallet.quick_review_btn')}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
