import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pagination } from '@/components/common/Pagination';
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui';
import { useUrlPage } from '@/hooks/useUrlPage';
import { getListCache, setListCache } from '@/utils/listCache';
import { DataFilterBar } from '@/components/common/DataFilterBar';
import { TableEmptyRow } from '@/components/common/ListEmptyState';
import PageHeader from '@/components/common/PageHeader';
import CustomSelect from '@/components/common/CustomSelect';
import {
  ArrowsClockwise,
  CircleNotch,
  Image as ImageIcon,
} from '@phosphor-icons/react';
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic';
import { catalogService, type CatalogSignTypeItem } from '@/api/services/catalog.service';
import {
  revalidationService,
  type RevalidationTasksSummary,
} from '@/api/services/revalidation.service';
import {
  type ExtendedRevalidationTask,
  mapBackendTaskToRevalidation,
  TASKS_RETURN_STORAGE_KEY,
} from './taskHelpers';

export default function TasksPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation('ops');

  const [tasks, setTasks] = useState<ExtendedRevalidationTask[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [tasksSummary, setTasksSummary] = useState<RevalidationTasksSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Filter & Sort
  const [activeTab, setActiveTab] = useState<'all' | 'critical' | 'pending'>('all');
  const [selectedSort, setSelectedSort] = useState<'newest' | 'urgency' | 'reward_desc'>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useUrlPage();
  const [pageSize, setPageSize] = usePersistedPageSize('ops:tasks');
  const isFirstFilterRun = useRef(true);
  const [catalogSigns, setCatalogSigns] = useState<CatalogSignTypeItem[]>([]);

  useEffect(() => {
    let active = true;
    catalogService
      .getAllSignTypes()
      .then((res) => {
        if (active && Array.isArray(res?.items)) {
          setCatalogSigns(res.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const catalogByCode = useMemo(() => {
    const map = new Map<string, CatalogSignTypeItem>();
    for (const cs of catalogSigns) {
      if (cs.signCode) {
        map.set(cs.signCode.toLowerCase(), cs);
      }
    }
    return map;
  }, [catalogSigns]);

  // Fetch tasks from live NestJS backend (/api/v1/revalidation/tasks)
  const fetchTasks = useCallback(async (force = false) => {
    const cacheKey = `tasks:${currentPage}:${pageSize}:${activeTab}:${selectedSort}`;
    const cached = !force
      ? getListCache<{
          items: ExtendedRevalidationTask[];
          total: number;
          summary: RevalidationTasksSummary | null;
        }>(cacheKey)
      : null;
    if (cached) {
      setTasks(cached.items);
      setTotalCount(cached.total);
      if (cached.summary) setTasksSummary(cached.summary);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
    try {
      // Map activeTab & selectedSort to backend status & sort
      let statusParam: string | undefined = undefined;
      let sortParam: string | undefined = undefined;

      if (activeTab === 'pending') {
        statusParam = 'EVALUATING';
      } else if (activeTab === 'critical') {
        sortParam = 'urgency';
      } else {
        statusParam = 'ALL';
      }

      if (selectedSort === 'reward_desc') {
        sortParam = 'reward';
      } else if (selectedSort === 'urgency') {
        sortParam = 'urgency';
      }

      const [response, summaryRes] = await Promise.all([
        revalidationService.getTasks({
          page: currentPage,
          pageSize,
          status: statusParam,
          sort: sortParam,
        }),
        revalidationService.getTasksSummary().catch(() => null),
      ]);

      if (summaryRes) {
        setTasksSummary(summaryRes);
      }

      if (response && Array.isArray(response.items) && response.items.length > 0) {
        const mapped = response.items.map(mapBackendTaskToRevalidation);
        const total = response.total ?? mapped.length;
        setTasks(mapped);
        setTotalCount(total);
        setListCache(cacheKey, { items: mapped, total, summary: summaryRes });
      } else if (response && response.items && response.items.length === 0) {
        // Live response with 0 items for current filter
        const total = response.total ?? 0;
        setTasks([]);
        setTotalCount(total);
        setListCache(cacheKey, { items: [], total, summary: summaryRes });
      } else {
        setTasks([]);
        setTotalCount(0);
      }
    } catch (err) {
      console.warn('Live revalidation tasks fetch failed:', err);
      setTasks([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize, activeTab, selectedSort]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Keyboard accessibility: ESC to close create modal
  useEffect(() => {
    if (isFirstFilterRun.current) {
      isFirstFilterRun.current = false;
      return;
    }
    setCurrentPage(1);
  }, [activeTab, searchQuery, setCurrentPage]);

  // KPIs
  const kpiStats = useMemo(() => {
    const totalActive = tasksSummary?.activeTasks ?? (totalCount || tasks.length);
    const criticalCount =
      tasksSummary?.criticalStaleOver180Days ??
      tasks.filter((tItem) => tItem.freshnessStatus === 'Critical').length;
    const pendingEvidenceCount =
      tasksSummary?.evaluatingTasks ??
      tasks.filter((tItem) => tItem.submittedEvidenceCount > 0).length;
    const totalBountyPool = tasks.reduce((sum, tItem) => sum + tItem.rewardCredits, 0);
    return { totalActive, criticalCount, pendingEvidenceCount, totalBountyPool };
  }, [tasks, totalCount, tasksSummary]);

  const openTaskDetail = useCallback(
    (task: ExtendedRevalidationTask) => {
      const currentListUrl = `${location.pathname}${location.search}`;
      try {
        sessionStorage.setItem(TASKS_RETURN_STORAGE_KEY, currentListUrl);
      } catch {
        // Ignore storage errors
      }
      navigate(`/revalidation-tasks/${task.id}`, {
        state: { task, backTo: currentListUrl },
      });
    },
    [location.pathname, location.search, navigate],
  );

  // Filter & sort tasks client-side
  const filteredTasks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = tasks.filter((tItem) => {
      return (
        !q ||
        tItem.id.toLowerCase().includes(q) ||
        tItem.signCode.toLowerCase().includes(q) ||
        tItem.signName.toLowerCase().includes(q) ||
        tItem.location.toLowerCase().includes(q)
      );
    });

    if (selectedSort === 'reward_desc') {
      return [...list].sort((a, b) => b.rewardCredits - a.rewardCredits);
    }
    if (selectedSort === 'urgency') {
      const rank = (s: ExtendedRevalidationTask['freshnessStatus']) =>
        s === 'Critical' ? 0 : s === 'Pending Evidence' ? 1 : 2;
      return [...list].sort((a, b) => rank(a.freshnessStatus) - rank(b.freshnessStatus));
    }
    return list;
  }, [tasks, searchQuery, selectedSort]);

  return (
    <div className="p-6 sm:p-8 w-full max-w-[1680px] mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <PageHeader
        title={t('ops:tasks_i18n.tasks_title')}
        actions={
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fetchTasks(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise
              size={16}
              className={isLoading ? 'animate-spin' : ''}
            />
            <span>{t('ops:tasks_i18n.refresh')}</span>
          </button>
        }
      />

      {/* Filter & Sort Bar */}
      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={t('ops:tasks_i18n.tasks_search_placeholder')}
        sortOptions={[
          { id: 'newest', label: t('ops:tasks_i18n.sort_newest') },
          { id: 'urgency', label: t('ops:tasks_i18n.sort_urgency') },
          { id: 'reward_desc', label: t('ops:tasks_i18n.sort_reward_desc') },
        ]}
        selectedSort={selectedSort}
        onSelectSort={(val) => {
          setSelectedSort(val as 'newest' | 'urgency' | 'reward_desc');
          setCurrentPage(1);
        }}
      >
        <CustomSelect
          value={activeTab}
          onChange={(val) => {
            setActiveTab(val as 'all' | 'critical' | 'pending');
            setCurrentPage(1);
          }}
          size="sm"
          options={[
            {
              value: 'all',
              label: t('ops:tasks_i18n.filter_all_statuses'),
              count: kpiStats.totalActive,
            },
            {
              value: 'critical',
              label: t('ops:tasks_i18n.status_critical'),
              count: kpiStats.criticalCount,
            },
            {
              value: 'pending',
              label: t('ops:tasks_i18n.status_pending_review_lower'),
              count: kpiStats.pendingEvidenceCount,
            },
          ]}
          className="w-full sm:w-48"
        />
      </DataFilterBar>

      {/* Task List Table */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold">{t('ops:tasks_i18n.col_task_id')}</th>
                <th className="py-3 px-4 font-semibold">{t('ops:tasks_i18n.col_sign')}</th>
                <th className="py-3 px-4 font-semibold">{t('ops:tasks_i18n.col_actual_image')}</th>
                <th className="py-3 px-4 font-semibold">{t('ops:tasks_i18n.col_location')}</th>
                <th className="py-3 px-4 font-semibold">{t('ops:tasks_i18n.col_status')}</th>
                <th className="py-3 px-4 font-semibold text-center">{t('ops:tasks_i18n.col_evidence')}</th>
                <th className="py-3 px-4 font-semibold text-right">{t('ops:tasks_i18n.col_reward')}</th>
                <th className="py-3 px-4 font-semibold text-center">{t('ops:tasks_i18n.col_details')}</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                isLoading && filteredTasks.length > 0 ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {isLoading && filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch
                        size={18}
                        className="animate-spin text-[#007b8b] dark:text-[#00c4de]"
                      />
                      <span>{t('ops:tasks_i18n.loading_tasks')}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredTasks.length === 0 ? (
                <TableEmptyRow
                  colSpan={8}
                  isEn={Boolean(i18n.language?.startsWith('en'))}
                  hasFilter={activeTab !== 'all' || Boolean(searchQuery.trim())}
                  onReset={() => {
                    setSearchQuery('');
                    setActiveTab('all');
                    setCurrentPage(1);
                  }}
                />
              ) : (
                filteredTasks.map((task) => {
                  const catalogMatch = task.signCode ? catalogByCode.get(task.signCode.toLowerCase()) : undefined;
                  const catalogEntry = {
                    code: task.signCode,
                    nameVi: task.signName,
                    shape: catalogMatch?.shape || undefined,
                    color: catalogMatch?.colorScheme || undefined,
                    imageUrl:
                      catalogMatch?.representativeImageKey ||
                      (catalogMatch as any)?.imageUrl ||
                      (catalogMatch as any)?.representativeImageUrl ||
                      undefined,
                  };
                  let statusText = t('ops:tasks_i18n.status_needs_check');
                  let statusClass = 'text-amber-700 dark:text-amber-400';
                  if (task.status === 'COMPLETED') {
                    statusText = t('ops:tasks_i18n.status_completed');
                    statusClass = 'text-emerald-700 dark:text-emerald-400';
                  } else if (task.freshnessStatus === 'Critical') {
                    statusText = t('ops:tasks_i18n.status_critical');
                    statusClass = 'text-red-700 dark:text-red-400';
                  } else if (task.freshnessStatus === 'Pending Evidence') {
                    statusText = t('ops:tasks_i18n.status_pending_review_lower');
                    statusClass = 'text-[#007b8b] dark:text-[#00c4de]';
                  }

                  return (
                    <tr
                      key={task.id}
                      onClick={() => openTaskDetail(task)}
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                        <span className="group-hover:underline" title={task.id}>
                          #{task.id.slice(0, 8)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center justify-center p-0.5 shrink-0">
                            <TrafficSignGraphic
                              sign={catalogEntry}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 max-w-[220px]">
                            <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] text-[11px] block">
                              {task.signCode}
                            </span>
                            <span
                              className="font-medium text-gray-900 dark:text-white truncate block"
                              title={task.signName}
                            >
                              {task.signName}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {task.origImageUrl ? (
                          <img
                            src={task.origImageUrl}
                            alt={task.signName}
                            loading="lazy"
                            className="w-9 h-9 rounded-lg object-cover border border-gray-200 dark:border-white/10 bg-neutral-100 dark:bg-black/30"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400">
                            <ImageIcon size={16} />
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300">
                        <span className="truncate block max-w-[240px]" title={task.location}>
                          {task.location}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-medium ${statusClass}`}>{statusText}</span>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        {task.submittedEvidenceCount > 0
                          ? t('ops:tasks_i18n.evidence_photos_count', { count: task.submittedEvidenceCount })
                          : '0'}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        +{task.rewardCredits}
                      </td>

                      <td
                        className="py-3.5 px-4 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openTaskDetail(task)}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                        >
                          {t('ops:tasks_i18n.col_details')}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
          <Pagination
            currentPage={currentPage}
            totalItems={totalCount || filteredTasks.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
          />
        </div>
      </div>
    </div>
  );
}
