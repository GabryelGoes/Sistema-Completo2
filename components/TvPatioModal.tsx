import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Trash2, Plus, ImagePlus, ChevronUp, ChevronDown, ChevronRight, Pin, Bell, Volume2, Minus } from 'lucide-react';
import type { TvMediaObjectFit, TvMediaItem, TvScope, TvSlide, TvSlideType } from '../services/apiService';
import {
  getTvManage,
  normalizeTvMediaObjectFit,
  putTvWeeklyGoal,
  putTvChimeSchedule,
  createTvSlide,
  deleteTvSlide,
  updateTvSlide,
  putTvVideoSettings,
  uploadTvPatioMedia,
  listTvMedia,
  deleteTvMedia,
  formatTvMediaSize,
  TV_SHORT_VIDEO_MAX_MB,
} from '../services/apiService';
import type { TvChimeAlert, TvChimeKind, TvChimeScheduleConfig } from '../utils/tvChimeSchedule';
import { defaultTvChimeSchedule, normalizeTimeHHmm } from '../utils/tvChimeSchedule';
import { playTvChimeSound } from '../utils/tvChimeAudio';
import { useTvChimeSchedule, type TvChimeFirePayload } from '../hooks/useTvChimeSchedule';
import { TvChimeBannerCard } from './TvChimeBannerCard';
import { TvLivePreview, type TvPreviewDraft } from './tv/TvLivePreview';
import { TvSlideThumb } from './tv/TvSlideThumb';
import { ModalPortal } from './ui/ModalPortal';
import { SystemConfirmModal } from './ui/SystemConfirmModal';
import {
  RdaNativeModal,
  RdaNativeModalBody,
  RdaNativeFormActions,
} from './rdaNative';
import { TvPanelsSkeleton } from './skeletons/TvPanelsSkeleton';
import { useDesktopShellLayout } from './ui/DesktopShellContext';
import { SHELL_MODULE_OVERLAY_Z } from './ui/iosModalStyles';
import {
  desktopShellViewportOverlayClass,
  touchModuleOverlayBelowTopbarClass,
} from '../utils/desktopShellOverlay';
import { isTvImageFile, isTvVideoFile } from '../utils/tvMediaFile';
import {
  prepareTvImageForPreview,
  tvPreviewMediaPlaylist,
  tvPreviewMediaUrl,
} from '../utils/tvPreviewMedia';
import { selectPcVideoForTvSlide } from '../utils/tvLocalVideoAdmin';
import { mediaPlaylistForSave, normalizeMediaPlaylist } from '../utils/tvSlideVideo';
import type { TvVideoLayoutMode } from '../utils/tvVideoSettings';
import { DEFAULT_TV_VIDEO_SETTINGS } from '../utils/tvVideoSettings';
import { DynamicPill } from './ui/DynamicPill';
import { AnchoredHelp } from './ui/AnchoredHelp';
import { TvAdminSwitch } from './tv/TvAdminSwitch';
import { TvVideoMediaBlock } from './tv/TvVideoMediaBlock';
import { TvSlideTextControls } from './tv/TvSlideTextControls';
import {
  TV_BODY_FONT_DEFAULT,
  TV_TITLE_FONT_DEFAULT,
  normalizeTvBodyFontSize,
  normalizeTvTextAlign,
  normalizeTvTitleFontSize,
  type TvTextAlign,
} from '../utils/tvSlideLayout';

const SLIDE_TYPES: { value: TvSlideType; label: string }[] = [
  { value: 'notice', label: 'Aviso' },
  { value: 'alert', label: 'Alerta' },
  { value: 'image', label: 'Imagem' },
  { value: 'video', label: 'Vídeo' },
  { value: 'goal', label: 'Meta' },
];

const MEDIA_FIT_OPTIONS: { value: TvMediaObjectFit; label: string }[] = [
  { value: 'cover', label: 'Preencher' },
  { value: 'contain', label: 'Inteira' },
  { value: 'fill', label: 'Esticar' },
];

const CHIME_WEEKDAY_OPTS: { v: number; short: string }[] = [
  { v: 0, short: 'Dom' },
  { v: 1, short: 'Seg' },
  { v: 2, short: 'Ter' },
  { v: 3, short: 'Qua' },
  { v: 4, short: 'Qui' },
  { v: 5, short: 'Sex' },
  { v: 6, short: 'Sáb' },
];

const SLIDE_TYPE_LABEL: Record<TvSlideType, string> = {
  notice: 'Aviso',
  alert: 'Alerta',
  image: 'Imagem',
  video: 'Vídeo',
  goal: 'Meta',
};

const TV_PREVIEW_DRAFT_NEW_ID = '__tv-preview-draft__';

function addVideoToPlaylist(playlist: string[], url: string): string[] {
  const trimmed = url.trim();
  if (!trimmed || playlist.includes(trimmed)) return playlist;
  return [...playlist, trimmed];
}



