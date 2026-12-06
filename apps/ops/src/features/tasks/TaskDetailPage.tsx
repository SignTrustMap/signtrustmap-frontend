import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowSquareOut,
  CalendarBlank,
  Check,
  CircleNotch,
  Clock,
  Coins,
  Copy,
  Hash,
  MagnifyingGlass,
  MapPin,
  ShieldCheck,
  Sparkle,
  Tag,
  User,
  X,
} from '@phosphor-icons/react';
import { useToast } from '@/context/ToastContext';
import { ModalPortal } from '@/components/common/ModalPortal';
import { MissingSignMergeModal } from '@/features/catalog/components/MissingSignMergeModal';
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal';
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic';
import { SignMiniMap } from '@/features/catalog/components/SignMiniMap';
import { catalogService, type CatalogSignTypeItem } from '@/api/services/catalog.service';
import type { UserProfileSummary } from '@/api/services/user.service';
import {
  revalidationService,
  type RevalidationTaskItem,
  type RevalidationEvidenceItem,
  type RevalidationDecisionItem,
  type EarlyClassificationResult,
} from '@/api/services/revalidation.service';
import { signsService, type SignHistoryResponse } from '@/api/services/signs.service';
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers';
import {
  type ExtendedRevalidationTask,
  formatTaskDateTime,
  mapBackendTaskToRevalidation,
  TASKS_RETURN_STORAGE_KEY,
} from './taskHelpers';

type TaskDecisionType = 'unchanged' | 'changed' | 'retired' | 'recapture' | 'invalid';

function getSavedReturnUrl(stateBackTo?: string, isBountyBoard?: boolean): string {
  if (stateBackTo && (stateBackTo.startsWith('/revalidation-tasks') || stateBackTo.startsWith('/bounty-board'))) {
    return stateBackTo;
  }
  if (isBountyBoard) {
    try {
      const saved = sessionStorage.getItem('stm_ops_bounty_board_return');
      if (saved && saved.startsWith('/bounty-board')) return saved;
    } catch {
      // Ignore storage errors
    }
    return '/bounty-board';
  }
  try {
    const saved = sessionStorage.getItem(TASKS_RETURN_STORAGE_KEY);
    if (saved && saved.startsWith('/revalidation-tasks')) return saved;
  } catch {
    // Ignore storage errors
  }
  return '/revalidation-tasks';
}

