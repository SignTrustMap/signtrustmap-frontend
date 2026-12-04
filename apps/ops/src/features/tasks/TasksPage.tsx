import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/context/ToastContext';
import { Pagination } from '@/components/common/Pagination';
import { DataFilterBar } from '@/components/common/DataFilterBar';
import PageHeader from '@/components/common/PageHeader';
import { ModalPortal } from '@/components/common/ModalPortal';
import CustomSelect from '@/components/common/CustomSelect';
import {
  ArrowsClockwise,
  X,
  Plus,
  CircleNotch,
} from '@phosphor-icons/react';
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic';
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
  const isEn = i18n.language?.startsWith('en');
  const { success, error } = useToast();

  const [tasks, setTasks] = useState<ExtendedRevalidationTask[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [tasksSummary, setTasksSummary] = useState<RevalidationTasksSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Filter & Sort
  const [activeTab, setActiveTab] = useState<'all' | 'critical' | 'pending'>('all');
  const [selectedSort, setSelectedSort] = useState<'newest' | 'urgency' | 'reward_desc'>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Create Task Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [newSignId, setNewSignId] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('HIGH');
  const [newTaskBounty, setNewTaskBounty] = useState(20);
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  // Fetch tasks from live NestJS backend (/api/v1/revalidation/tasks)
  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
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
        setTasks(mapped);
        setTotalCount(response.total ?? mapped.length);
      } else if (response && response.items && response.items.length === 0) {
        // Live response with 0 items for current filter
        setTasks([]);
        setTotalCount(response.total ?? 0);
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
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isCreateModalOpen) {
        setIsCreateModalOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreateModalOpen]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery]);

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
      navigate(`/tasks/${task.id}`, {
        state: { task, backTo: currentListUrl },
      });
    },
    [location.pathname, location.search, navigate],
  );

  // Create new revalidation task via POST /revalidation/tasks
  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmedSignId = newSignId.trim();
    if (!trimmedSignId) return;

    setIsCreatingTask(true);
    try {
      await revalidationService.createTask({
        verifiedSignId: trimmedSignId,
        priority: newTaskPriority,
        rewardCredits: newTaskBounty,
      });

      setIsCreateModalOpen(false);
      setNewSignId('');
      setNewTaskPriority('HIGH');
      setNewTaskBounty(20);
      success(isEn ? 'Revalidation task created' : 'Đã tạo nhiệm vụ mới');
      await fetchTasks();
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'));
    } catch (err: any) {
      error(
        err?.response?.data?.message ||
          err?.message ||
          (isEn ? 'Unable to create task' : 'Không thể tạo nhiệm vụ'),
      );
    } finally {
      setIsCreatingTask(false);
    }
  }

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
        title={t('tasks.title', isEn ? 'Revalidation Tasks' : 'Nhiệm vụ tái kiểm tra')}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={fetchTasks}
              className="p-2 border border-neutral-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-200 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              title={isEn ? 'Refresh' : 'Làm mới danh sách'}
            >
              <ArrowsClockwise
                size={16}
                weight="bold"
                className={isLoading ? 'animate-spin' : ''}
              />
            </button>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#007b8b] hover:bg-[#00606d] text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer shrink-0"
            >
              <Plus size={15} weight="bold" />
              <span>{t('tasks.btn_create_task', isEn ? 'Create task' : 'Tạo nhiệm vụ')}</span>
            </button>
          </div>
        }
      />

      {/* Filter & Sort Bar */}
      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={
          isEn
            ? 'Search by task ID, sign code, name or location...'
            : 'Tìm mã nhiệm vụ, mã biển, tên biển, vị trí...'
        }
        sortOptions={[
          { id: 'newest', label: isEn ? 'Newest' : 'Mới nhất' },
          { id: 'urgency', label: isEn ? 'Urgency' : 'Độ khẩn cấp' },
          { id: 'reward_desc', label: isEn ? 'Highest reward' : 'Thưởng cao nhất' },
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
              label: isEn ? 'All statuses' : 'Tất cả trạng thái',
              count: kpiStats.totalActive,
            },
            {
              value: 'critical',
              label: isEn ? 'Critical' : 'Khẩn cấp',
              count: kpiStats.criticalCount,
            },
            {
              value: 'pending',
              label: isEn ? 'Pending review' : 'Chờ duyệt',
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
                <th className="py-3 px-4 font-semibold">{isEn ? 'Task ID' : 'Mã nhiệm vụ'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Sign' : 'Biển báo'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Location' : 'Vị trí'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Status' : 'Trạng thái'}</th>
                <th className="py-3 px-4 font-semibold text-center">{isEn ? 'Evidence' : 'Bằng chứng'}</th>
                <th className="py-3 px-4 font-semibold text-right">{isEn ? 'Reward' : 'Thưởng'}</th>
                <th className="py-3 px-4 font-semibold text-center">{isEn ? 'Details' : 'Chi tiết'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch
                        size={18}
                        className="animate-spin text-[#007b8b] dark:text-[#00c4de]"
                      />
                      <span>{isEn ? 'Loading tasks...' : 'Đang tải danh sách nhiệm vụ...'}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500 dark:text-gray-400">
                    <p className="font-semibold text-sm text-gray-700 dark:text-gray-300">
                      {isEn ? 'No revalidation tasks found' : 'Không có nhiệm vụ nào'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const catalogEntry = { code: task.signCode, nameVi: task.signName };
                  let statusText = isEn ? 'Needs check' : 'Cần kiểm tra';
                  let statusClass = 'text-amber-700 dark:text-amber-400';
                  if (task.status === 'COMPLETED') {
                    statusText = isEn ? 'Completed' : 'Đã hoàn tất';
                    statusClass = 'text-emerald-700 dark:text-emerald-400';
                  } else if (task.freshnessStatus === 'Critical') {
                    statusText = isEn ? 'Critical' : 'Khẩn cấp';
                    statusClass = 'text-red-700 dark:text-red-400';
                  } else if (task.freshnessStatus === 'Pending Evidence') {
                    statusText = isEn ? 'Pending review' : 'Chờ duyệt';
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
                          ? isEn
                            ? `${task.submittedEvidenceCount} photos`
                            : `${task.submittedEvidenceCount} ảnh`
                          : '0'}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        +{task.rewardCredits} credits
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
                          {isEn ? 'Details' : 'Chi tiết'}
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
            pageSizeOptions={[5, 10, 20]}
          />
        </div>
      </div>

      {/* ─── MODAL: TẠO NHIỆM VỤ TÁI KIỂM ĐỊNH MỚI ─────────────────── */}
      {isCreateModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b border-gray-100 dark:border-white/10 pb-3">
                <h3 className="font-bold text-gray-900 dark:text-white text-base">
                  {t('tasks.btn_create_task', isEn ? 'Create task' : 'Tạo nhiệm vụ')}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-4 text-xs">
                <div>
                  <label className="block text-gray-600 dark:text-gray-300 font-medium mb-1">
                    {isEn ? 'Verified sign ID' : 'ID biển báo'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newSignId}
                    onChange={(e) => setNewSignId(e.target.value)}
                    placeholder="8bc1a80f-0fce-5f7c-af12-61dc2ed15296"
                    className="w-full p-2.5 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl font-mono text-xs focus:outline-none focus:border-[#007b8b]"
                  />
                </div>

                <div>
                  <label className="block text-gray-600 dark:text-gray-300 font-medium mb-1">
                    {isEn ? 'Priority' : 'Mức độ ưu tiên'}
                  </label>
                  <CustomSelect
                    value={newTaskPriority}
                    onChange={(val) => setNewTaskPriority(val as 'LOW' | 'MEDIUM' | 'HIGH')}
                    className="w-full"
                    buttonClassName="w-full"
                    options={[
                      { value: 'HIGH', label: isEn ? 'High' : 'Cao' },
                      { value: 'MEDIUM', label: isEn ? 'Medium' : 'Trung bình' },
                      { value: 'LOW', label: isEn ? 'Low' : 'Thấp' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-gray-600 dark:text-gray-300 font-medium mb-1">
                    {isEn ? 'Reward credits' : 'Số credits thưởng'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={newTaskBounty}
                    onChange={(e) => setNewTaskBounty(Number(e.target.value))}
                    className="w-full p-2.5 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl font-mono text-xs focus:outline-none focus:border-[#007b8b]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'Hủy'}
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingTask || !newSignId.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#007b8b] hover:bg-[#00606d] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer transition-all"
                  >
                    {isCreatingTask ? <CircleNotch size={14} className="animate-spin" /> : null}
                    <span>
                      {isCreatingTask
                        ? isEn
                          ? 'Creating...'
                          : 'Đang tạo...'
                        : isEn
                          ? 'Create task'
                          : 'Tạo nhiệm vụ'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