function newTvChimeAlertId(): string {
  return typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `chime-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

interface TvPatioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TvPatioModal: React.FC<TvPatioModalProps> = ({ isOpen, onClose }) => {
  const isDesktopShell = useDesktopShellLayout();
  const [tvScope, setTvScope] = useState<TvScope>('patio');
  const [dataReady, setDataReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slides, setSlides] = useState<TvSlide[]>([]);
  const [videoLayoutMode, setVideoLayoutMode] = useState<TvVideoLayoutMode>(
    DEFAULT_TV_VIDEO_SETTINGS.layoutMode
  );
  const [videoSettingsSaving, setVideoSettingsSaving] = useState(false);
  const [weeklyLabel, setWeeklyLabel] = useState('Meta');
  const [weeklyGoalSaved, setWeeklyGoalSaved] = useState(false);
  const [goalValuesOpen, setGoalValuesOpen] = useState(false);
  const goalSnapshotRef = useRef({ label: 'Meta', current: '', target: '' });
  /** Texto livre evita "0" colado ao digitar em input type=number. */
  const [weeklyCurrentStr, setWeeklyCurrentStr] = useState('');
  const [weeklyTargetStr, setWeeklyTargetStr] = useState('');
  const [showWeeklyBar, setShowWeeklyBar] = useState(true);

  const [newType, setNewType] = useState<TvSlideType>('notice');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [newMediaPlaylist, setNewMediaPlaylist] = useState<string[]>([]);
  const [newDuration, setNewDuration] = useState(10);
  const [newGoalCurrent, setNewGoalCurrent] = useState(0);
  const [newGoalTarget, setNewGoalTarget] = useState(100000);
  const [newGoalLabel, setNewGoalLabel] = useState('Meta');
  const [newPlaySound, setNewPlaySound] = useState(false);
  const [newGoalShowValues, setNewGoalShowValues] = useState(false);
  const [newMediaFullscreen, setNewMediaFullscreen] = useState(true);
  const [newMediaObjectFit, setNewMediaObjectFit] = useState<TvMediaObjectFit>('cover');
  const [newTextAlign, setNewTextAlign] = useState<TvTextAlign>('center');
  const [newTitleFontSize, setNewTitleFontSize] = useState(TV_TITLE_FONT_DEFAULT);
  const [newBodyFontSize, setNewBodyFontSize] = useState(TV_BODY_FONT_DEFAULT);

  const [slideTypePickerOpen, setSlideTypePickerOpen] = useState(false);
  const [slideEditorOpen, setSlideEditorOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const [mediaLibrary, setMediaLibrary] = useState<TvMediaItem[]>([]);
  const newPreviewUrlRef = useRef<string | null>(null);
  const editPreviewUrlRef = useRef<string | null>(null);
  const scopeCacheRef = useRef<
    Partial<
      Record<
        TvScope,
        {
          slides: TvSlide[];
          videoLayoutMode: TvVideoLayoutMode;
          chimeConfig: TvChimeScheduleConfig;
          weeklyLabel: string;
          weeklyCurrentStr: string;
          weeklyTargetStr: string;
          showWeeklyBar: boolean;
          weeklyGoalSaved: boolean;
        }
      >
    >
  >({});
  const tvScopeRef = useRef(tvScope);
  tvScopeRef.current = tvScope;
  const [mediaLibraryLoading, setMediaLibraryLoading] = useState(false);
  const [deletingMediaId, setDeletingMediaId] = useState<string | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null
  );

  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [pendingDeleteSlideId, setPendingDeleteSlideId] = useState<string | null>(null);
  const pendingActiveRef = useRef<Record<string, { isActive: boolean; pinImmediate: boolean }>>({});
  const pendingPinRef = useRef<Record<string, { isActive: boolean; pinImmediate: boolean }>>({});
  const pinToggleLockRef = useRef<Record<string, boolean>>({});
  /** Muda a cada ação de fixar; leituras iniciadas antes disso são descartadas. */
  const pinEpochRef = useRef(0);
  const activeToggleGenRef = useRef<Record<string, number>>({});
  const [editForm, setEditForm] = useState<{
    slideType: TvSlideType;
    title: string;
    body: string;
    mediaUrl: string;
    mediaPlaylist: string[];
    durationSeconds: number;
    goalLabel: string;
    goalCurrent: number;
    goalTarget: number;
    playSound: boolean;
    goalShowValues: boolean;
    mediaFullscreen: boolean;
    mediaObjectFit: TvMediaObjectFit;
    textAlign: TvTextAlign;
    titleFontSize: number;
    bodyFontSize: number;
  } | null>(null);

  const [chimeConfig, setChimeConfig] = useState<TvChimeScheduleConfig>(() => defaultTvChimeSchedule());
  const [chimeSaving, setChimeSaving] = useState(false);
  const [chimeBanner, setChimeBanner] = useState<{
    title: string;
    message: string;
    kind: TvChimeKind;
    phase: 'pre' | 'main';
  } | null>(null);
  const [chimeModalOpen, setChimeModalOpen] = useState(false);
  const chimeConfigRef = useRef(chimeConfig);
  chimeConfigRef.current = chimeConfig;
  const chimeBannerTimerRef = useRef<number | null>(null);

  const loadMediaLibrary = async () => {
    setMediaLibraryLoading(true);
    try {
      const items = await listTvMedia(tvScope);
      setMediaLibrary(items);
    } catch {
      setMediaLibrary([]);
    } finally {
      setMediaLibraryLoading(false);
    }
  };

  const applyScopeSnapshot = (snapshot: {
    slides: TvSlide[];
    videoLayoutMode: TvVideoLayoutMode;
    chimeConfig: TvChimeScheduleConfig;
    weeklyLabel: string;
    weeklyCurrentStr: string;
    weeklyTargetStr: string;
    showWeeklyBar: boolean;
    weeklyGoalSaved: boolean;
  }) => {
    setSlides(snapshot.slides);
    setVideoLayoutMode(snapshot.videoLayoutMode);
    setChimeConfig(snapshot.chimeConfig);
    setWeeklyLabel(snapshot.weeklyLabel);
    setWeeklyCurrentStr(snapshot.weeklyCurrentStr);
    setWeeklyTargetStr(snapshot.weeklyTargetStr);
    setShowWeeklyBar(snapshot.showWeeklyBar);
    setWeeklyGoalSaved(snapshot.weeklyGoalSaved);
    setDataReady(true);
  };

  const load = async (_preferSlideId?: string | null, scope: TvScope = tvScopeRef.current) => {
    const cached = scopeCacheRef.current[scope];
    const hasPending =
      Object.keys(pendingActiveRef.current).length > 0 || Object.keys(pendingPinRef.current).length > 0;
    if (scope === tvScopeRef.current && cached && !hasPending) {
      applyScopeSnapshot(cached);
    } else if (scope === tvScopeRef.current && !cached) {
      setLoading(true);
    }
    setError(null);
    try {
      const pinEpoch = pinEpochRef.current;
      const data = await getTvManage(scope);
      if (pinEpoch !== pinEpochRef.current && scope === tvScopeRef.current) return;
      const slidesNext = data.slides.map((slide) => {
        const pendingPin = pendingPinRef.current[slide.id];
        const pending = pendingActiveRef.current[slide.id];
        let next = slide;
        if (pending) {
          if ((slide.isActive !== false) === pending.isActive) {
            delete pendingActiveRef.current[slide.id];
          } else {
            next = { ...next, isActive: pending.isActive, pinImmediate: pending.pinImmediate };
          }
        }
        if (pendingPin) {
          next = { ...next, isActive: pendingPin.isActive, pinImmediate: pendingPin.pinImmediate };
        }
        return next;
      });
      const snapshot = {
        slides: slidesNext,
        videoLayoutMode: data.videoSettings?.layoutMode ?? DEFAULT_TV_VIDEO_SETTINGS.layoutMode,
        chimeConfig: data.chimeSchedule,
        weeklyLabel: data.weeklyGoal ? data.weeklyGoal.label || 'Meta' : 'Meta',
        weeklyCurrentStr: data.weeklyGoal ? String(data.weeklyGoal.currentAmount ?? 0) : '',
        weeklyTargetStr: data.weeklyGoal ? String(data.weeklyGoal.targetAmount ?? 0) : '',
        showWeeklyBar: data.weeklyGoal ? data.weeklyGoal.showWeeklyBar !== false : true,
        weeklyGoalSaved: Boolean(data.weeklyGoal),
      };
      scopeCacheRef.current[scope] = snapshot;
      if (scope === tvScopeRef.current) applyScopeSnapshot(snapshot);
    } catch (e) {
      if (scope === tvScopeRef.current && !scopeCacheRef.current[scope]) {
        setError(e instanceof Error ? e.message : 'Erro ao carregar.');
        setDataReady(false);
      }
    } finally {
      if (scope === tvScopeRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setDataReady(false);
      setError(null);
      setEditingSlideId(null);
      setEditForm(null);
      setPendingDeleteSlideId(null);
      setChimeBanner(null);
      setChimeModalOpen(false);
      setUploadFeedback(null);
      setSlideTypePickerOpen(false);
      setSlideEditorOpen(false);
      setGoalValuesOpen(false);
      pendingActiveRef.current = {};
      pendingPinRef.current = {};
      activeToggleGenRef.current = {};
      scopeCacheRef.current = {};
      if (newPreviewUrlRef.current) {
        URL.revokeObjectURL(newPreviewUrlRef.current);
        newPreviewUrlRef.current = null;
      }
      if (editPreviewUrlRef.current) {
        URL.revokeObjectURL(editPreviewUrlRef.current);
        editPreviewUrlRef.current = null;
      }
      if (chimeBannerTimerRef.current) {
        window.clearTimeout(chimeBannerTimerRef.current);
        chimeBannerTimerRef.current = null;
      }
      return;
    }
    const cached = scopeCacheRef.current[tvScope];
    if (cached) applyScopeSnapshot(cached);
    void load();
    void loadMediaLibrary();
    const other: TvScope = tvScope === 'patio' ? 'laboratorio' : 'patio';
    if (!scopeCacheRef.current[other]) void load(null, other);
  }, [isOpen, tvScope]);

  const weeklyCurrentNum = useMemo(() => {
    const d = weeklyCurrentStr.replace(/\D/g, '');
    if (d === '') return 0;
    return Number(d) || 0;
  }, [weeklyCurrentStr]);

  const weeklyTargetNum = useMemo(() => {
    const d = weeklyTargetStr.replace(/\D/g, '');
    if (d === '') return 0;
    return Number(d) || 0;
  }, [weeklyTargetStr]);

  const onChimeFire = useCallback((payload: TvChimeFirePayload) => {
    const cfg = chimeConfigRef.current;
    const seconds =
      payload.phase === 'pre'
        ? Math.min(18, Math.max(8, cfg.bannerSeconds))
        : cfg.bannerSeconds;
    if (chimeBannerTimerRef.current) {
      window.clearTimeout(chimeBannerTimerRef.current);
    }
    if (payload.phase === 'pre' && cfg.preNotifyMinutes > 0) {
      setChimeBanner({
        title: `Em ${cfg.preNotifyMinutes} min`,
        message: `${payload.alert.label} · ${payload.alert.time}`,
        kind: 'info',
        phase: 'pre',
      });
    } else if (payload.phase === 'main') {
      setChimeBanner({
        title: payload.alert.label,
        message: payload.alert.message || '—',
        kind: payload.alert.kind,
        phase: 'main',
      });
    }
    chimeBannerTimerRef.current = window.setTimeout(() => {
      setChimeBanner(null);
      chimeBannerTimerRef.current = null;
    }, seconds * 1000);
  }, []);

  useTvChimeSchedule({
    enabled: isOpen && dataReady && chimeConfig.masterEnabled,
    config: chimeConfig,
    onFire: onChimeFire,
  });

  const enabledChimeAlerts = useMemo(
    () => chimeConfig.alerts.filter((a) => a.enabled),
    [chimeConfig.alerts]
  );

  const cloudVideos = useMemo(
    () => mediaLibrary.filter((m) => m.mediaType === 'video'),
    [mediaLibrary]
  );

  const videoSlides = useMemo(() => slides.filter((s) => s.slideType === 'video'), [slides]);
  const primaryVideoSlide = videoSlides[0] ?? null;
  const isSingleVideoMode = videoLayoutMode === 'single_rotate';

  const mergeVideoSlidesIntoOne = async () => {
    if (videoSlides.length <= 1) return;
    setLoading(true);
    setError(null);
    try {
      const first = videoSlides[0];
      const urls: string[] = [];
      for (const s of videoSlides) {
        for (const u of normalizeMediaPlaylist(s)) {
          if (!urls.includes(u)) urls.push(u);
        }
      }
      const saved = mediaPlaylistForSave(urls);
      await updateTvSlide(first.id, {
        slideType: 'video',
        mediaPlaylist: saved.mediaPlaylist,
        mediaUrl: saved.mediaUrl,
      });
      for (const s of videoSlides.slice(1)) {
        await deleteTvSlide(s.id);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao unir slides de vídeo.');
    } finally {
      setLoading(false);
    }
  };

  const applyVideoLayoutMode = async (next: TvVideoLayoutMode) => {
    if (next === videoLayoutMode) return;
    if (next === 'single_rotate' && videoSlides.length > 1) {
      await mergeVideoSlidesIntoOne();
    }
    setVideoSettingsSaving(true);
    setError(null);
    try {
      await putTvVideoSettings(next, tvScope);
      setVideoLayoutMode(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar configuração de vídeos.');
    } finally {
      setVideoSettingsSaving(false);
    }
  };

  const openPrimaryVideoSlide = () => {
    if (!primaryVideoSlide) {
      openNewSlideEditor('video');
      return;
    }
    startEdit(primaryVideoSlide);
  };

  const saveVideoPlaylist = async (slideId: string, playlist: string[], feedbackText?: string) => {
    const saved = mediaPlaylistForSave(playlist);
    if (!saved.mediaUrl) {
      setError('Adicione pelo menos um vídeo na rotação.');
      return;
    }
    setError(null);
    try {
      await updateTvSlide(slideId, {
        slideType: 'video',
        mediaPlaylist: saved.mediaPlaylist,
        mediaUrl: saved.mediaUrl,
      });
      await load();
      setEditForm((f) =>
        editingSlideId === slideId && f
          ? { ...f, mediaPlaylist: saved.mediaPlaylist, mediaUrl: saved.mediaUrl ?? '' }
          : f
      );
      setUploadFeedback({
        tone: 'success',
        text: feedbackText ?? `${saved.mediaPlaylist.length} vídeo(s) na rotação — salvo automaticamente.`,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar vídeos.');
      throw e;
    }
  };

  const resolveVideoSlideId = (target: 'new' | 'edit' | 'primary'): string | null => {
    if (target === 'primary') return primaryVideoSlide?.id ?? null;
    if (target === 'edit') return editingSlideId;
    if (isSingleVideoMode && primaryVideoSlide) return primaryVideoSlide.id;
    return null;
  };

  const appendVideoAndSave = async (
    url: string,
    target: 'new' | 'edit' | 'primary',
    successText?: string
  ) => {
    const slideId = resolveVideoSlideId(target);
    if (slideId) {
      const slide = slides.find((s) => s.id === slideId) ?? primaryVideoSlide;
      const base = slide ? normalizeMediaPlaylist(slide) : [];
      const next = addVideoToPlaylist(base, url);
      if (slide && editingSlideId !== slideId) {
        startEdit(slide);
      } else {
        setEditForm((f) => (f ? { ...f, mediaPlaylist: next, slideType: 'video' } : f));
      }
      await saveVideoPlaylist(slideId, next, successText);
      return;
    }
    setNewMediaPlaylist((list) => addVideoToPlaylist(list, url));
    setNewType('video');
    setSlideEditorOpen(true);
    setUploadFeedback({
      tone: 'success',
      text: successText ?? 'Vídeo adicionado. Toque em «Adicionar à rotação» para criar o slide.',
    });
  };

  if (!isOpen) return null;

  const saveWeekly = async (opts?: { showBar?: boolean }) => {
    const creating = !weeklyGoalSaved;
    const nextShowBar = creating ? true : (opts?.showBar ?? showWeeklyBar);
    setLoading(true);
    setError(null);
    try {
      await putTvWeeklyGoal(
        {
          label: weeklyLabel.trim() || 'Meta',
          currentAmount: weeklyCurrentNum,
          targetAmount: weeklyTargetNum,
          showWeeklyBar: nextShowBar,
        },
        tvScope
      );
      setWeeklyGoalSaved(true);
      setShowWeeklyBar(nextShowBar);
      setGoalValuesOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const toggleWeeklyBar = async () => {
    if (!weeklyGoalSaved) return;
    const next = !showWeeklyBar;
    setShowWeeklyBar(next);
    await saveWeekly({ showBar: next });
  };

  const saveChime = async () => {
    setChimeSaving(true);
    setError(null);
    try {
      const saved = await putTvChimeSchedule(chimeConfig, tvScope);
      setChimeConfig(saved);
      setChimeModalOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar horários da TV.');
    } finally {
      setChimeSaving(false);
    }
  };

  /** O interruptor “Ativar rotina” persiste na API na hora (não depende só do botão Salvar). */
  const toggleChimeMasterEnabled = async () => {
    const prev = chimeConfigRef.current;
    const next = { ...prev, masterEnabled: !prev.masterEnabled };
    setChimeConfig(next);
    setChimeSaving(true);
    setError(null);
    try {
      const saved = await putTvChimeSchedule(next, tvScope);
      setChimeConfig(saved);
    } catch (e) {
      setChimeConfig(prev);
      setError(
        e instanceof Error
          ? e.message
          : 'Erro ao salvar rotina. Verifique se a migração da TV foi aplicada no Supabase ou use “Salvar horários da TV”.'
      );
    } finally {
      setChimeSaving(false);
    }
  };

  const addSlide = async () => {
    if (uploading) return;
    if (newType === 'video' && isSingleVideoMode && primaryVideoSlide) {
      setError('Só é permitido 1 slide de vídeo neste modo. Edite o slide existente para adicionar mais arquivos.');
      openPrimaryVideoSlide();
      return;
    }
    if (newType === 'video' && newMediaPlaylist.length === 0) {
      setError('Adicione pelo menos um vídeo na rotação antes de salvar.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const videoMedia = newType === 'video' ? mediaPlaylistForSave(newMediaPlaylist) : null;
      const createdId = await createTvSlide(
        {
          slideType: newType,
          title: newTitle,
          body: newBody,
          mediaUrl: newType === 'video' ? videoMedia!.mediaUrl : newMediaUrl.trim() || null,
          mediaPlaylist: newType === 'video' ? videoMedia!.mediaPlaylist : undefined,
          durationSeconds: Math.min(300, Math.max(3, newDuration)),
          sortOrder: slides.length,
          isActive: true,
          goalCurrent: newType === 'goal' ? newGoalCurrent : null,
          goalTarget: newType === 'goal' ? newGoalTarget : null,
          goalLabel: newType === 'goal' ? newGoalLabel : null,
          playSound: newPlaySound,
          goalShowValues: newType === 'goal' ? newGoalShowValues : false,
          mediaFullscreen: (newType === 'image' || newType === 'video') ? newMediaFullscreen : false,
          mediaObjectFit: (newType === 'image' || newType === 'video') ? newMediaObjectFit : undefined,
          textAlign: newTextAlign,
          titleFontSize: newTitleFontSize,
          bodyFontSize: newBodyFontSize,
        },
        tvScope
      );
      setNewTitle('');
      setNewBody('');
      setNewTextAlign('center');
      setNewTitleFontSize(TV_TITLE_FONT_DEFAULT);
      setNewBodyFontSize(TV_BODY_FONT_DEFAULT);
      setNewMediaUrl('');
      setNewMediaPlaylist([]);
      setNewMediaFullscreen(true);
      setNewMediaObjectFit('cover');
      await load(createdId || null);
      setSlideEditorOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const requestRemoveSlide = (id: string) => {
    setPendingDeleteSlideId(id);
  };

  const cancelRemoveSlide = () => {
    setPendingDeleteSlideId(null);
  };

  const confirmRemoveSlide = async () => {
    const id = pendingDeleteSlideId;
    if (!id) return;
    setPendingDeleteSlideId(null);
    setLoading(true);
    try {
      await deleteTvSlide(id);
      if (editingSlideId === id) {
        setEditingSlideId(null);
        setEditForm(null);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const toggleActive = (s: TvSlide) => {
    const nextActive = s.isActive === false;
    const nextPin = nextActive ? s.pinImmediate === true : false;
    const gen = (activeToggleGenRef.current[s.id] ?? 0) + 1;
    activeToggleGenRef.current[s.id] = gen;
    const snapshot = { isActive: s.isActive !== false, pinImmediate: s.pinImmediate === true };
    pendingActiveRef.current[s.id] = { isActive: nextActive, pinImmediate: nextPin };
    setSlides((prev) => {
      const next = prev.map((slide) =>
        slide.id === s.id ? { ...slide, isActive: nextActive, pinImmediate: nextPin } : slide
      );
      const cached = scopeCacheRef.current[tvScopeRef.current];
      if (cached) scopeCacheRef.current[tvScopeRef.current] = { ...cached, slides: next };
      return next;
    });
    setError(null);
    void updateTvSlide(s.id, { isActive: nextActive })
      .then(() => {
        if (activeToggleGenRef.current[s.id] !== gen) return;
      })
      .catch((e) => {
        if (activeToggleGenRef.current[s.id] !== gen) return;
        delete pendingActiveRef.current[s.id];
        setSlides((prev) =>
          prev.map((slide) =>
            slide.id === s.id
              ? { ...slide, isActive: snapshot.isActive, pinImmediate: snapshot.pinImmediate }
              : slide
          )
        );
        setError(e instanceof Error ? e.message : 'Erro ao atualizar o slide.');
      });
  };

  /** Fixa o slide na TV (sem rotação); só um por vez. Slide pausado também pode: fixar reativa e exibe na hora. */
  const togglePinImmediate = (s: TvSlide) => {
    if (Object.values(pinToggleLockRef.current).some(Boolean)) return;
    pinToggleLockRef.current[s.id] = true;
    pinEpochRef.current += 1;
    delete pendingActiveRef.current[s.id];
    const currentlyPinned = s.pinImmediate === true;
    const nextPin = !currentlyPinned;
    const nextActive = nextPin ? true : s.isActive !== false;
    const snapshot = slides.map((slide) => ({
      id: slide.id,
      isActive: slide.isActive !== false,
      pinImmediate: slide.pinImmediate === true,
    }));
    pendingPinRef.current[s.id] = { pinImmediate: nextPin, isActive: nextActive };
    if (nextPin) {
      for (const other of slides) {
        if (other.id !== s.id && other.pinImmediate) {
          pendingPinRef.current[other.id] = { pinImmediate: false, isActive: other.isActive !== false };
        }
      }
    }
    setSlides((prev) => {
      const next = prev.map((slide) => {
        if (slide.id === s.id) {
          return { ...slide, pinImmediate: nextPin, isActive: nextActive };
        }
        return nextPin && slide.pinImmediate ? { ...slide, pinImmediate: false } : slide;
      });
      const cached = scopeCacheRef.current[tvScopeRef.current];
      if (cached) scopeCacheRef.current[tvScopeRef.current] = { ...cached, slides: next };
      return next;
    });
    setError(null);
    void updateTvSlide(s.id, nextPin ? { pinImmediate: true, isActive: true } : { pinImmediate: false })
      .then(() => {
        // Gravado: a próxima leitura do servidor é a fonte da verdade.
        pendingPinRef.current = {};
        pinEpochRef.current += 1;
        return load();
      })
      .catch((e) => {
        pendingPinRef.current = {};
        pinEpochRef.current += 1;
        setSlides((prev) => {
          const restored = prev.map((slide) => {
            const before = snapshot.find((item) => item.id === slide.id);
            return before
              ? { ...slide, isActive: before.isActive, pinImmediate: before.pinImmediate }
              : slide;
          });
          const cached = scopeCacheRef.current[tvScopeRef.current];
          if (cached) scopeCacheRef.current[tvScopeRef.current] = { ...cached, slides: restored };
          return restored;
        });
        setError(e instanceof Error ? e.message : 'Erro ao fixar o slide.');
      })
      .finally(() => {
        pinToggleLockRef.current[s.id] = false;
      });
  };

  const handleDeleteMedia = async (item: TvMediaItem) => {
    if (
      !confirm(
        `Excluir "${item.title || item.fileName}" da biblioteca?\n\nSlides que já usam este vídeo mantêm o link até você editá-los.`
      )
    ) {
      return;
    }
    setDeletingMediaId(item.id);
    setError(null);
    try {
      await deleteTvMedia(item.id);
      if (newMediaPlaylist.includes(item.mediaUrl)) {
        setNewMediaPlaylist((list) => list.filter((u) => u !== item.mediaUrl));
      }
      setEditForm((f) =>
        f?.mediaPlaylist.includes(item.mediaUrl)
          ? { ...f, mediaPlaylist: f.mediaPlaylist.filter((u) => u !== item.mediaUrl), mediaUrl: f.mediaUrl === item.mediaUrl ? '' : f.mediaUrl }
          : f
      );
      await loadMediaLibrary();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao excluir vídeo');
    } finally {
      setDeletingMediaId(null);
    }
  };

  const rememberPreviewUrl = (slot: 'new' | 'edit', url: string | null) => {
    const ref = slot === 'new' ? newPreviewUrlRef : editPreviewUrlRef;
    if (ref.current && ref.current !== url) URL.revokeObjectURL(ref.current);
    ref.current = url && url.startsWith('blob:') ? url : null;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    setUploadFeedback(null);
    try {
      const prepared = isTvImageFile(file) ? prepareTvImageForPreview(file) : { file, previewUrl: '' };
      if (prepared.previewUrl) {
        rememberPreviewUrl('new', prepared.previewUrl);
        setNewMediaUrl(prepared.previewUrl);
        setNewType('image');
      }
      const { url } = await uploadTvPatioMedia(prepared.file, tvScope);
      setNewMediaUrl(url);
      rememberPreviewUrl('new', null);
      if (isTvVideoFile(file)) {
        setNewType('video');
        setNewMediaPlaylist((list) => (list.includes(url) ? list : [...list, url]));
      } else if (isTvImageFile(file)) {
        setNewType('image');
      }
      await loadMediaLibrary();
      setUploadFeedback({ tone: 'success', text: `Arquivo enviado: ${file.name}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha no upload';
      setError(msg);
      setUploadFeedback({ tone: 'error', text: msg });
    } finally {
      setUploading(false);
    }
  };

  const handlePickPcVideo = async (target: 'new' | 'edit' | 'primary') => {
    setUploading(true);
    setError(null);
    setUploadFeedback(null);
    try {
      const { fileName, mediaUrl } = await selectPcVideoForTvSlide();
      await appendVideoAndSave(mediaUrl, target, `Vídeo "${fileName}" adicionado à rotação.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível configurar o vídeo';
      if (msg !== 'Seleção cancelada.') {
        setError(msg);
        setUploadFeedback({ tone: 'error', text: msg });
      }
    } finally {
      setUploading(false);
    }
  };

  const handleVideoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'new' | 'edit' | 'primary'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isTvVideoFile(file)) {
      const msg = 'Escolha um vídeo (MP4, MOV, WebM, etc.).';
      setError(msg);
      setUploadFeedback({ tone: 'error', text: msg });
      return;
    }
    if (file.size > TV_SHORT_VIDEO_MAX_MB * 1024 * 1024) {
      setUploadFeedback({
        tone: 'error',
        text: `Vídeo grande demais para a nuvem (${formatTvMediaSize(file.size)}). Use o botão "Selecionar vídeo no computador" acima.`,
      });
      return;
    }
    setUploading(true);
    setError(null);
    setUploadFeedback(null);
    try {
      const { url } = await uploadTvPatioMedia(file, tvScope);
      await loadMediaLibrary();
      await appendVideoAndSave(
        url,
        target,
        `Vídeo enviado (${formatTvMediaSize(file.size)}) e adicionado à rotação.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha no upload';
      setError(msg);
      setUploadFeedback({ tone: 'error', text: msg });
    } finally {
      setUploading(false);
    }
  };

  const startEdit = (s: TvSlide) => {
    const playlist = normalizeMediaPlaylist(s);
    setEditingSlideId(s.id);
    setEditForm({
      slideType: s.slideType,
      title: s.title,
      body: s.body,
      mediaUrl: s.mediaUrl ?? '',
      mediaPlaylist: playlist,
      durationSeconds: s.durationSeconds,
      goalLabel: s.goalLabel ?? '',
      goalCurrent: s.goalCurrent ?? 0,
      goalTarget: s.goalTarget ?? 0,
      playSound: s.playSound === true,
      goalShowValues: s.goalShowValues === true,
      mediaFullscreen: s.mediaFullscreen === true,
      mediaObjectFit: normalizeTvMediaObjectFit(s.mediaObjectFit),
      textAlign: normalizeTvTextAlign(s.textAlign),
      titleFontSize: normalizeTvTitleFontSize(s.titleFontSize),
      bodyFontSize: normalizeTvBodyFontSize(s.bodyFontSize),
    });
  };

  const cancelEdit = () => {
    rememberPreviewUrl('edit', null);
    setEditingSlideId(null);
    setEditForm(null);
  };

  const saveEdit = async () => {
    if (!editingSlideId || !editForm || uploading) return;
    if (editForm.slideType === 'video' && isSingleVideoMode) {
      const otherVideo = slides.find((s) => s.slideType === 'video' && s.id !== editingSlideId);
      if (otherVideo) {
        setError('Só é permitido 1 slide de vídeo neste modo.');
        return;
      }
    }
    if (editForm.slideType === 'video' && normalizeMediaPlaylist(editForm).length === 0) {
      setError('O slide de vídeo precisa de pelo menos um arquivo na rotação.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const isGoal = editForm.slideType === 'goal';
      const videoMedia =
        editForm.slideType === 'video' ? mediaPlaylistForSave(editForm.mediaPlaylist) : null;
      const patch: Partial<Omit<TvSlide, 'id'>> = {
        slideType: editForm.slideType,
        title: editForm.title,
        body: editForm.body,
        mediaUrl:
          editForm.slideType === 'video'
            ? videoMedia!.mediaUrl
            : editForm.mediaUrl.trim()
              ? editForm.mediaUrl.trim()
              : null,
        mediaPlaylist:
          editForm.slideType === 'video'
            ? videoMedia!.mediaPlaylist
            : editForm.mediaUrl.trim()
              ? [editForm.mediaUrl.trim()]
              : [],
        durationSeconds: Math.min(300, Math.max(3, Number(editForm.durationSeconds) || 10)),
        mediaFullscreen: (editForm.slideType === 'image' || editForm.slideType === 'video') ? editForm.mediaFullscreen : false,
        textAlign: editForm.textAlign,
        titleFontSize: editForm.titleFontSize,
        bodyFontSize: editForm.bodyFontSize,
      };
      if (editForm.slideType === 'image' || editForm.slideType === 'video') {
        patch.mediaObjectFit = editForm.mediaObjectFit;
      }
      if (isGoal) {
        patch.goalLabel = editForm.goalLabel.trim() || null;
        patch.goalCurrent = Number(editForm.goalCurrent) || 0;
        patch.goalTarget = Number(editForm.goalTarget) || 0;
        patch.goalShowValues = editForm.goalShowValues === true;
      } else {
        patch.goalCurrent = null;
        patch.goalTarget = null;
        patch.goalLabel = null;
        patch.goalShowValues = false;
      }
      patch.playSound = editForm.playSound === true;
      await updateTvSlide(editingSlideId, patch);
      rememberPreviewUrl('edit', null);
      setEditingSlideId(null);
      setEditForm(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const moveSlide = async (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= slides.length) return;
    const a = slides[index];
    const b = slides[next];
    const orderA = a.sortOrder ?? index;
    const orderB = b.sortOrder ?? next;
    setLoading(true);
    setError(null);
    try {
      await updateTvSlide(a.id, { sortOrder: orderB });
      await updateTvSlide(b.id, { sortOrder: orderA });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const handleEditFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    setUploadFeedback(null);
    try {
      const prepared = isTvImageFile(file) ? prepareTvImageForPreview(file) : { file, previewUrl: '' };
      if (prepared.previewUrl) {
        rememberPreviewUrl('edit', prepared.previewUrl);
        setEditForm((prev) => (prev ? { ...prev, mediaUrl: prepared.previewUrl, slideType: 'image' } : prev));
      }
      const { url } = await uploadTvPatioMedia(prepared.file, tvScope);
      rememberPreviewUrl('edit', null);
      setEditForm((prev) => {
        if (!prev) return prev;
        const next = { ...prev, mediaUrl: url };
        if (isTvVideoFile(file)) return { ...next, slideType: 'video' as TvSlideType };
        if (isTvImageFile(file)) return { ...next, slideType: 'image' as TvSlideType };
        return next;
      });
      await loadMediaLibrary();
      setUploadFeedback({ tone: 'success', text: `Arquivo enviado: ${file.name}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha no upload';
      setError(msg);
      setUploadFeedback({ tone: 'error', text: msg });
    } finally {
      setUploading(false);
    }
  };


  const setScope = (scope: TvScope) => {
    if (scope === tvScope) return;
    setTvScope(scope);
    setEditingSlideId(null);
    setEditForm(null);
    setPendingDeleteSlideId(null);
    setSlideTypePickerOpen(false);
    setSlideEditorOpen(false);
    setChimeModalOpen(false);
    setGoalValuesOpen(false);
    pendingActiveRef.current = {};
    pendingPinRef.current = {};
    activeToggleGenRef.current = {};
    const cached = scopeCacheRef.current[scope];
    if (cached) applyScopeSnapshot(cached);
    else {
      setDataReady(false);
      setSlides([]);
    }
  };

  const resetNewSlideForm = (type: TvSlideType) => {
    setNewType(type);
    setNewTitle('');
    setNewBody('');
    rememberPreviewUrl('new', null);
    setNewMediaUrl('');
    setNewMediaPlaylist([]);
    setNewDuration(10);
    setNewGoalCurrent(0);
    setNewGoalTarget(100000);
    setNewGoalLabel('Meta');
    setNewPlaySound(false);
    setNewGoalShowValues(false);
    setNewMediaFullscreen(type === 'image' || type === 'video');
    setNewMediaObjectFit('cover');
    setUploadFeedback(null);
  };

  const openNewSlideEditor = (type: TvSlideType) => {
    if (type === 'video' && isSingleVideoMode && primaryVideoSlide) {
      setSlideTypePickerOpen(false);
      startEdit(primaryVideoSlide);
      setUploadFeedback({
        tone: 'success',
        text: 'Edite o slide de vídeo existente para adicionar ou reordenar arquivos.',
      });
      return;
    }
    resetNewSlideForm(type);
    setSlideTypePickerOpen(false);
    setSlideEditorOpen(true);
  };

  const formatGoalMoney = (value: number) =>
    value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

  const openGoalValues = () => {
    goalSnapshotRef.current = {
      label: weeklyLabel,
      current: weeklyCurrentStr,
      target: weeklyTargetStr,
    };
    setGoalValuesOpen(true);
  };

  const cancelGoalValues = () => {
    setWeeklyLabel(goalSnapshotRef.current.label);
    setWeeklyCurrentStr(goalSnapshotRef.current.current);
    setWeeklyTargetStr(goalSnapshotRef.current.target);
    setGoalValuesOpen(false);
  };

  const bumpGoalAmount = (which: 'current' | 'target', delta: number) => {
    const base = which === 'current' ? weeklyCurrentNum : weeklyTargetNum;
    const next = String(Math.max(0, base + delta));
    if (which === 'current') setWeeklyCurrentStr(next);
    else setWeeklyTargetStr(next);
  };

  const goalValuesFields = (
    <div className="tv-admin tv-admin-stack">
      <div>
        <label className="tv-admin-label">Rótulo</label>
        <input
          value={weeklyLabel}
          onChange={(e) => setWeeklyLabel(e.target.value)}
          className="tv-admin-input"
        />
      </div>
      <div>
        <label className="tv-admin-label">Atual (R$)</label>
        <div className="tv-admin-stepper">
          <button
            type="button"
            className="tv-admin-stepper__btn apple-press"
            aria-label="Diminuir valor atual"
            onClick={() => bumpGoalAmount('current', -1000)}
          >
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={weeklyCurrentStr}
            onChange={(e) => {
              const d = e.target.value.replace(/\D/g, '');
              setWeeklyCurrentStr(d === '' ? '' : String(Number(d)));
            }}
            className="tv-admin-input"
            placeholder="0"
          />
          <button
            type="button"
            className="tv-admin-stepper__btn apple-press"
            aria-label="Aumentar valor atual"
            onClick={() => bumpGoalAmount('current', 1000)}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="tv-admin-stepper__jumps">
          {[1000, 5000, 10000].map((step) => (
            <button
              key={`cur-${step}`}
              type="button"
              className="tv-admin-btn apple-press"
              onClick={() => bumpGoalAmount('current', step)}
            >
              +{step.toLocaleString('pt-BR')}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="tv-admin-label">Objetivo (R$)</label>
        <div className="tv-admin-stepper">
          <button
            type="button"
            className="tv-admin-stepper__btn apple-press"
            aria-label="Diminuir objetivo"
            onClick={() => bumpGoalAmount('target', -1000)}
          >
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={weeklyTargetStr}
            onChange={(e) => {
              const d = e.target.value.replace(/\D/g, '');
              setWeeklyTargetStr(d === '' ? '' : String(Number(d)));
            }}
            className="tv-admin-input"
            placeholder="0"
          />
          <button
            type="button"
            className="tv-admin-stepper__btn apple-press"
            aria-label="Aumentar objetivo"
            onClick={() => bumpGoalAmount('target', 1000)}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="tv-admin-stepper__jumps">
          {[1000, 5000, 10000].map((step) => (
            <button
              key={`tgt-${step}`}
              type="button"
              className="tv-admin-btn apple-press"
              onClick={() => bumpGoalAmount('target', step)}
            >
              +{step.toLocaleString('pt-BR')}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const slideEditFields = editForm ? (
    <div className="tv-admin tv-admin--embedded tv-admin-stack">
                <div className="tv-admin-chips tv-admin-chips--5">
                  {SLIDE_TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() =>
                        setEditForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                slideType: t.value,
                                goalShowValues: t.value === 'goal' ? prev.goalShowValues : false,
                              }
                            : prev
                        )
                      }
                      className={`tv-admin-chip apple-press${editForm.slideType === t.value ? ' is-on' : ''}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="tv-admin-label">Título</label>
                  <input
                    value={editForm.title}
                    onChange={(e) => setEditForm((f) => (f ? { ...f, title: e.target.value } : f))}
                    className="tv-admin-input"
                  />
                </div>
                {(editForm.slideType === 'notice' || editForm.slideType === 'alert') && (
                  <div>
                    <label className="tv-admin-label">Texto</label>
                    <textarea
                      value={editForm.body}
                      onChange={(e) => setEditForm((f) => (f ? { ...f, body: e.target.value } : f))}
                      rows={3}
                      className="tv-admin-textarea"
                    />
                  </div>
                )}
                {(editForm.slideType === 'notice' || editForm.slideType === 'alert') && (
                  <TvSlideTextControls
                    textAlign={editForm.textAlign}
                    titleFontSize={editForm.titleFontSize}
                    bodyFontSize={editForm.bodyFontSize}
                    showBodySize
                    onAlignChange={(textAlign) => setEditForm((f) => (f ? { ...f, textAlign } : f))}
                    onTitleSizeChange={(titleFontSize) =>
                      setEditForm((f) => (f ? { ...f, titleFontSize } : f))
                    }
                    onBodySizeChange={(bodyFontSize) =>
                      setEditForm((f) => (f ? { ...f, bodyFontSize } : f))
                    }
                  />
                )}
                {(editForm.slideType === 'image' || editForm.slideType === 'video') && (
                  <div className="tv-admin-stack tv-admin-stack--tight">
                    {editForm.slideType === 'video' ? (
                      <TvVideoMediaBlock
                        cloudFileInputId={`tv-edit-video-cloud-${editingSlideId}`}
                        playlist={editForm.mediaPlaylist}
                        onPlaylistChange={(urls) => {
                          setEditForm((f) => (f ? { ...f, mediaPlaylist: urls } : f));
                          if (editingSlideId) void saveVideoPlaylist(editingSlideId, urls);
                        }}
                        onPickPcVideo={() => void handlePickPcVideo('edit')}
                        onCloudFileChange={(e) => void handleVideoFileChange(e, 'edit')}
                        uploading={uploading}
                        uploadFeedback={uploadFeedback}
                        videos={cloudVideos}
                        libraryLoading={mediaLibraryLoading}
                        onDeleteVideo={(item) => void handleDeleteMedia(item)}
                        deletingId={deletingMediaId}
                      />
                    ) : (
                      <>
                        <input
                          ref={editFileInputRef}
                          type="file"
                          accept="image/*,.heic,.heif"
                          className="hidden"
                          onChange={handleEditFileChange}
                        />
                        <button
                          type="button"
                          onClick={() => editFileInputRef.current?.click()}
                          disabled={uploading}
                          className="tv-admin-btn tv-admin-btn--dashed apple-press"
                        >
                          {uploading ? (
                            <DynamicPill decorative />
                          ) : (
                            <ImagePlus />
                          )}
                          {uploading ? 'Enviando…' : 'Substituir imagem'}
                        </button>
                        {editForm.mediaUrl ? (
                          <img
                            className="tv-admin-modal-thumb"
                            src={tvPreviewMediaUrl(editForm.mediaUrl) || editForm.mediaUrl}
                            alt="Miniatura da imagem"
                          />
                        ) : null}
                        <div>
                          <label className="tv-admin-label">URL</label>
                          <input
                            value={editForm.mediaUrl}
                            onChange={(e) =>
                              setEditForm((f) => (f ? { ...f, mediaUrl: e.target.value } : f))
                            }
                            className="tv-admin-input"
                            placeholder="https://..."
                          />
                        </div>
                      </>
                    )}
                    <div className="tv-admin-row">
                      <p className="tv-admin-row__label">Tela cheia</p>
                      <TvAdminSwitch
                        checked={editForm.mediaFullscreen}
                        onChange={() =>
                          setEditForm((f) => (f ? { ...f, mediaFullscreen: !f.mediaFullscreen } : f))
                        }
                        label="Mídia em tela cheia"
                      />
                    </div>
                    <div>
                      <div className="tv-admin-card__head" style={{ marginBottom: 8 }}>
                        <p className="tv-admin-label" style={{ margin: 0 }}>Encaixe</p>
                        <AnchoredHelp
                          label="Encaixe da mídia na TV"
                          text="Preencher corta as bordas. Inteira mostra tudo, com faixas se precisar. Esticar ocupa a tela e pode distorcer."
                        />
                      </div>
                      <div className="tv-admin-chips tv-admin-chips--3">
                        {MEDIA_FIT_OPTIONS.map((o) => (
                          <button
                            key={o.value}
                            type="button"
                            onClick={() =>
                              setEditForm((f) => (f ? { ...f, mediaObjectFit: o.value } : f))
                            }
                            className={`tv-admin-chip apple-press${editForm.mediaObjectFit === o.value ? ' is-on' : ''}`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                {editForm.slideType === 'goal' && (
                  <div className="tv-admin-grid-3">
                    <div>
                      <label className="tv-admin-label">Rótulo</label>
                      <input
                        value={editForm.goalLabel}
                        onChange={(e) => setEditForm((f) => (f ? { ...f, goalLabel: e.target.value } : f))}
                        className="tv-admin-input"
                      />
                    </div>
                    <div>
                      <label className="tv-admin-label">Atual</label>
                      <input
                        type="number"
                        value={editForm.goalCurrent}
                        onChange={(e) => setEditForm((f) => (f ? { ...f, goalCurrent: Number(e.target.value) } : f))}
                        className="tv-admin-input"
                      />
                    </div>
                    <div>
                      <label className="tv-admin-label">Meta</label>
                      <input
                        type="number"
                        value={editForm.goalTarget}
                        onChange={(e) => setEditForm((f) => (f ? { ...f, goalTarget: Number(e.target.value) } : f))}
                        className="tv-admin-input"
                      />
                    </div>
                  </div>
                )}
                <div className="tv-admin-row">
                  <div className="tv-admin-row__aside" style={{ marginRight: 'auto' }}>
                    <p className="tv-admin-row__label">Som ao exibir</p>
                    <AnchoredHelp
                      label="Som do slide"
                      text="A TV precisa estar com o som ligado para o bip tocar ao entrar neste slide."
                    />
                  </div>
                  <TvAdminSwitch
                    checked={editForm.playSound}
                    onChange={() =>
                      setEditForm((f) => (f ? { ...f, playSound: !f.playSound } : f))
                    }
                    label="Som ao exibir este slide"
                  />
                </div>
                {editForm.slideType === 'goal' && (
                  <div className="tv-admin-row">
                    <p className="tv-admin-row__label">Valores em R$</p>
                    <TvAdminSwitch
                      checked={editForm.goalShowValues}
                      onChange={() =>
                        setEditForm((f) => (f ? { ...f, goalShowValues: !f.goalShowValues } : f))
                      }
                      label="Mostrar valores em reais neste slide de meta"
                    />
                  </div>
                )}
                {(editForm.slideType === 'image' ||
                  editForm.slideType === 'video' ||
                  editForm.slideType === 'goal') && (
                  <div>
                    <label className="tv-admin-label">Texto complementar</label>
                    <textarea
                      value={editForm.body}
                      onChange={(e) => setEditForm((f) => (f ? { ...f, body: e.target.value } : f))}
                      rows={2}
                      className="tv-admin-textarea"
                      placeholder="Legenda ou observação"
                    />
                  </div>
                )}
                <div className="tv-admin-inline" style={{ alignItems: 'flex-end' }}>
                  <div style={{ width: 120 }}>
                    <label className="tv-admin-label">Duração (s)</label>
                    <input
                      type="number"
                      min={3}
                      max={300}
                      value={editForm.durationSeconds}
                      onChange={(e) =>
                        setEditForm((f) => (f ? { ...f, durationSeconds: Number(e.target.value) } : f))
                      }
                      className="tv-admin-input"
                    />
                  </div>
                </div>
    </div>
  ) : null;

  const chimeSettingsBody = (
    <div className="tv-admin tv-admin-stack">

                      <div className="tv-admin-grid-2">
                        <div>
                          <label className="tv-admin-label">
                            <Volume2 className="inline h-3.5 w-3.5" aria-hidden /> Volume
                          </label>
                          <input
                            type="range"
                            min={0.05}
                            max={1}
                            step={0.05}
                            value={chimeConfig.soundVolume}
                            onChange={(e) =>
                              setChimeConfig((c) => ({ ...c, soundVolume: Number(e.target.value) }))
                            }
                            className="tv-admin-range"
                          />
                          <p className="tv-admin-label" style={{ marginTop: 4 }}>
                            {Math.round(chimeConfig.soundVolume * 100)}%
                          </p>
                        </div>
                        <div>
                          <label className="tv-admin-label">Tom</label>
                          <div className="tv-admin-weekdays">
                            {(
                              [
                                { id: 'chime' as const, label: 'Sino' },
                                { id: 'bell' as const, label: 'Campainha' },
                                { id: 'digital' as const, label: 'Digital' },
                              ] as const
                            ).map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setChimeConfig((c) => ({ ...c, soundPreset: p.id }))}
                                className={`tv-admin-chip apple-press${chimeConfig.soundPreset === p.id ? ' is-on' : ''}`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label className="tv-admin-label">Duração da faixa (s)</label>
                          <input
                            type="number"
                            min={8}
                            max={120}
                            value={chimeConfig.bannerSeconds}
                            onChange={(e) =>
                              setChimeConfig((c) => ({
                                ...c,
                                bannerSeconds: Math.min(120, Math.max(8, Number(e.target.value) || 8)),
                              }))
                            }
                            className="tv-admin-input"
                          />
                        </div>
                        <div>
                          <label className="tv-admin-label">Antecedência (min)</label>
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={chimeConfig.preNotifyMinutes}
                            onChange={(e) =>
                              setChimeConfig((c) => ({
                                ...c,
                                preNotifyMinutes: Math.min(60, Math.max(0, Number(e.target.value) || 0)),
                              }))
                            }
                            className="tv-admin-input"
                          />
                        </div>
                      </div>

                      <div className="tv-admin-row">
                        <p className="tv-admin-row__label">Som no aviso antecipado</p>
                        <TvAdminSwitch
                          checked={chimeConfig.preNotifyPlaySound}
                          onChange={() =>
                            setChimeConfig((c) => ({ ...c, preNotifyPlaySound: !c.preNotifyPlaySound }))
                          }
                          label="Som no aviso antecipado"
                        />
                      </div>

                      <div className="tv-admin-row">
                        <p className="tv-admin-row__label">Silenciar fins de semana</p>
                        <TvAdminSwitch
                          checked={chimeConfig.weekendsQuiet}
                          onChange={() =>
                            setChimeConfig((c) => ({ ...c, weekendsQuiet: !c.weekendsQuiet }))
                          }
                          label="Silenciar fins de semana"
                        />
                      </div>

                      <div className="tv-admin-actions">
                        <button
                          type="button"
                          onClick={() => void playTvChimeSound(chimeConfig.soundPreset, chimeConfig.soundVolume)}
                          className="tv-admin-btn apple-press"
                        >
                          <Bell />
                          Testar som
                        </button>
                        <button
                          type="button"
                          onClick={() => setChimeConfig(defaultTvChimeSchedule())}
                          className="tv-admin-btn apple-press"
                        >
                          Restaurar modelo
                        </button>
                      </div>

                      <div className="tv-admin-stack tv-admin-stack--tight">
                        {chimeConfig.alerts.map((a, idx) => (
                          <div key={a.id} className="tv-admin-alert">
                            <div className="tv-admin-alert__top">
                              <span>Aviso {idx + 1}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setChimeConfig((c) => ({
                                    ...c,
                                    alerts: c.alerts.filter((x) => x.id !== a.id),
                                  }))
                                }
                                className="tv-admin-icon-btn tv-admin-icon-btn--danger apple-press"
                                aria-label="Remover aviso"
                              >
                                <Trash2 />
                              </button>
                            </div>
                            <div
                              className="tv-admin-alert__enable"
                              role="group"
                              aria-label={`Estado do aviso ${idx + 1}`}
                            >
                              <button
                                type="button"
                                className={`tv-admin-alert__enable-btn apple-press${a.enabled ? ' is-on' : ''}`}
                                aria-pressed={a.enabled}
                                onClick={() =>
                                  setChimeConfig((c) => ({
                                    ...c,
                                    alerts: c.alerts.map((x) =>
                                      x.id === a.id ? { ...x, enabled: true } : x
                                    ),
                                  }))
                                }
                              >
                                Ativado
                              </button>
                              <button
                                type="button"
                                className={`tv-admin-alert__enable-btn apple-press${!a.enabled ? ' is-off' : ''}`}
                                aria-pressed={!a.enabled}
                                onClick={() =>
                                  setChimeConfig((c) => ({
                                    ...c,
                                    alerts: c.alerts.map((x) =>
                                      x.id === a.id ? { ...x, enabled: false } : x
                                    ),
                                  }))
                                }
                              >
                                Desativado
                              </button>
                            </div>
                            <div className="tv-admin-grid-2">
                              <div>
                                <label className="tv-admin-label">Nome</label>
                                <input
                                  value={a.label}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setChimeConfig((c) => ({
                                      ...c,
                                      alerts: c.alerts.map((x) => (x.id === a.id ? { ...x, label: v } : x)),
                                    }));
                                  }}
                                  className="tv-admin-input"
                                  placeholder="Almoço"
                                />
                              </div>
                              <div>
                                <label className="tv-admin-label">Horário</label>
                                <input
                                  type="time"
                                  lang="pt-BR"
                                  value={a.time}
                                  onChange={(e) => {
                                    const v = normalizeTimeHHmm(e.target.value);
                                    setChimeConfig((c) => ({
                                      ...c,
                                      alerts: c.alerts.map((x) => (x.id === a.id ? { ...x, time: v } : x)),
                                    }));
                                  }}
                                  className="tv-admin-input"
                                />
                              </div>
                              <div className="sm:col-span-2" style={{ gridColumn: '1 / -1' }}>
                                <label className="tv-admin-label">Mensagem</label>
                                <textarea
                                  value={a.message}
                                  onChange={(e) => {
                                    const v = e.target.value.slice(0, 280);
                                    setChimeConfig((c) => ({
                                      ...c,
                                      alerts: c.alerts.map((x) => (x.id === a.id ? { ...x, message: v } : x)),
                                    }));
                                  }}
                                  rows={2}
                                  className="tv-admin-textarea"
                                />
                              </div>
                            </div>
                            <div className="tv-admin-row">
                              <p className="tv-admin-row__label">Som no horário</p>
                              <TvAdminSwitch
                                checked={a.playSound}
                                onChange={() =>
                                  setChimeConfig((c) => ({
                                    ...c,
                                    alerts: c.alerts.map((x) =>
                                      x.id === a.id ? { ...x, playSound: !x.playSound } : x
                                    ),
                                  }))
                                }
                                label={`Som do aviso ${idx + 1}`}
                              />
                            </div>
                            <div>
                              <p className="tv-admin-label">Dias</p>
                              <div className="tv-admin-weekdays">
                                {CHIME_WEEKDAY_OPTS.map((d) => {
                                  const allDays = a.weekdays.length === 0;
                                  const active = allDays || a.weekdays.includes(d.v);
                                  return (
                                    <button
                                      key={d.v}
                                      type="button"
                                      onClick={() =>
                                        setChimeConfig((c) => ({
                                          ...c,
                                          alerts: c.alerts.map((x) => {
                                            if (x.id !== a.id) return x;
                                            let next = [...x.weekdays];
                                            if (next.length === 0) next = [0, 1, 2, 3, 4, 5, 6];
                                            if (next.includes(d.v)) next = next.filter((n) => n !== d.v);
                                            else next = [...next, d.v].sort((p, q) => p - q);
                                            return { ...x, weekdays: next };
                                          }),
                                        }))
                                      }
                                      className={`tv-admin-weekday apple-press${active ? ' is-on' : ''}`}
                                    >
                                      {d.short}
                                    </button>
                                  );
                                })}
                              </div>
                              <button
                                type="button"
                                className="tv-admin-linkish apple-press"
                                onClick={() =>
                                  setChimeConfig((c) => ({
                                    ...c,
                                    alerts: c.alerts.map((x) =>
                                      x.id === a.id ? { ...x, weekdays: [1, 2, 3, 4, 5] } : x
                                    ),
                                  }))
                                }
                              >
                                Seg–sex
                              </button>
                              <button
                                type="button"
                                className="tv-admin-linkish apple-press"
                                onClick={() =>
                                  setChimeConfig((c) => ({
                                    ...c,
                                    alerts: c.alerts.map((x) =>
                                      x.id === a.id ? { ...x, weekdays: [] } : x
                                    ),
                                  }))
                                }
                              >
                                Todos os dias
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setChimeConfig((c) => ({
                            ...c,
                            alerts: [
                              ...c.alerts,
                              {
                                id: newTvChimeAlertId(),
                                label: 'Novo aviso',
                                time: '09:00',
                                enabled: true,
                                playSound: true,
                                weekdays: [1, 2, 3, 4, 5],
                                kind: 'custom',
                                message: 'Mensagem para a equipe.',
                              } satisfies TvChimeAlert,
                            ],
                          }))
                        }
                        className="tv-admin-btn tv-admin-btn--dashed apple-press"
                      >
                        <Plus />
                        Adicionar horário
                      </button>
    </div>
  );

  const composingSlide = slideTypePickerOpen || slideEditorOpen || Boolean(editingSlideId && editForm);

  const pinnedPreview = useMemo<TvPreviewDraft | null>(() => {
    const pinned = slides.find((slide) => slide.pinImmediate === true);
    if (!pinned) return null;
    return {
      id: pinned.id,
      slideType: pinned.slideType,
      title: pinned.title,
      body: pinned.body,
      mediaUrl: tvPreviewMediaUrl(pinned.mediaUrl),
      mediaPlaylist: tvPreviewMediaPlaylist(pinned.mediaPlaylist),
      durationSeconds: pinned.durationSeconds,
      goalCurrent: pinned.goalCurrent,
      goalTarget: pinned.goalTarget,
      goalLabel: pinned.goalLabel,
      playSound: pinned.playSound,
      goalShowValues: pinned.goalShowValues,
      mediaFullscreen: pinned.mediaFullscreen,
      mediaObjectFit: pinned.mediaObjectFit,
      textAlign: normalizeTvTextAlign(pinned.textAlign),
      titleFontSize: normalizeTvTitleFontSize(pinned.titleFontSize),
      bodyFontSize: normalizeTvBodyFontSize(pinned.bodyFontSize),
    };
  }, [slides]);

  const previewDraft = useMemo<TvPreviewDraft | null>(() => {
    if (slideEditorOpen) {
      const videoMedia = newType === 'video' ? mediaPlaylistForSave(newMediaPlaylist) : null;
      return {
        id: TV_PREVIEW_DRAFT_NEW_ID,
        slideType: newType,
        title: newTitle,
        body: newBody,
        mediaUrl:
          newType === 'video'
            ? tvPreviewMediaUrl(videoMedia?.mediaUrl ?? null)
            : newMediaUrl.trim()
              ? tvPreviewMediaUrl(newMediaUrl.trim())
              : null,
        mediaPlaylist: newType === 'video' ? tvPreviewMediaPlaylist(newMediaPlaylist) : [],
        durationSeconds: newDuration,
        goalCurrent: newType === 'goal' ? newGoalCurrent : null,
        goalTarget: newType === 'goal' ? newGoalTarget : null,
        goalLabel: newType === 'goal' ? newGoalLabel : null,
        playSound: newPlaySound,
        goalShowValues: newType === 'goal' ? newGoalShowValues : false,
        mediaFullscreen: newType === 'image' || newType === 'video' ? newMediaFullscreen : false,
        mediaObjectFit: newType === 'image' || newType === 'video' ? newMediaObjectFit : undefined,
        textAlign: newTextAlign,
        titleFontSize: newTitleFontSize,
        bodyFontSize: newBodyFontSize,
      };
    }
    if (editingSlideId && editForm) {
      const videoMedia = editForm.slideType === 'video' ? mediaPlaylistForSave(editForm.mediaPlaylist) : null;
      return {
        id: editingSlideId,
        slideType: editForm.slideType,
        title: editForm.title,
        body: editForm.body,
        mediaUrl:
          editForm.slideType === 'video'
            ? tvPreviewMediaUrl(videoMedia?.mediaUrl ?? null)
            : editForm.mediaUrl.trim()
              ? tvPreviewMediaUrl(editForm.mediaUrl.trim())
              : null,
        mediaPlaylist: editForm.slideType === 'video' ? tvPreviewMediaPlaylist(editForm.mediaPlaylist) : [],
        durationSeconds: editForm.durationSeconds,
        goalCurrent: editForm.slideType === 'goal' ? editForm.goalCurrent : null,
        goalTarget: editForm.slideType === 'goal' ? editForm.goalTarget : null,
        goalLabel: editForm.slideType === 'goal' ? editForm.goalLabel : null,
        playSound: editForm.playSound,
        goalShowValues: editForm.slideType === 'goal' ? editForm.goalShowValues : false,
        mediaFullscreen:
          editForm.slideType === 'image' || editForm.slideType === 'video' ? editForm.mediaFullscreen : false,
        mediaObjectFit:
          editForm.slideType === 'image' || editForm.slideType === 'video' ? editForm.mediaObjectFit : undefined,
        textAlign: editForm.textAlign,
        titleFontSize: editForm.titleFontSize,
        bodyFontSize: editForm.bodyFontSize,
      };
    }
    return null;
  }, [
    slideEditorOpen,
    editingSlideId,
    editForm,
    newType,
    newTitle,
    newBody,
    newMediaUrl,
    newMediaPlaylist,
    newDuration,
    newGoalCurrent,
    newGoalTarget,
    newGoalLabel,
    newPlaySound,
    newGoalShowValues,
    newMediaFullscreen,
    newMediaObjectFit,
    newTextAlign,
    newTitleFontSize,
    newBodyFontSize,
  ]);

  useEffect(() => {
    if (!composingSlide) {
      document.documentElement.style.removeProperty('--tv-compose-preview-reserve');
      document.documentElement.style.removeProperty('--tv-compose-left');
      document.documentElement.style.removeProperty('--tv-compose-sheet-top');
      return;
    }
    const update = () => {
      if (isDesktopShell) {
        const preview = document.querySelector('.tv-admin-live-col');
        const moduleRoot = document.querySelector('.tv-admin');
        if (!preview) return;
        const rect = preview.getBoundingClientRect();
        const left = Math.max(0, Math.round(moduleRoot?.getBoundingClientRect().left ?? 0));
        const reserve = Math.max(280, Math.round(window.innerWidth - rect.left + 16));
        document.documentElement.style.setProperty('--tv-compose-preview-reserve', `${reserve}px`);
        document.documentElement.style.setProperty('--tv-compose-left', `${left}px`);
        return;
      }
      const live = document.querySelector('.tv-admin-live');
      if (!live) return;
      const bottom = Math.round(live.getBoundingClientRect().bottom);
      document.documentElement.style.setProperty('--tv-compose-sheet-top', `${bottom}px`);
    };
    update();
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);
    return () => {
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
      document.documentElement.style.removeProperty('--tv-compose-preview-reserve');
      document.documentElement.style.removeProperty('--tv-compose-left');
      document.documentElement.style.removeProperty('--tv-compose-sheet-top');
    };
  }, [composingSlide, isDesktopShell, tvScope]);

  return (
    <ModalPortal manageBackLayer onRequestClose={onClose}>
      <div
        className={`${
          isDesktopShell
            ? desktopShellViewportOverlayClass(true, SHELL_MODULE_OVERLAY_Z)
            : touchModuleOverlayBelowTopbarClass(SHELL_MODULE_OVERLAY_Z)
        } flex min-h-0 w-full min-w-0 flex-1 flex-col items-stretch justify-stretch overflow-hidden bg-black/45 backdrop-blur-[20px]`}
      >
      {chimeBanner && (
        <div
          className={`pointer-events-none z-[125] flex items-center justify-center bg-black/55 p-3 sm:p-6 ${
            isDesktopShell ? 'absolute inset-0' : 'fixed inset-0'
          }`}
        >
          <TvChimeBannerCard
            variant="display"
            phase={chimeBanner.phase}
            kind={chimeBanner.kind}
            title={chimeBanner.title}
            message={chimeBanner.message}
            className="pointer-events-auto w-full"
            onDismiss={() => {
              setChimeBanner(null);
              if (chimeBannerTimerRef.current) {
                window.clearTimeout(chimeBannerTimerRef.current);
                chimeBannerTimerRef.current = null;
              }
            }}
          />
        </div>
      )}
      <div
        className={`${isDesktopShell ? 'rda-native-tv-admin ' : ''}tv-admin tv-hub-shell-in relative flex min-h-0 flex-1 flex-col overflow-hidden max-lg:portrait:overflow-y-auto max-lg:portrait:overflow-x-hidden max-lg:landscape:flex-col lg:grid lg:min-h-0 h-full w-full max-w-none ${
          isDesktopShell
            ? 'lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,40%)]'
            : 'lg:grid-cols-[minmax(0,1fr)_min(420px,100%)]'
        } lg:grid-rows-[auto_minmax(0,1fr)]${composingSlide ? ' tv-admin--compose' : ''}`}
      >
        <header className="tv-admin-header shrink-0 px-4 py-3 max-lg:landscape:order-2 lg:col-start-1 lg:row-start-1 sm:px-5">
          <div className="tv-admin-segment" role="group" aria-label="Escopo da TV">
            <button
              type="button"
              onClick={() => setScope('patio')}
              className="tv-admin-segment__btn apple-press"
              aria-pressed={tvScope === 'patio'}
            >
              Pátio
            </button>
            <button
              type="button"
              onClick={() => setScope('laboratorio')}
              className="tv-admin-segment__btn tv-admin-segment__btn--lab apple-press"
              aria-pressed={tvScope === 'laboratorio'}
            >
              Laboratório
            </button>
          </div>
        </header>

        <div
          className={`tv-admin-live-col flex max-lg:landscape:order-3 max-lg:portrait:order-3 shrink-0 flex-col border-t border-[var(--rda-separator)] bg-transparent lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-t-0 lg:border-l ${
            isDesktopShell ? 'px-4 py-4' : 'px-4 py-5'
          }`}
        >
          <TvLivePreview
            scope="patio"
            active={isOpen}
            visible={tvScope === 'patio'}
            draft={tvScope === 'patio' ? previewDraft : null}
            pinnedSlide={tvScope === 'patio' ? pinnedPreview : null}
          />
          <TvLivePreview
            scope="laboratorio"
            active={isOpen}
            visible={tvScope === 'laboratorio'}
            draft={tvScope === 'laboratorio' ? previewDraft : null}
            pinnedSlide={tvScope === 'laboratorio' ? pinnedPreview : null}
          />
        </div>

        <div
          className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain max-lg:portrait:flex-none max-lg:portrait:overflow-visible max-lg:landscape:order-2 max-lg:portrait:order-2 lg:col-start-1 lg:row-start-2 ${
            isDesktopShell ? 'px-4 pb-4 pt-5 lg:pr-5' : 'px-4 pb-8 pt-5 sm:px-5'
          }`}
        >
          <div className="tv-admin-stack tv-hub-panel-in">
            {!dataReady &&
              (error ? (
                <div className="tv-admin-card tv-admin-card--status">
                  <p className="tv-admin-error">{error}</p>
                  <button type="button" onClick={() => void load()} className="tv-admin-btn tv-admin-btn--primary apple-press">
                    Tentar novamente
                  </button>
                </div>
              ) : (
                <TvPanelsSkeleton />
              ))}
            {dataReady && (
              <>
                <section className="tv-admin-card">
                  <div className="tv-admin-card__head">
                    <h2 className="tv-admin-card__title">Slides</h2>
                    <span className="tv-admin-card__count" aria-label={`${slides.length} ${slides.length === 1 ? 'slide' : 'slides'}`}>
                      {slides.length}
                    </span>
                    <AnchoredHelp
                      label="Slides da TV"
                      text="Fixar deixa a TV só neste slide até desligar. Pausar tira o slide da rotação. As setas mudam a ordem."
                    />
                    <button
                      type="button"
                      className="tv-admin-btn tv-admin-btn--primary apple-press"
                      onClick={() => setSlideTypePickerOpen(true)}
                    >
                      Novo slide
                    </button>
                  </div>
                  <ul className="tv-admin-list">
                    {slides.map((s, idx) => (
                      <li key={s.id} className="tv-admin-stack tv-admin-stack--tight">
                        <div
                          className={`tv-admin-slide${
                            s.pinImmediate
                              ? ' is-pinned'
                              : editingSlideId === s.id
                                ? ' is-selected'
                                : ''
                          }`}
                        >
                          <TvSlideThumb slide={s} />
                          <button
                            type="button"
                            onClick={() => startEdit(s)}
                            className="tv-admin-slide__main"
                          >
                            <span className="tv-admin-slide__type">{SLIDE_TYPE_LABEL[s.slideType]}</span>
                            <p className="tv-admin-slide__title">{s.title || 'Sem título'}</p>
                            <p className="tv-admin-slide__meta">
                              {s.durationSeconds}s · {s.isActive === false ? 'pausado' : 'ativo'}
                              {s.slideType === 'video' && normalizeMediaPlaylist(s).length > 1
                                ? ` · ${normalizeMediaPlaylist(s).length} vídeos`
                                : ''}
                            </p>
                          </button>
                          <div className="tv-admin-slide__actions">
                            <button
                              type="button"
                              title="Subir"
                              aria-label="Subir slide"
                              disabled={idx === 0 || loading}
                              onClick={() => void moveSlide(idx, -1)}
                              className="tv-admin-icon-btn apple-press"
                            >
                              <ChevronUp />
                            </button>
                            <button
                              type="button"
                              title="Descer"
                              aria-label="Descer slide"
                              disabled={idx >= slides.length - 1 || loading}
                              onClick={() => void moveSlide(idx, 1)}
                              className="tv-admin-icon-btn apple-press"
                            >
                              <ChevronDown />
                            </button>
                            <button
                              type="button"
                              disabled={loading}
                              aria-pressed={s.pinImmediate === true}
                              aria-label={s.pinImmediate ? 'Desafixar este slide' : 'Fixar este slide na TV'}
                              title={s.pinImmediate ? 'Desafixar' : 'Fixar'}
                              onClick={() => togglePinImmediate(s)}
                              className={`tv-admin-btn tv-admin-btn--pin tv-admin-slide__icon-btn apple-press${s.pinImmediate ? ' is-on' : ''}`}
                            >
                              <Pin className="h-3.5 w-3.5" strokeWidth={2.2} />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(s)}
                              className={`tv-admin-btn tv-admin-slide__text-btn apple-press${editingSlideId === s.id ? ' tv-admin-btn--primary' : ''}`}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleActive(s)}
                              className="tv-admin-btn tv-admin-slide__text-btn apple-press"
                            >
                              {s.isActive === false ? 'Ativar' : 'Pausar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => requestRemoveSlide(s.id)}
                              className="tv-admin-btn tv-admin-btn--danger tv-admin-slide__icon-btn apple-press"
                              aria-label="Excluir slide"
                              title="Excluir"
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </div>

                      </li>
                    ))}
                  </ul>
                  {slides.length === 0 && (
                    <p className="tv-admin-empty">Nenhum slide</p>
                  )}
                </section>

                <section className="tv-admin-card">
                  <div className="tv-admin-card__head">
                    <h2 className="tv-admin-card__title">Meta</h2>
                  </div>
                  {weeklyGoalSaved ? (
                    <div className="tv-admin-goal-summary">
                      <div>
                        <p className="tv-admin-goal-summary__label">{weeklyLabel || 'Meta'}</p>
                        <p className="tv-admin-goal-summary__values">
                          {formatGoalMoney(weeklyCurrentNum)}
                          <span> de {formatGoalMoney(weeklyTargetNum)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        className="tv-admin-btn tv-admin-btn--primary apple-press"
                        onClick={openGoalValues}
                      >
                        Atualizar valores
                      </button>
                    </div>
                  ) : (
                    <>
                      {goalValuesFields}
                      <div className="tv-admin-actions" style={{ marginTop: 12 }}>
                        <button
                          type="button"
                          onClick={() => void saveWeekly()}
                          disabled={loading}
                          className="tv-admin-btn tv-admin-btn--primary apple-press"
                        >
                          Salvar meta
                        </button>
                      </div>
                    </>
                  )}
                  {weeklyGoalSaved && (
                    <div className="tv-admin-row" style={{ marginTop: 12 }}>
                      <p className="tv-admin-row__label">Barra na TV</p>
                      <TvAdminSwitch
                        checked={showWeeklyBar}
                        onChange={() => void toggleWeeklyBar()}
                        label="Exibir barra de meta na TV"
                      />
                    </div>
                  )}
                </section>

                <section className="tv-admin-card">
                  <div className="tv-admin-row" style={{ background: 'transparent', padding: 0 }}>
                    <button
                      type="button"
                      onClick={() => setChimeModalOpen(true)}
                      className="tv-admin-collapse apple-press"
                      aria-haspopup="dialog"
                      id="tv-chime-settings-summary"
                    >
                      <div className="tv-admin-collapse__text">
                        <h2>Avisos programados</h2>
                        <p>
                          {enabledChimeAlerts.length} ativo{enabledChimeAlerts.length === 1 ? '' : 's'} · rotina{' '}
                          {chimeConfig.masterEnabled ? 'ligada' : 'desligada'}
                        </p>
                      </div>
                      <ChevronRight aria-hidden />
                    </button>
                    <div className="tv-admin-row__aside">
                      <AnchoredHelp
                        label="Como funcionam os avisos"
                        text="No horário, a TV mostra uma faixa e pode tocar um som. Os horários seguem o relógio do aparelho da TV. O aviso antecipado sai alguns minutos antes."
                      />
                      <TvAdminSwitch
                        checked={chimeConfig.masterEnabled}
                        disabled={chimeSaving}
                        onChange={() => void toggleChimeMasterEnabled()}
                        label="Ativar rotina de avisos"
                      />
                    </div>
                  </div>

                </section>

                <section className="tv-admin-card">
                  <div className="tv-admin-card__head">
                    <h2 className="tv-admin-card__title">Vídeos</h2>
                    <AnchoredHelp
                      label="Modo de vídeos na TV"
                      text="Um slide: a TV reserva uma página de vídeo e os arquivos alternam a cada volta. Vários slides: cada vídeo vira uma página da rotação."
                    />
                  </div>
                  <div className="tv-admin-grid-2">
                    <button
                      type="button"
                      disabled={videoSettingsSaving || loading}
                      onClick={() => void applyVideoLayoutMode('single_rotate')}
                      className={`tv-admin-mode apple-press${isSingleVideoMode ? ' is-on' : ''}`}
                    >
                      <span className="tv-admin-mode__name">Um slide</span>
                    </button>
                    <button
                      type="button"
                      disabled={videoSettingsSaving || loading}
                      onClick={() => void applyVideoLayoutMode('multiple_slides')}
                      className={`tv-admin-mode apple-press${!isSingleVideoMode ? ' is-on' : ''}`}
                    >
                      <span className="tv-admin-mode__name">Vários slides</span>
                    </button>
                  </div>
                  {isSingleVideoMode && primaryVideoSlide && (
                    <div className="tv-admin-status">
                      <p>{normalizeMediaPlaylist(primaryVideoSlide).length} vídeo{normalizeMediaPlaylist(primaryVideoSlide).length === 1 ? '' : 's'}</p>
                      <button
                        type="button"
                        onClick={openPrimaryVideoSlide}
                        className="tv-admin-btn tv-admin-btn--primary apple-press"
                      >
                        Gerenciar vídeos
                      </button>
                    </div>
                  )}
                  {isSingleVideoMode && !primaryVideoSlide && (
                    <p className="tv-admin-empty">Nenhum slide de vídeo</p>
                  )}
                  {!isSingleVideoMode && videoSlides.length > 0 && (
                    <p className="tv-admin-card__meta" style={{ margin: '12px 0 0' }}>
                      {videoSlides.length} slide{videoSlides.length === 1 ? '' : 's'} de vídeo na fila
                    </p>
                  )}
                </section>

                {error && <p className="tv-admin-error">{error}</p>}
              </>
            )}
          </div>
        </div>
      </div>
      </div>

      {slideTypePickerOpen && isDesktopShell && (
        <RdaNativeModal
          open
          onClose={() => setSlideTypePickerOpen(false)}
          title="Novo slide"
          width={360}
          className="rda-native-overlay--tv-compose rda-native-overlay--tv-slide-modal"
        >
          <RdaNativeModalBody>
            <div className="tv-admin tv-admin-picker__grid">
              {SLIDE_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className="tv-admin-picker__opt apple-press"
                  onClick={() => openNewSlideEditor(t.value)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </RdaNativeModalBody>
        </RdaNativeModal>
      )}

      {slideTypePickerOpen && !isDesktopShell && (
        <ModalPortal>
          <div
            className="tv-admin-picker-overlay"
            role="presentation"
            onClick={() => setSlideTypePickerOpen(false)}
          >
            <div
              className="tv-admin tv-admin-picker"
              role="dialog"
              aria-modal="true"
              aria-labelledby="tv-slide-type-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="tv-admin-picker__head">
                <h2 id="tv-slide-type-title">Novo slide</h2>
                <button
                  type="button"
                  className="tv-admin-icon-btn apple-press"
                  aria-label="Fechar"
                  onClick={() => setSlideTypePickerOpen(false)}
                >
                  ×
                </button>
              </div>
              <div className="tv-admin-picker__grid">
                {SLIDE_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className="tv-admin-picker__opt apple-press"
                    onClick={() => openNewSlideEditor(t.value)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {slideEditorOpen && isDesktopShell && (
        <RdaNativeModal
          open
          onClose={() => setSlideEditorOpen(false)}
          title={`Novo slide · ${SLIDE_TYPE_LABEL[newType]}`}
          width={520}
          className="rda-native-overlay--tv-compose rda-native-overlay--tv-slide-modal"
          closeOnBackdrop={false}
          footer={
            <RdaNativeFormActions
              onCancel={() => setSlideEditorOpen(false)}
              onSave={() => void addSlide()}
              saveLabel="Adicionar"
              saving={loading}
              saveDisabled={uploading}
            />
          }
        >
          <RdaNativeModalBody>
            <div className="tv-admin tv-admin--embedded tv-admin-stack">
              <div>
                <label className="tv-admin-label">Título</label>
                <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className="tv-admin-input" placeholder="Promoção do mês" />
              </div>
              {(newType === 'notice' || newType === 'alert') && (
                <div>
                  <label className="tv-admin-label">Texto</label>
                  <textarea
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    rows={3}
                    className="tv-admin-textarea"
                    placeholder="Mensagem na TV"
                  />
                </div>
              )}
              {(newType === 'notice' || newType === 'alert') && (
                <TvSlideTextControls
                  textAlign={newTextAlign}
                  titleFontSize={newTitleFontSize}
                  bodyFontSize={newBodyFontSize}
                  showBodySize
                  onAlignChange={setNewTextAlign}
                  onTitleSizeChange={setNewTitleFontSize}
                  onBodySizeChange={setNewBodyFontSize}
                />
              )}
              {(newType === 'image' || newType === 'video') && (
                <div className="tv-admin-stack tv-admin-stack--tight">
                  {newType === 'video' ? (
                    <TvVideoMediaBlock
                      cloudFileInputId="tv-new-video-cloud"
                      playlist={newMediaPlaylist}
                      onPlaylistChange={setNewMediaPlaylist}
                      onPickPcVideo={() => void handlePickPcVideo('new')}
                      onCloudFileChange={(e) => void handleVideoFileChange(e, 'new')}
                      uploading={uploading}
                      uploadFeedback={uploadFeedback}
                      videos={cloudVideos}
                      libraryLoading={mediaLibraryLoading}
                      onDeleteVideo={(item) => void handleDeleteMedia(item)}
                      deletingId={deletingMediaId}
                    />
                  ) : (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,.heic,.heif"
                        className="hidden"
                        onChange={handleFileChange}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="tv-admin-btn tv-admin-btn--dashed apple-press"
                      >
                        {uploading ? <DynamicPill decorative /> : <ImagePlus />}
                        {uploading ? 'Enviando…' : 'Escolher imagem'}
                      </button>
                      {newMediaUrl ? (
                        <img
                          className="tv-admin-modal-thumb"
                          src={tvPreviewMediaUrl(newMediaUrl) || newMediaUrl}
                          alt="Miniatura da imagem"
                        />
                      ) : null}
                      <div>
                        <label className="tv-admin-label">URL</label>
                        <input
                          value={newMediaUrl}
                          onChange={(e) => setNewMediaUrl(e.target.value)}
                          className="tv-admin-input"
                          placeholder="https://..."
                        />
                      </div>
                    </>
                  )}
                  <div className="tv-admin-row">
                    <p className="tv-admin-row__label">Tela cheia</p>
                    <TvAdminSwitch
                      checked={newMediaFullscreen}
                      onChange={() => setNewMediaFullscreen((v) => !v)}
                      label="Mídia em tela cheia"
                    />
                  </div>
                  <div>
                    <p className="tv-admin-label">Encaixe</p>
                    <div className="tv-admin-chips tv-admin-chips--3">
                      {MEDIA_FIT_OPTIONS.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          onClick={() => setNewMediaObjectFit(o.value)}
                          className={`tv-admin-chip apple-press${newMediaObjectFit === o.value ? ' is-on' : ''}`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {newType === 'goal' && (
                <div className="tv-admin-grid-3">
                  <div>
                    <label className="tv-admin-label">Rótulo</label>
                    <input value={newGoalLabel} onChange={(e) => setNewGoalLabel(e.target.value)} className="tv-admin-input" />
                  </div>
                  <div>
                    <label className="tv-admin-label">Atual</label>
                    <input type="number" value={newGoalCurrent} onChange={(e) => setNewGoalCurrent(Number(e.target.value))} className="tv-admin-input" />
                  </div>
                  <div>
                    <label className="tv-admin-label">Meta</label>
                    <input type="number" value={newGoalTarget} onChange={(e) => setNewGoalTarget(Number(e.target.value))} className="tv-admin-input" />
                  </div>
                </div>
              )}
              <div className="tv-admin-row">
                <p className="tv-admin-row__label">Som ao exibir</p>
                <TvAdminSwitch
                  checked={newPlaySound}
                  onChange={() => setNewPlaySound((v) => !v)}
                  label="Som ao exibir este slide"
                />
              </div>
              {newType === 'goal' && (
                <div className="tv-admin-row">
                  <p className="tv-admin-row__label">Valores em R$</p>
                  <TvAdminSwitch
                    checked={newGoalShowValues}
                    onChange={() => setNewGoalShowValues((v) => !v)}
                    label="Mostrar valores em reais neste slide de meta"
                  />
                </div>
              )}
              <div style={{ width: 120 }}>
                <label className="tv-admin-label">Duração (s)</label>
                <input
                  type="number"
                  min={3}
                  max={300}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="tv-admin-input"
                />
              </div>
            </div>
          </RdaNativeModalBody>
        </RdaNativeModal>
      )}

      {slideEditorOpen && !isDesktopShell && (
        <ModalPortal>
          <div className="tv-admin-sheet-overlay tv-admin-sheet-overlay--compose" role="presentation" onClick={() => setSlideEditorOpen(false)}>
            <div
              className="tv-admin tv-admin-sheet tv-admin-sheet--wide tv-admin-sheet--scroll"
              role="dialog"
              aria-modal="true"
              aria-label={`Novo slide ${SLIDE_TYPE_LABEL[newType]}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="tv-admin-picker__head">
                <h2>Novo slide · {SLIDE_TYPE_LABEL[newType]}</h2>
                <button
                  type="button"
                  className="tv-admin-icon-btn apple-press"
                  aria-label="Fechar"
                  onClick={() => setSlideEditorOpen(false)}
                >
                  ×
                </button>
              </div>
              <div className="tv-admin-sheet__body">
              <div className="tv-admin-stack">
                <div>
                  <label className="tv-admin-label">Título</label>
                  <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className="tv-admin-input" />
                </div>
                {(newType === 'notice' || newType === 'alert') && (
                  <div>
                    <label className="tv-admin-label">Texto</label>
                    <textarea value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={3} className="tv-admin-textarea" />
                  </div>
                )}
                {(newType === 'notice' || newType === 'alert') && (
                  <TvSlideTextControls
                    textAlign={newTextAlign}
                    titleFontSize={newTitleFontSize}
                    bodyFontSize={newBodyFontSize}
                    showBodySize
                    onAlignChange={setNewTextAlign}
                    onTitleSizeChange={setNewTitleFontSize}
                    onBodySizeChange={setNewBodyFontSize}
                  />
                )}
                {(newType === 'image' || newType === 'video') && (
                  <div className="tv-admin-stack tv-admin-stack--tight">
                    {newType === 'video' ? (
                      <TvVideoMediaBlock
                        cloudFileInputId="tv-new-video-cloud-touch"
                        playlist={newMediaPlaylist}
                        onPlaylistChange={setNewMediaPlaylist}
                        onPickPcVideo={() => void handlePickPcVideo('new')}
                        onCloudFileChange={(e) => void handleVideoFileChange(e, 'new')}
                        uploading={uploading}
                        uploadFeedback={uploadFeedback}
                        videos={cloudVideos}
                        libraryLoading={mediaLibraryLoading}
                        onDeleteVideo={(item) => void handleDeleteMedia(item)}
                        deletingId={deletingMediaId}
                      />
                    ) : (
                      <>
                        <input ref={fileInputRef} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={handleFileChange} />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading}
                          className="tv-admin-btn tv-admin-btn--dashed apple-press"
                        >
                          {uploading ? 'Enviando…' : 'Escolher imagem'}
                        </button>
                        {newMediaUrl ? (
                          <img
                            className="tv-admin-modal-thumb"
                            src={tvPreviewMediaUrl(newMediaUrl) || newMediaUrl}
                            alt="Miniatura da imagem"
                          />
                        ) : null}
                        <input
                          value={newMediaUrl}
                          onChange={(e) => setNewMediaUrl(e.target.value)}
                          className="tv-admin-input"
                          placeholder="URL da imagem"
                        />
                      </>
                    )}
                  </div>
                )}
                {newType === 'goal' && (
                  <div className="tv-admin-grid-3">
                    <input value={newGoalLabel} onChange={(e) => setNewGoalLabel(e.target.value)} className="tv-admin-input" aria-label="Rótulo" />
                    <input type="number" value={newGoalCurrent} onChange={(e) => setNewGoalCurrent(Number(e.target.value))} className="tv-admin-input" aria-label="Atual" />
                    <input type="number" value={newGoalTarget} onChange={(e) => setNewGoalTarget(Number(e.target.value))} className="tv-admin-input" aria-label="Meta" />
                  </div>
                )}
                {(newType === 'image' || newType === 'video') && (
                  <>
                    <div className="tv-admin-row">
                      <p className="tv-admin-row__label">Tela cheia</p>
                      <TvAdminSwitch
                        checked={newMediaFullscreen}
                        onChange={() => setNewMediaFullscreen((v) => !v)}
                        label="Mídia em tela cheia"
                      />
                    </div>
                    <div>
                      <p className="tv-admin-label">Encaixe</p>
                      <div className="tv-admin-chips tv-admin-chips--3">
                        {MEDIA_FIT_OPTIONS.map((o) => (
                          <button
                            key={o.value}
                            type="button"
                            onClick={() => setNewMediaObjectFit(o.value)}
                            className={`tv-admin-chip apple-press${newMediaObjectFit === o.value ? ' is-on' : ''}`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
                <div className="tv-admin-row">
                  <p className="tv-admin-row__label">Som ao exibir</p>
                  <TvAdminSwitch
                    checked={newPlaySound}
                    onChange={() => setNewPlaySound((v) => !v)}
                    label="Som ao exibir este slide"
                  />
                </div>
                {newType === 'goal' && (
                  <div className="tv-admin-row">
                    <p className="tv-admin-row__label">Valores em R$</p>
                    <TvAdminSwitch
                      checked={newGoalShowValues}
                      onChange={() => setNewGoalShowValues((v) => !v)}
                      label="Mostrar valores em reais neste slide de meta"
                    />
                  </div>
                )}
                <div style={{ width: 120 }}>
                  <label className="tv-admin-label">Duração (s)</label>
                  <input
                    type="number"
                    min={3}
                    max={300}
                    value={newDuration}
                    onChange={(e) => setNewDuration(Number(e.target.value))}
                    className="tv-admin-input"
                  />
                </div>
              </div>
              </div>
              <div className="tv-admin-actions tv-admin-sheet__footer">
                <button
                  type="button"
                  className="tv-admin-btn apple-press"
                  onClick={() => setSlideEditorOpen(false)}
                  disabled={loading}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void addSlide()}
                  disabled={loading || uploading}
                  className="tv-admin-btn tv-admin-btn--primary apple-press"
                >
                  Adicionar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {goalValuesOpen && isDesktopShell && (
        <RdaNativeModal
          open
          onClose={cancelGoalValues}
          title="Atualizar valores"
          width={420}
          footer={
            <RdaNativeFormActions
              onCancel={cancelGoalValues}
              onSave={() => void saveWeekly()}
              saveLabel="Salvar"
              saving={loading}
            />
          }
        >
          <RdaNativeModalBody>{goalValuesFields}</RdaNativeModalBody>
        </RdaNativeModal>
      )}

      {goalValuesOpen && !isDesktopShell && (
        <ModalPortal>
          <div className="tv-admin-sheet-overlay" role="presentation" onClick={cancelGoalValues}>
            <div
              className="tv-admin tv-admin-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Atualizar valores"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="tv-admin-picker__head">
                <h2>Atualizar valores</h2>
                <button type="button" className="tv-admin-icon-btn apple-press" aria-label="Fechar" onClick={cancelGoalValues}>
                  ×
                </button>
              </div>
              {goalValuesFields}
              <div className="tv-admin-actions" style={{ marginTop: 16 }}>
                <button type="button" className="tv-admin-btn apple-press" onClick={cancelGoalValues} disabled={loading}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="tv-admin-btn tv-admin-btn--primary apple-press"
                  onClick={() => void saveWeekly()}
                  disabled={loading}
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {chimeModalOpen && isDesktopShell && (
        <RdaNativeModal
          open
          onClose={() => setChimeModalOpen(false)}
          title="Avisos programados"
          width={560}
          footer={
            <RdaNativeFormActions
              onCancel={() => setChimeModalOpen(false)}
              onSave={() => void saveChime()}
              saveLabel="Salvar"
              saving={chimeSaving}
            />
          }
        >
          {chimeSettingsBody}
        </RdaNativeModal>
      )}

      {chimeModalOpen && !isDesktopShell && (
        <ModalPortal>
          <div className="tv-admin-sheet-overlay" role="presentation" onClick={() => setChimeModalOpen(false)}>
            <div
              className="tv-admin tv-admin-sheet tv-admin-sheet--wide tv-admin-sheet--scroll"
              role="dialog"
              aria-modal="true"
              aria-label="Avisos programados"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="tv-admin-picker__head">
                <h2>Avisos programados</h2>
                <button
                  type="button"
                  className="tv-admin-icon-btn apple-press"
                  aria-label="Fechar"
                  onClick={() => setChimeModalOpen(false)}
                >
                  ×
                </button>
              </div>
              <div className="tv-admin-sheet__body">
                {chimeSettingsBody}
              </div>
              <div className="tv-admin-actions tv-admin-sheet__footer">
                <button
                  type="button"
                  className="tv-admin-btn apple-press"
                  onClick={() => setChimeModalOpen(false)}
                  disabled={chimeSaving}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="tv-admin-btn tv-admin-btn--primary apple-press"
                  onClick={() => void saveChime()}
                  disabled={chimeSaving || loading}
                >
                  {chimeSaving ? 'Salvando…' : 'Salvar'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {editingSlideId && editForm && isDesktopShell && (
        <RdaNativeModal
          open
          onClose={cancelEdit}
          title="Editar slide"
          width={520}
          className="rda-native-overlay--tv-compose rda-native-overlay--tv-slide-modal"
          closeOnBackdrop={false}
          footer={
            <RdaNativeFormActions
              onCancel={cancelEdit}
              onSave={() => void saveEdit()}
              saveLabel="Salvar"
              saving={loading}
              saveDisabled={uploading}
            />
          }
        >
          {slideEditFields}
        </RdaNativeModal>
      )}

      {editingSlideId && editForm && !isDesktopShell && (
        <ModalPortal>
          <div className="tv-admin-sheet-overlay tv-admin-sheet-overlay--compose" role="presentation" onClick={cancelEdit}>
            <div
              className="tv-admin tv-admin-sheet tv-admin-sheet--wide tv-admin-sheet--scroll"
              role="dialog"
              aria-modal="true"
              aria-label="Editar slide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="tv-admin-picker__head">
                <h2>Editar slide</h2>
                <button
                  type="button"
                  className="tv-admin-icon-btn apple-press"
                  aria-label="Fechar"
                  onClick={cancelEdit}
                >
                  ×
                </button>
              </div>
              <div className="tv-admin-sheet__body">{slideEditFields}</div>
              <div className="tv-admin-actions tv-admin-sheet__footer">
                <button type="button" className="tv-admin-btn apple-press" onClick={cancelEdit} disabled={loading}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="tv-admin-btn tv-admin-btn--primary apple-press"
                  onClick={() => void saveEdit()}
                  disabled={loading || uploading}
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      <SystemConfirmModal
        open={pendingDeleteSlideId !== null}
        title="Excluir slide?"
        message="Este slide sai da TV. A exclusão não pode ser desfeita."
        titleId="tv-slide-delete-confirm-title"
        confirmLabel="Excluir"
        danger
        onCancel={cancelRemoveSlide}
        onConfirm={() => void confirmRemoveSlide()}
      />

    </ModalPortal>
  );
};