export default function TaskDetailPage() {
  const { taskId: routeTaskId, targetId } = useParams<{ taskId?: string; targetId?: string }>();
  const taskId = routeTaskId || targetId;
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation('ops');
  const { success, error } = useToast();
  const isEn = i18n.language?.startsWith('en');

  const stateObj = location.state as { task?: ExtendedRevalidationTask; backTo?: string } | null;
  const backUrl = getSavedReturnUrl(stateObj?.backTo, location.pathname.startsWith('/bounty-board'));

  const [task, setTask] = useState<ExtendedRevalidationTask | null>(stateObj?.task ?? null);
  const [taskDetail, setTaskDetail] = useState<RevalidationTaskItem | null>(
    stateObj?.task?.rawBackendItem ?? null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(!stateObj?.task);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [catalogSigns, setCatalogSigns] = useState<CatalogSignTypeItem[]>([]);
  const [signHistory, setSignHistory] = useState<SignHistoryResponse | null>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);

  const [isEarlyClassifying, setIsEarlyClassifying] = useState<boolean>(false);
  const [earlyClassifyResult, setEarlyClassifyResult] = useState<EarlyClassificationResult | null>(
    null,
  );
  const [aiMatchedSign, setAiMatchedSign] = useState<CatalogSignTypeItem | null>(null);
  const [evidenceDecisions, setEvidenceDecisions] = useState<RevalidationDecisionItem[]>([]);

  const [decision, setDecision] = useState<TaskDecisionType>('unchanged');
  const [selectedChangeCode, setSelectedChangeCode] = useState<string>('');
  const [selectedChangeTypeId, setSelectedChangeTypeId] = useState<number | null>(null);
  const [isSignPickerOpen, setIsSignPickerOpen] = useState<boolean>(false);
  const [recaptureReason, setRecaptureReason] = useState<string>('Ảnh bị mờ hoặc bị che khuất');
  const [decisionNote, setDecisionNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [origImageFailed, setOrigImageFailed] = useState<boolean>(false);
  const [copiedTaskId, setCopiedTaskId] = useState<boolean>(false);
  const [isSignModalOpen, setIsSignModalOpen] = useState<boolean>(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const [inspectingUser, setInspectingUser] = useState<{
    id: string;
    summary?: UserProfileSummary | null;
  } | null>(null);

  useEffect(() => {
    catalogService
      .getAllSignTypes()
      .then((res) => {
        if (res && Array.isArray(res.items)) {
          setCatalogSigns(res.items);
        }
      })
      .catch(() => { });
  }, []);

  const fetchTaskDetail = useCallback(async () => {
    if (!taskId) {
      setLoadError(isEn ? 'Task ID not found' : 'Không tìm thấy mã nhiệm vụ');
      setIsLoading(false);
      return;
    }

    setIsLoading((prev) => (task ? prev : true));
    setLoadError(null);

    try {
      const detail = await revalidationService.getTaskById(taskId);
      setTaskDetail(detail);
      const mapped = mapBackendTaskToRevalidation(detail);
      const hasDetailSign = Boolean(
        detail.sign_code || detail.signCode || detail.sign?.sign_code || detail.sign?.signCode,
      );
      const hasDetailName = Boolean(
        detail.name_vi || detail.nameVi || detail.sign?.name_vi || detail.sign?.nameVi,
      );
      const hasDetailCrop = Boolean(
        detail.sign_crop_url ||
        detail.signCropUrl ||
        detail.sign?.sign_crop_url ||
        detail.sign?.image_url,
      );

      setTask((prev) => {
        const merged: ExtendedRevalidationTask = {
          ...mapped,
          signCode: hasDetailSign ? mapped.signCode : prev?.signCode || mapped.signCode,
          signName: hasDetailName ? mapped.signName : prev?.signName || mapped.signName,
          origImageUrl: hasDetailCrop
            ? mapped.origImageUrl
            : prev?.origImageUrl || mapped.origImageUrl,
          location:
            mapped.latitude !== undefined && mapped.longitude !== undefined
              ? mapped.location
              : prev?.location || mapped.location,
          latitude: mapped.latitude ?? prev?.latitude,
          longitude: mapped.longitude ?? prev?.longitude,
          freshnessScore: mapped.freshnessScore ?? prev?.freshnessScore,
          rewardCredits: mapped.rewardCredits || prev?.rewardCredits || 20,
          assignedSurveyor: mapped.assignedSurveyor || prev?.assignedSurveyor,
        };
        return merged;
      });

      const targetSignId =
        mapped.verifiedSignId ||
        (detail as any)?.signId ||
        detail.sign?.id ||
        detail.verified_sign_id;

      if (targetSignId) {
        signsService
          .getSignHistory(targetSignId)
          .then((hist) => {
            setSignHistory(hist);
            const cs = hist?.currentSign;
            if (!cs) return;
            const csCode = cs.signCode || cs.sign_code;
            const csName = cs.nameVi || cs.name_vi;
            const csCrop = cs.signCropUrl || cs.sign_crop_url || cs.imageUrl || cs.image_url;
            const csFreshness = cs.freshnessScore ?? cs.freshness_score;
            const csLat = cs.latitude ?? cs.location?.lat;
            const csLon = cs.longitude ?? cs.location?.lon;
            setTask((prev) => {
              if (!prev) return prev;
              const nextLat = prev.latitude ?? csLat;
              const nextLon = prev.longitude ?? csLon;
              return {
                ...prev,
                signCode:
                  prev.signCode === 'P.102' && csCode ? csCode : prev.signCode || csCode || 'P.102',
                signName:
                  prev.signName === 'Biển báo giao thông' && csName
                    ? csName
                    : prev.signName || csName || 'Biển báo giao thông',
                origImageUrl: prev.origImageUrl || (csCrop ? resolveImageUrl(csCrop) : ''),
                freshnessScore: prev.freshnessScore ?? csFreshness,
                latitude: nextLat,
                longitude: nextLon,
                location:
                  nextLat !== undefined && nextLon !== undefined
                    ? `${Number(nextLat).toFixed(5)}, ${Number(nextLon).toFixed(5)}`
                    : prev.location,
              };
            });
          })
          .catch(() => { });
      }
    } catch (err: any) {
      if (!task) {
        setLoadError(err?.message || (isEn ? 'Unable to load task' : 'Không thể tải nhiệm vụ'));
      }
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    fetchTaskDetail();
  }, [fetchTaskDetail]);

  useEffect(() => {
    if (!isSignModalOpen && !isHistoryModalOpen && !lightboxUrl) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsSignModalOpen(false);
        setIsHistoryModalOpen(false);
        setLightboxUrl(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSignModalOpen, isHistoryModalOpen, lightboxUrl]);

  const currentEvidences: RevalidationEvidenceItem[] = useMemo(() => {
    if (taskDetail?.evidences && taskDetail.evidences.length > 0) {
      return taskDetail.evidences;
    }
    if (task?.rawBackendItem?.evidences && task.rawBackendItem.evidences.length > 0) {
      return task.rawBackendItem.evidences;
    }
    return [];
  }, [taskDetail, task]);

  const latestEvidence = useMemo(() => {
    if (currentEvidences.length > 0) {
      return currentEvidences[currentEvidences.length - 1];
    }
    return null;
  }, [currentEvidences]);

  useEffect(() => {
    if (!latestEvidence?.id) {
      setEvidenceDecisions([]);
      return;
    }
    let mounted = true;
    revalidationService
      .getEvidenceDecisions(latestEvidence.id)
      .then((rows) => {
        if (mounted && Array.isArray(rows)) {
          setEvidenceDecisions(rows);
        }
      })
      .catch(() => {
        if (mounted) setEvidenceDecisions([]);
      });
    return () => {
      mounted = false;
    };
  }, [latestEvidence?.id]);

  const catalogEntry = useMemo(() => {
    if (!task) return null;
    const found = catalogSigns.find(
      (c) => c.signCode.toLowerCase() === task.signCode.toLowerCase(),
    );
    if (found) {
      return {
        code: found.signCode,
        nameVi: found.nameVi,
        shape: (found.shape as any) || 'Circle',
        color: (found.category as any) || 'Red-White',
      };
    }
    return {
      code: task.signCode,
      shape: 'Circle' as const,
      color: 'Red-White' as const,
      nameVi: task.signName,
    };
  }, [task, catalogSigns]);

  async function handleTriggerEarlyClassify() {
    if (!task || !latestEvidence) return;
    setIsEarlyClassifying(true);
    setAiMatchedSign(null);
    try {
      const mediaUrl = latestEvidence.mediaUrl || latestEvidence.media_url;
      const res = await revalidationService.triggerEarlyClassify(task.id, mediaUrl);
      const aiResult = res?.classification ?? res?.earlyClassification;
      if (aiResult) {
        setEarlyClassifyResult(aiResult);
        const aiTypeId = res?.resolvedSignTypeId ?? aiResult.trafficSignTypeId;
        const aiCode = aiResult.standardCode || aiResult.className;

        let matchedSign: CatalogSignTypeItem | null = null;
        if (aiTypeId) {
          try {
            matchedSign = await catalogService.getSignTypeById(aiTypeId);
          } catch {
            const localMatch = catalogSigns.find(
              (c) =>
                c.id === aiTypeId ||
                (aiCode && c.signCode.toLowerCase() === aiCode.toLowerCase()),
            );
            matchedSign = localMatch ?? null;
          }
        } else if (aiCode) {
          const localMatch = catalogSigns.find(
            (c) => c.signCode.toLowerCase() === aiCode.toLowerCase(),
          );
          matchedSign = localMatch ?? null;
        }
        setAiMatchedSign(matchedSign);

        const displayCode = matchedSign?.signCode || aiCode;
        if (displayCode && !selectedChangeCode) {
          setSelectedChangeCode(displayCode);
          setSelectedChangeTypeId(matchedSign?.id ?? aiTypeId ?? null);
        }

        success(
          displayCode
            ? isEn
              ? `Analysis complete: sign ${displayCode}`
              : `Phân tích thành công: biển ${displayCode}`
            : isEn
              ? 'Analysis complete'
              : 'Phân tích thành công',
        );
      } else {
        error(isEn ? 'No AI classification result returned' : 'Không có kết quả phân tích AI');
      }
    } catch (err: any) {
      error(
        err?.response?.data?.message ||
        err?.message ||
        (isEn ? 'AI analysis failed' : 'Không thể phân tích AI'),
      );
    } finally {
      setIsEarlyClassifying(false);
    }
  }

  async function handleConfirmDecision() {
    if (!task) return;
    setIsSubmitting(true);
    try {
      if (decision === 'recapture') {
        if (!latestEvidence) {
          error(isEn ? 'No evidence to recapture' : 'Chưa có bằng chứng để yêu cầu chụp lại');
          return;
        }
        if (!recaptureReason.trim()) {
          error(isEn ? 'Please enter a reason' : 'Vui lòng nhập lý do chụp lại');
          return;
        }
        await revalidationService.requestEvidenceRecapture(latestEvidence.id, {
          reason: recaptureReason.trim(),
          note: decisionNote.trim() || undefined,
        });
        success(isEn ? 'Recapture requested' : 'Đã gửi yêu cầu chụp lại cho Surveyor');
      } else if (decision === 'unchanged') {
        await revalidationService.resolveTask(task.id, {
          decision: 'STILL_ACTIVE',
          note: decisionNote.trim() || 'Xác nhận biển còn nguyên vẹn',
        });
        success(
          t('tasks.toast_confirmed', {
            taskId: task.id.slice(0, 8),
            reward: task.rewardCredits || 20,
          }),
        );
      } else if (decision === 'changed') {
        const catEntry = catalogSigns.find(
          (c) => c.signCode.toLowerCase() === selectedChangeCode.toLowerCase(),
        );
        const suggestedSignTypeId =
          selectedChangeTypeId ??
          (typeof catEntry?.id === 'number' ? catEntry.id : Number(catEntry?.id));
        if (!suggestedSignTypeId || Number.isNaN(suggestedSignTypeId)) {
          error(isEn ? 'Invalid sign type selected' : 'Vui lòng chọn loại biển hợp lệ');
          return;
        }
        await revalidationService.resolveTask(task.id, {
          decision: 'CHANGED',
          suggestedSignTypeId,
          note: decisionNote.trim() || `Đổi sang loại biển ${selectedChangeCode}`,
        });
        success(t('tasks.toast_updated', { taskId: task.id.slice(0, 8) }));
      } else if (decision === 'retired') {
        await revalidationService.resolveTask(task.id, {
          decision: 'REMOVED',
          note: decisionNote.trim() || 'Biển báo đã bị tháo dỡ',
        });
        success(t('tasks.toast_retired', { taskId: task.id.slice(0, 8) }));
      } else if (decision === 'invalid') {
        await revalidationService.resolveTask(task.id, {
          decision: 'INVALID',
          note: decisionNote.trim() || 'Bằng chứng không hợp lệ',
        });
        success(t('tasks.toast_invalid', { taskId: task.id.slice(0, 8) }));
      }

      window.dispatchEvent(new CustomEvent('stm:refresh-badges'));
      navigate(backUrl);
    } catch (err: any) {
      error(
        err?.response?.data?.message ||
        err?.message ||
        (isEn ? 'Unable to process task' : 'Không thể xử lý nhiệm vụ'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full flex items-center justify-center min-h-[360px]">
        <div className="inline-flex items-center gap-2 text-sm text-neutral-500">
          <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
          <span>{isEn ? 'Loading task...' : 'Đang tải chi tiết nhiệm vụ...'}</span>
        </div>
      </div>
    );
  }

  if (loadError || !task) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full space-y-4">
        <button
          type="button"
          onClick={() => navigate(backUrl)}
          className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
        >
          ← {isEn ? 'Back' : 'Quay lại'}
        </button>
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-8 text-center text-sm text-neutral-600 dark:text-neutral-400">
          {loadError || (isEn ? 'Task not found' : 'Không tìm thấy nhiệm vụ')}
        </div>
      </div>
    );
  }

  const isCompleted = task.status === 'COMPLETED';
  let statusText = isEn ? 'Needs check' : 'Cần kiểm tra';
  let statusClass = 'text-amber-700 dark:text-amber-400';
  if (isCompleted) {
    statusText = isEn ? 'Completed' : 'Đã hoàn tất';
    statusClass = 'text-emerald-700 dark:text-emerald-400';
  } else if (task.freshnessStatus === 'Critical') {
    statusText = isEn ? 'Critical' : 'Khẩn cấp';
    statusClass = 'text-red-700 dark:text-red-400';
  } else if (task.freshnessStatus === 'Pending Evidence') {
    statusText = isEn ? 'Pending review' : 'Chờ duyệt';
    statusClass = 'text-[#007b8b] dark:text-[#00c4de]';
  }

  const freshnessPct =
    task.freshnessScore !== undefined ? Math.round(task.freshnessScore * 100) : null;

  const hasValidLocation =
    typeof task.latitude === 'number' &&
    typeof task.longitude === 'number' &&
    Number.isFinite(task.latitude) &&
    Number.isFinite(task.longitude);

  const evidenceMedia = latestEvidence
    ? resolveImageUrl(latestEvidence.mediaUrl || latestEvidence.media_url || '')
    : null;
  const rawEvidenceDate = latestEvidence
    ? latestEvidence.submittedAt || latestEvidence.submitted_at
    : null;
  const evidenceDate = rawEvidenceDate ? formatTaskDateTime(rawEvidenceDate) : null;
  const evidenceOffset =
    latestEvidence &&
      (latestEvidence.distanceMeters !== undefined ||
        latestEvidence.distance_meters !== undefined)
      ? Number(
        (latestEvidence.distanceMeters ?? latestEvidence.distance_meters ?? 0).toFixed(1),
      )
      : null;

  const surveyorId = latestEvidence?.userId || latestEvidence?.surveyor?.id;
  const surveyorName =
    latestEvidence?.surveyorName ||
    latestEvidence?.surveyor?.fullName ||
    latestEvidence?.surveyor_name ||
    task.assignedSurveyor ||
    'Surveyor';

  const confirmButtonClass =
    decision === 'retired' || decision === 'invalid'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : decision === 'recapture'
        ? 'bg-amber-600 hover:bg-amber-700 text-white'
        : 'bg-[#007b8b] hover:bg-[#00606d] text-white';

  const confirmButtonLabel =
    decision === 'unchanged'
      ? isEn
        ? 'Confirm unchanged'
        : 'Xác nhận còn nguyên vẹn'
      : decision === 'changed'
        ? isEn
          ? 'Confirm sign change'
          : 'Xác nhận đổi loại biển'
        : decision === 'retired'
          ? isEn
            ? 'Confirm removed'
            : 'Xác nhận đã tháo dỡ'
          : decision === 'recapture'
            ? isEn
              ? 'Send recapture request'
              : 'Gửi yêu cầu chụp lại'
            : isEn
              ? 'Confirm rejection'
              : 'Xác nhận từ chối';

  const decisionOptions: { id: TaskDecisionType; label: string }[] = [
    { id: 'unchanged', label: isEn ? 'Unchanged' : 'Còn nguyên vẹn' },
    { id: 'changed', label: isEn ? 'Sign changed' : 'Đổi loại biển' },
    { id: 'retired', label: isEn ? 'Removed' : 'Đã tháo dỡ' },
    ...(latestEvidence
      ? [{ id: 'recapture' as const, label: isEn ? 'Recapture' : 'Yêu cầu chụp lại' }]
      : []),
    { id: 'invalid', label: isEn ? 'Reject evidence' : 'Từ chối bằng chứng' },
  ];

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full text-left animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        {/* Header: Back + Title + View History */}
        <div className="px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {isEn ? 'Back' : 'Quay lại'}
            </button>
            <span className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
              {isEn ? 'Revalidation Task Details' : 'Chi tiết nhiệm vụ tái thẩm định'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsHistoryModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-[#007b8b] dark:text-[#00c4de] text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Clock size={14} weight="bold" />
            <span>{isEn ? 'View history' : 'Xem lịch sử'}</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* ZONE 1: THÔNG TIN NHIỆM VỤ & BẢN ĐỒ */}
          <section className="space-y-3">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {isEn ? 'Task information' : 'Thông tin nhiệm vụ'}
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Key-value specs card (Aligned with AdminEscalationDetailPage) */}
              <div className="lg:col-span-7 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-[11px] font-mono">
                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <Tag size={12} className="text-gray-400 shrink-0" />
                    <span>{isEn ? 'Sign:' : 'Biển báo:'}</span>
                  </span>
                  <span className="font-sans text-xs font-semibold text-gray-900 dark:text-white text-right">
                    <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] mr-1.5">
                      {task.signCode}
                    </span>
                    {task.signName}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <Hash size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                    <span>{isEn ? 'Task ID:' : 'Mã nhiệm vụ:'}</span>
                  </span>
                  <div className="flex items-center gap-1.5 min-w-0 font-mono">
                    <span className="font-bold text-[#007b8b] dark:text-[#00c4de] select-all truncate">
                      #{task.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(task.id);
                        setCopiedTaskId(true);
                        setTimeout(() => setCopiedTaskId(false), 2000);
                      }}
                      className="p-0.5 rounded text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] cursor-pointer shrink-0 transition-colors"
                      title={isEn ? 'Copy UUID' : 'Sao chép UUID'}
                    >
                      {copiedTaskId ? (
                        <Check size={12} className="text-emerald-500" />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <MapPin size={12} className="text-gray-400 shrink-0" />
                    <span>{isEn ? 'Location:' : 'Vị trí:'}</span>
                  </span>
                  <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                    {hasValidLocation
                      ? `${task.latitude!.toFixed(5)}, ${task.longitude!.toFixed(5)}`
                      : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <ShieldCheck size={12} className="text-gray-400 shrink-0" />
                    <span>{isEn ? 'Status:' : 'Trạng thái:'}</span>
                  </span>
                  <span className={`font-sans text-xs font-semibold ${statusClass}`}>{statusText}</span>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <Coins size={12} className="text-gray-400 shrink-0" />
                    <span>{isEn ? 'Reward:' : 'Thưởng:'}</span>
                  </span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    +{task.rewardCredits}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <Clock size={12} className="text-gray-400 shrink-0" />
                    <span>{isEn ? 'Last verified:' : 'Xác minh gần nhất:'}</span>
                  </span>
                  <div className="flex items-center gap-1 text-gray-400 shrink-0">
                    <CalendarBlank size={12} />
                    <span>{task.lastVerifiedDate}</span>
                  </div>
                </div>

                {freshnessPct !== null && (
                  <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1.5 shrink-0">
                      <Sparkle size={12} className="text-gray-400 shrink-0" />
                      <span>{isEn ? 'Freshness:' : 'Độ mới:'}</span>
                    </span>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      {freshnessPct}%
                    </span>
                  </div>
                )}

                {latestEvidence && (
                  <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <User size={12} className="text-gray-400 shrink-0" />
                      {surveyorId ? (
                        <UserIdentityButton
                          userId={surveyorId}
                          prefix={isEn ? 'Submitted by' : 'Người gửi'}
                          initialUser={
                            latestEvidence.surveyor
                              ? {
                                id: surveyorId,
                                fullName: latestEvidence.surveyor.fullName,
                                email: latestEvidence.surveyor.email ?? undefined,
                              }
                              : { id: surveyorId, fullName: surveyorName }
                          }
                          isEn={isEn}
                          onOpenProfile={(uid, summary) => setInspectingUser({ id: uid, summary })}
                        />
                      ) : (
                        <span className="truncate">
                          {isEn ? 'Submitted by:' : 'Người gửi:'}{' '}
                          <span className="text-gray-700 dark:text-gray-200 font-semibold">
                            {surveyorName}
                          </span>
                        </span>
                      )}
                    </div>
                    {evidenceDate && (
                      <div className="flex items-center gap-1 text-gray-400 shrink-0">
                        <CalendarBlank size={12} />
                        <span>{evidenceDate}</span>
                      </div>
                    )}
                  </div>
                )}

                {evidenceOffset !== null && (
                  <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1.5 shrink-0">
                      <MapPin size={12} className="text-gray-400 shrink-0" />
                      <span>{isEn ? 'GPS offset:' : 'Độ lệch GPS:'}</span>
                    </span>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      {evidenceOffset}m
                    </span>
                  </div>
                )}
              </div>

              {/* Map card */}
              <div className="lg:col-span-5 flex flex-col">
                {hasValidLocation ? (
                  <SignMiniMap
                    lat={task.latitude!}
                    lng={task.longitude!}
                    title={`${task.signCode} - ${task.signName}`}
                    heightClassName="h-[240px] lg:h-full lg:min-h-[240px]"
                  />
                ) : (
                  <div className="h-[240px] lg:h-full flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-center text-gray-400 text-xs">
                    <MapPin size={18} className="mb-1 opacity-50" />
                    <span>{isEn ? 'No GPS coordinates' : 'Chưa có tọa độ vị trí'}</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* ZONE 2: KHU SO SÁNH HỒ SƠ GỐC & BẰNG CHỨNG MỚI */}
          <section className="pt-5 border-t border-gray-100 dark:border-white/10 space-y-4">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {isEn ? 'Evidence comparison' : 'So sánh bằng chứng'}
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              {/* Left: Original record (equal height h-64) */}
              <div className="rounded-xl border border-gray-200/80 dark:border-white/10 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 min-h-[28px]">
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                    {isEn ? 'Original record' : 'Hồ sơ gốc'}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#007b8b] dark:text-[#00c4de]">
                    {task.signCode}
                  </span>
                </div>

                <div className="relative h-64 rounded-xl overflow-hidden bg-gray-900 border border-gray-200 dark:border-white/10 flex items-center justify-center">
                  {task.origImageUrl && !origImageFailed ? (
                    <>
                      <img
                        src={task.origImageUrl}
                        alt={task.signCode}
                        onClick={() => setLightboxUrl(task.origImageUrl || null)}
                        className="w-full h-full object-contain cursor-zoom-in"
                        onError={() => setOrigImageFailed(true)}
                      />
                      <a
                        href={task.origImageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 hover:bg-black/90 text-white text-[10px] font-mono transition-colors"
                      >
                        <ArrowSquareOut size={12} />
                        <span>{isEn ? 'Open' : 'Ảnh gốc'}</span>
                      </a>
                    </>
                  ) : catalogEntry ? (
                    <div className="flex flex-col items-center justify-center gap-2 p-4 bg-gray-50 dark:bg-black/30 w-full h-full">
                      <TrafficSignGraphic
                        sign={catalogEntry}
                        className="w-28 h-28 object-contain"
                      />
                      <span className="text-xs text-gray-400 dark:text-gray-500">
                        {isEn ? 'No original photo' : 'Chưa có ảnh gốc'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400">
                      {isEn ? 'No original photo' : 'Chưa có ảnh gốc'}
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Submitted evidence (equal height h-64) */}
              <div className="rounded-xl border border-gray-200/80 dark:border-white/10 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 min-h-[28px]">
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                    {isEn ? 'Submitted evidence' : 'Bằng chứng mới'}
                  </span>
                  {latestEvidence && (
                    <button
                      type="button"
                      disabled={isEarlyClassifying}
                      onClick={handleTriggerEarlyClassify}
                      className="px-3 py-1 rounded-lg border border-gray-200 dark:border-white/15 bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isEarlyClassifying
                        ? isEn
                          ? 'Analyzing...'
                          : 'Đang phân tích...'
                        : isEn
                          ? 'AI Check'
                          : 'Phân tích AI'}
                    </button>
                  )}
                </div>

                {latestEvidence && evidenceMedia ? (
                  <div className="relative h-64 rounded-xl overflow-hidden bg-gray-900 border border-gray-200 dark:border-white/10 flex items-center justify-center">
                    <img
                      src={evidenceMedia}
                      alt="Submitted evidence"
                      onClick={() => setLightboxUrl(evidenceMedia)}
                      className="w-full h-full object-contain cursor-zoom-in"
                    />
                    <a
                      href={evidenceMedia}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 hover:bg-black/90 text-white text-[10px] font-mono transition-colors"
                    >
                      <ArrowSquareOut size={12} />
                      <span>{isEn ? 'Open' : 'Ảnh gốc'}</span>
                    </a>
                  </div>
                ) : (
                  <div className="h-64 rounded-xl border border-dashed border-gray-200 dark:border-white/10 flex items-center justify-center text-xs text-gray-500 dark:text-gray-400">
                    {isEn ? 'No evidence submitted yet' : 'Chưa có bằng chứng mới'}
                  </div>
                )}
              </div>
            </div>

            {/* AI Classification Result (dedicated full-width block) */}
            {earlyClassifyResult && (() => {
              const aiCode =
                aiMatchedSign?.signCode ||
                earlyClassifyResult.standardCode ||
                earlyClassifyResult.className ||
                '—';
              const aiName = isEn
                ? aiMatchedSign?.nameEn || aiMatchedSign?.nameVi
                : aiMatchedSign?.nameVi || aiMatchedSign?.nameEn;
              const aiCategory = isEn
                ? aiMatchedSign?.category?.nameEn || aiMatchedSign?.category?.nameVi
                : aiMatchedSign?.category?.nameVi || aiMatchedSign?.category?.nameEn;

              return (
                <div className="space-y-2 pt-1">
                  <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                    {isEn ? 'AI result' : 'Kết quả phân tích AI'}
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3 px-4 rounded-xl border border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center justify-center p-1 shrink-0">
                        <TrafficSignGraphic
                          sign={{
                            code: aiCode,
                            nameVi: aiName || aiCode,
                            shape: (aiMatchedSign?.shape as any) || 'Circle',
                            color: (aiMatchedSign?.colorScheme as any) || 'Red-White',
                          }}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de]">
                            {aiCode}
                          </span>
                          {aiName && (
                            <span className="font-semibold text-gray-900 dark:text-white truncate">
                              {aiName}
                            </span>
                          )}
                        </div>
                        {(aiCategory || aiMatchedSign?.shape) && (
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            {[aiCategory, aiMatchedSign?.shape].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {earlyClassifyResult.confidence !== undefined && (
                        <span className="font-mono font-semibold text-gray-900 dark:text-white">
                          {Math.round(earlyClassifyResult.confidence * 100)}%
                        </span>
                      )}
                      {aiMatchedSign?.id && (
                        <button
                          type="button"
                          onClick={() => setIsSignModalOpen(true)}
                          className="font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer"
                        >
                          {isEn ? 'View sign' : 'Xem biển'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Reviewer Votes (full-width balanced strip below comparison) */}
            {evidenceDecisions.length > 0 && (
              <div className="space-y-2 pt-1">
                <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                  {isEn ? 'Reviewer votes' : 'Đánh giá từ Reviewer'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {evidenceDecisions.map((d) => {
                    const decisionLabel =
                      d.decision === 'STILL_ACTIVE' || d.decision === 'UNCHANGED'
                        ? isEn
                          ? 'Unchanged'
                          : 'Còn nguyên vẹn'
                        : d.decision === 'CHANGED'
                          ? isEn
                            ? 'Changed'
                            : 'Đổi loại biển'
                          : d.decision === 'REMOVED' || d.decision === 'MISSING'
                            ? isEn
                              ? 'Removed'
                              : 'Đã tháo dỡ'
                            : d.decision === 'INVALID'
                              ? isEn
                                ? 'Invalid'
                                : 'Từ chối'
                              : d.decision;

                    const revId = d.reviewerId || d.reviewer?.id;
                    const revName = d.reviewerName || d.reviewer?.fullName || 'Reviewer';

                    return (
                      <div
                        key={d.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3.5 rounded-xl border border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          {revId ? (
                            <UserIdentityButton
                              userId={revId}
                              initialUser={{
                                id: revId,
                                fullName: revName,
                                email: d.reviewerEmail || d.reviewer?.email || undefined,
                              }}
                              isEn={isEn}
                              onOpenProfile={(uid, summary) =>
                                setInspectingUser({ id: uid, summary })
                              }
                            />
                          ) : (
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {revName}
                            </span>
                          )}
                          <span className="text-gray-300 dark:text-gray-600">·</span>
                          <span className="font-medium text-[#007b8b] dark:text-[#00c4de]">
                            {decisionLabel}
                          </span>
                          {d.note && (
                            <span className="text-gray-500 dark:text-gray-400 truncate">
                              · {d.note}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-gray-400 shrink-0">
                          {d.decidedAt ? formatTaskDateTime(d.decidedAt) : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* ZONE 3: QUYẾT ĐỊNH XỬ LÝ */}
          {!isCompleted && (
            <section className="rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50/40 dark:bg-white/[0.01] p-4 sm:p-5 space-y-4">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                {isEn ? 'Decision' : 'Quyết định xử lý'}
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {decisionOptions.map((opt) => {
                  const isSelected = decision === opt.id;
                  let activeStyle = 'bg-[#007b8b] border-[#007b8b] text-white shadow-xs';
                  if (opt.id === 'retired' || opt.id === 'invalid') {
                    activeStyle = 'bg-red-600 border-red-600 text-white shadow-xs';
                  } else if (opt.id === 'recapture') {
                    activeStyle = 'bg-amber-600 border-amber-600 text-white shadow-xs';
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDecision(opt.id)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${isSelected
                        ? activeStyle
                        : 'bg-white dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10'
                        }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {decision === 'changed' && (() => {
                const pickedEntry = selectedChangeCode
                  ? catalogSigns.find(
                      (c) => c.signCode.toLowerCase() === selectedChangeCode.toLowerCase(),
                    )
                  : undefined;
                return (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
                      {isEn ? 'New sign type' : 'Loại biển mới'}
                    </label>
                    <div
                      className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs transition-colors ${
                        selectedChangeCode
                          ? 'border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40'
                          : 'border border-dashed border-gray-300 dark:border-white/20 bg-white/70 dark:bg-black/20 hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setIsSignPickerOpen(true)}
                        className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
                      >
                        {selectedChangeCode ? (
                          <>
                            <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center justify-center p-1 shrink-0">
                              <TrafficSignGraphic
                                sign={{
                                  code: selectedChangeCode,
                                  nameVi: pickedEntry?.nameVi || selectedChangeCode,
                                  shape: (pickedEntry?.shape as any) || 'Circle',
                                  color: (pickedEntry?.colorScheme as any) || 'Red-White',
                                }}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0">
                              <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] mr-2">
                                {selectedChangeCode}
                              </span>
                              <span className="font-semibold text-gray-900 dark:text-white truncate">
                                {pickedEntry
                                  ? isEn
                                    ? pickedEntry.nameEn || pickedEntry.nameVi
                                    : pickedEntry.nameVi || pickedEntry.nameEn
                                  : selectedChangeCode}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <MagnifyingGlass size={15} className="text-gray-400 shrink-0" />
                            <span className="text-gray-500 dark:text-gray-400">
                              {isEn ? 'No new sign selected' : 'Chưa chọn loại biển mới'}
                            </span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        {selectedChangeCode && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChangeCode('');
                              setSelectedChangeTypeId(null);
                            }}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                            title={isEn ? 'Clear selection' : 'Bỏ chọn'}
                          >
                            <X size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsSignPickerOpen(true)}
                          className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-[#007b8b]/10 dark:bg-white/10 dark:hover:bg-[#00c4de]/15 text-gray-700 hover:text-[#007b8b] dark:text-gray-200 dark:hover:text-[#00c4de] font-semibold transition-colors cursor-pointer"
                        >
                          {selectedChangeCode
                            ? isEn
                              ? 'Change'
                              : 'Đổi biển'
                            : isEn
                              ? 'Browse catalog'
                              : 'Chọn từ danh mục'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {decision === 'recapture' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
                    {isEn ? 'Recapture reason' : 'Lý do chụp lại'}
                  </label>
                  <input
                    type="text"
                    value={recaptureReason}
                    onChange={(e) => setRecaptureReason(e.target.value)}
                    placeholder={isEn ? 'Enter reason...' : 'Nhập lý do chụp lại...'}
                    className="w-full px-3.5 py-2 bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
                  {isEn ? 'Note' : 'Ghi chú'}
                </label>
                <input
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={isEn ? 'Optional note...' : 'Nhập ghi chú nếu có...'}
                  className="w-full px-3.5 py-2 bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={
                    isSubmitting ||
                    (decision === 'recapture' && !recaptureReason.trim()) ||
                    (decision === 'changed' && !selectedChangeCode)
                  }
                  onClick={handleConfirmDecision}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50 ${confirmButtonClass}`}
                >
                  {isSubmitting && <CircleNotch size={14} className="animate-spin" />}
                  <span>
                    {isSubmitting ? (isEn ? 'Processing...' : 'Đang xử lý...') : confirmButtonLabel}
                  </span>
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        isEn={isEn}
        onClose={() => setInspectingUser(null)}
      />

      {isHistoryModalOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
            onClick={() => setIsHistoryModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl max-w-3xl w-full shadow-2xl my-auto max-h-[90vh] flex flex-col overflow-hidden text-xs text-gray-800 dark:text-gray-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] shrink-0">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white truncate">
                    {isEn ? 'Task Execution History' : 'Lịch sử thực hiện nhiệm vụ'}
                  </h3>
                  <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400 truncate mt-0.5">
                    #{task.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Summary Card */}
                <div className="p-4 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-[#007b8b] dark:text-[#00c4de]">
                        {isEn ? 'Revalidation check' : 'Kiểm tra định kỳ'}
                      </span>
                      <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                        {task.signCode} • {task.signName}
                      </h4>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200">
                      {statusText}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-200/70 dark:border-white/10">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-black/25 border border-gray-200/70 dark:border-white/5 space-y-0.5">
                      <span className="text-[10px] text-gray-400 font-semibold block">
                        {isEn ? 'Submitted by' : 'Người gửi'}
                      </span>
                      <p className="font-bold text-gray-900 dark:text-white text-xs truncate">
                        {latestEvidence ? surveyorName : isEn ? 'Not submitted' : 'Chưa có'}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg bg-white dark:bg-black/25 border border-gray-200/70 dark:border-white/5 space-y-0.5">
                      <span className="text-[10px] text-gray-400 font-semibold block">
                        {isEn ? 'Reviewer votes' : 'Đánh giá từ Reviewer'}
                      </span>
                      <p className="font-bold text-gray-900 dark:text-white text-xs truncate">
                        {evidenceDecisions.length > 0
                          ? isEn
                            ? `${evidenceDecisions.length} votes`
                            : `${evidenceDecisions.length} đánh giá`
                          : isEn
                            ? 'Not reviewed yet'
                            : 'Chưa có'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Timeline */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wide flex items-center gap-1.5">
                    <Clock size={14} className="text-[#007b8b] dark:text-[#00c4de]" />
                    <span>{isEn ? 'Timeline' : 'Diễn biến'}</span>
                  </h4>

                  {signHistory?.lifecycleEvents && signHistory.lifecycleEvents.length > 0 ? (
                    <div>
                      {signHistory.lifecycleEvents.map((ev: any, idx: number) => {
                        const isLast = idx === signHistory.lifecycleEvents.length - 1;
                        const eventType = String(ev.eventType || ev.status || 'EVENT');
                        const eventLabels: Record<string, { vi: string; en: string }> = {
                          MARKED_STALE: { vi: 'Cần tái thẩm định', en: 'Marked stale' },
                          AUTO_DELISTED: { vi: 'Tạm ẩn do quá hạn', en: 'Auto delisted' },
                          REVALIDATED: { vi: 'Xác nhận còn nguyên vẹn', en: 'Revalidated' },
                          REVALIDATION_CHANGED: { vi: 'Đổi loại biển', en: 'Sign type changed' },
                          DECOMMISSIONED: { vi: 'Đã tháo dỡ', en: 'Decommissioned' },
                          CONFIRMED: { vi: 'Xác nhận tồn tại', en: 'Confirmed' },
                          DISPUTED: { vi: 'Báo cáo sai khác', en: 'Disputed' },
                          PUBLISHED: { vi: 'Phát hành lên bản đồ', en: 'Published' },
                        };
                        const labelEntry = eventLabels[eventType];
                        const eventLabel = labelEntry
                          ? isEn
                            ? labelEntry.en
                            : labelEntry.vi
                          : eventType;

                        const rawDate = ev.eventAt || ev.createdAt;
                        let formattedTime = '';
                        if (rawDate) {
                          const d = new Date(rawDate);
                          if (!isNaN(d.getTime())) {
                            const hh = String(d.getHours()).padStart(2, '0');
                            const mm = String(d.getMinutes()).padStart(2, '0');
                            const dd = String(d.getDate()).padStart(2, '0');
                            const mo = String(d.getMonth() + 1).padStart(2, '0');
                            const yyyy = d.getFullYear();
                            formattedTime = `${hh}:${mm} • ${dd}/${mo}/${yyyy}`;
                          }
                        }

                        const noteText = ev.metadata?.note || ev.metadata?.reason || ev.note;

                        return (
                          <div key={ev.id || idx} className="relative pl-7 pb-2.5 last:pb-0">
                            {!isLast && (
                              <span
                                aria-hidden="true"
                                className="absolute left-[9px] top-[22px] bottom-[-22px] w-0.5 bg-gray-200 dark:bg-white/15"
                              />
                            )}
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-[12px] z-10 w-5 h-5 rounded-full bg-white dark:bg-[#0A171C] border border-[#007b8b]/30 dark:border-[#00c4de]/40 flex items-center justify-center shadow-2xs"
                            >
                              <span className="w-2 h-2 rounded-full bg-[#007b8b] dark:bg-[#00c4de]" />
                            </span>

                            <div className="p-3 rounded-xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-gray-900 dark:text-white">
                                  {eventLabel}
                                </span>
                                {formattedTime && (
                                  <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                                    {formattedTime}
                                  </span>
                                )}
                              </div>

                              {noteText && (
                                <p className="text-xs text-gray-600 dark:text-gray-300 pt-0.5">
                                  {noteText}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500 dark:text-gray-400 py-4 text-center">
                      {isEn ? 'No timeline events recorded.' : 'Chưa có mốc thời gian nào.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {isSignModalOpen && aiMatchedSign && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
            onClick={() => setIsSignModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/15 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-left text-xs text-gray-800 dark:text-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header matching /catalog/:id */}
              <div className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10 shrink-0">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <h3 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
                    {isEn ? 'Traffic Sign Details' : 'Chi tiết biển báo'}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${aiMatchedSign.isActive
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                      : 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400 border-gray-200 dark:border-white/10'
                      }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${aiMatchedSign.isActive ? 'bg-emerald-500' : 'bg-gray-400'
                        }`}
                    />
                    {aiMatchedSign.isActive
                      ? isEn
                        ? 'Active'
                        : 'Đang hoạt động'
                      : isEn
                        ? 'Inactive'
                        : 'Không hoạt động'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSignModalOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* 2-Column Body matching /catalog/:id */}
              <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {/* Left Column (4 cols): Sign Graphic */}
                <div className="md:col-span-4 flex flex-col gap-3">
                  <div className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                    {isEn ? 'Sign preview' : 'Ảnh đại diện biển báo'}
                  </div>
                  <div className="relative aspect-square max-h-[240px] w-full rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-black/30 overflow-hidden flex items-center justify-center p-3">
                    <TrafficSignGraphic
                      sign={{
                        code: aiMatchedSign.signCode,
                        nameVi: aiMatchedSign.nameVi || aiMatchedSign.signCode,
                        name: aiMatchedSign.nameEn,
                        imageUrl: resolveImageUrl(
                          (aiMatchedSign as any).representativeImageKey ||
                          (aiMatchedSign as any).imageUrl,
                          aiMatchedSign.signCode,
                        ),
                        shape: (aiMatchedSign.shape as any) || 'Circle',
                        color: (aiMatchedSign.colorScheme as any) || 'Red-White',
                      }}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                {/* Right Column (8 cols): Read-only Catalog Fields */}
                <div className="md:col-span-8 flex flex-col gap-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                        {isEn ? 'Category' : 'Nhóm biển'}
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={
                          (isEn
                            ? aiMatchedSign.category?.nameEn || aiMatchedSign.category?.nameVi
                            : aiMatchedSign.category?.nameVi || aiMatchedSign.category?.nameEn) ||
                          '—'
                        }
                        className="w-full px-3 py-2 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/15 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                        {isEn ? 'Sign code' : 'Mã biển'}
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={aiMatchedSign.signCode}
                        className="w-full px-3 py-2 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/15 rounded-lg font-mono text-xs font-bold text-[#007b8b] dark:text-[#00c4de]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                      {isEn ? 'Vietnamese name' : 'Tên tiếng Việt'}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={aiMatchedSign.nameVi || '—'}
                      className="w-full px-3 py-2 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/15 rounded-lg text-xs text-gray-900 dark:text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                      {isEn ? 'English name' : 'Tên tiếng Anh'}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={aiMatchedSign.nameEn || '—'}
                      className="w-full px-3 py-2 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/15 rounded-lg text-xs text-gray-900 dark:text-white"
                    />
                  </div>

                  {Array.isArray((aiMatchedSign as any).allowedVehicles) &&
                    (aiMatchedSign as any).allowedVehicles.length > 0 && (
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                          {isEn ? 'Applicable vehicles' : 'Phương tiện áp dụng'}
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {(aiMatchedSign as any).allowedVehicles.map((v: string) => {
                            const vehicleMap: Record<string, { vi: string; en: string }> = {
                              CAR: { vi: 'Ô tô', en: 'Car' },
                              MOTORCYCLE: { vi: 'Xe máy', en: 'Motorcycle' },
                              TRUCK: { vi: 'Xe tải', en: 'Truck' },
                              BUS: { vi: 'Xe buýt', en: 'Bus' },
                              BICYCLE: { vi: 'Xe đạp', en: 'Bicycle' },
                              PEDESTRIAN: { vi: 'Người đi bộ', en: 'Pedestrian' },
                            };
                            const mapped = vehicleMap[v.toUpperCase()];
                            const label = mapped ? (isEn ? mapped.en : mapped.vi) : v;
                            return (
                              <span
                                key={v}
                                className="px-3 py-1 rounded-full bg-[#007b8b]/10 text-[#007b8b] dark:bg-[#00c4de]/10 dark:text-[#00c4de] border border-[#007b8b]/20 text-[11px] font-semibold"
                              >
                                {label}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {aiMatchedSign.labelingGuidelines && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                        {isEn ? 'Labeling guidelines' : 'Hướng dẫn gán nhãn'}
                      </label>
                      <div className="px-3 py-2 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/15 rounded-lg text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                        {aiMatchedSign.labelingGuidelines}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      <MissingSignMergeModal
        isOpen={isSignPickerOpen}
        pickerMode
        selectedReport={null}
        onClose={() => setIsSignPickerOpen(false)}
        onSelectCatalogCode={(code, signTypeId) => {
          setSelectedChangeCode(code);
          setSelectedChangeTypeId(signTypeId ?? null);
        }}
      />

      {lightboxUrl && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs animate-in fade-in"
            onClick={() => setLightboxUrl(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
            <img
              src={lightboxUrl}
              alt="Full preview"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
            />
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
