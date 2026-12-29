import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Trash2, Plus, ImagePlus, ChevronUp, ChevronDown, Save, Pin, Bell, Volume2, ChevronDown as ChevronDownIcon } from 'lucide-react';
import type { TvMediaObjectFit, TvMediaItem, TvScope, TvSlide, TvSlideType } from '../services/apiService';
import {
  getTvManage,
  getServiceOrders,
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
import { TvPatioPreview } from './TvPatioPreview';
import { useTvLiveBoardRotation } from '../hooks/useTvLiveBoardRotation';
import { mapServiceOrdersToTvBoard, type TvBoardItem } from '../utils/tvBoardPreview';
import { ModalPortal } from './ui/ModalPortal';
import { TvPanelsSkeleton } from './skeletons/TvPanelsSkeleton';
import { useDesktopShellLayout } from './ui/DesktopShellContext';
import { SHELL_MODULE_OVERLAY_Z } from './ui/iosModalStyles';
import {
  desktopShellViewportOverlayClass,
  touchModuleOverlayBelowTopbarClass,
} from '../utils/desktopShellOverlay';
import { isTvImageFile, isTvVideoFile } from '../utils/tvMediaFile';
import { selectPcVideoForTvSlide } from '../utils/tvLocalVideoAdmin';
import { mediaPlaylistForSave, normalizeMediaPlaylist } from '../utils/tvSlideVideo';
import type { TvVideoLayoutMode } from '../utils/tvVideoSettings';
import { DEFAULT_TV_VIDEO_SETTINGS } from '../utils/tvVideoSettings';
import { DynamicPill } from './ui/DynamicPill';
import { AnchoredHelp } from './ui/AnchoredHelp';
import { TvAdminSwitch } from './tv/TvAdminSwitch';
import { TvVideoMediaBlock } from './tv/TvVideoMediaBlock';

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
  const [weeklyLabel, setWeeklyLabel] = useState('Meta semanal');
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

  const [previewTab, setPreviewTab] = useState<'live' | 'draft' | 'library'>('live');
  const [libraryPreviewId, setLibraryPreviewId] = useState<string | null>(null);
  const [boardItems, setBoardItems] = useState<TvBoardItem[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const [mediaLibrary, setMediaLibrary] = useState<TvMediaItem[]>([]);
  const [mediaLibraryLoading, setMediaLibraryLoading] = useState(false);
  const [deletingMediaId, setDeletingMediaId] = useState<string | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null
  );

  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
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
  } | null>(null);

  const [chimeConfig, setChimeConfig] = useState<TvChimeScheduleConfig>(() => defaultTvChimeSchedule());
  const [chimeSaving, setChimeSaving] = useState(false);
  const [chimeBanner, setChimeBanner] = useState<{
    title: string;
    message: string;
    kind: TvChimeKind;
    phase: 'pre' | 'main';
  } | null>(null);
  /** Secção de avisos programados: minimizada por defeito. */
  const [chimeSectionExpanded, setChimeSectionExpanded] = useState(false);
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

  const loadBoard = useCallback(async () => {
    setBoardLoading(true);
    try {
      const orderType = tvScope === 'laboratorio' ? 'module' : 'vehicle';
      const rows = await getServiceOrders(undefined, orderType);
      setBoardItems(mapServiceOrdersToTvBoard(rows, tvScope));
    } catch {
      setBoardItems([]);
    } finally {
      setBoardLoading(false);
    }
  }, [tvScope]);

  const load = async (preferSlideId?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getTvManage(tvScope);
      setSlides(data.slides);
      setVideoLayoutMode(data.videoSettings?.layoutMode ?? DEFAULT_TV_VIDEO_SETTINGS.layoutMode);
      setChimeConfig(data.chimeSchedule);
      if (data.weeklyGoal) {
        setWeeklyLabel(data.weeklyGoal.label);
        setWeeklyCurrentStr(String(data.weeklyGoal.currentAmount ?? 0));
        setWeeklyTargetStr(String(data.weeklyGoal.targetAmount ?? 0));
        setShowWeeklyBar(data.weeklyGoal.showWeeklyBar !== false);
      }
      setDataReady(true);
      const prefer =
        preferSlideId && data.slides.some((s) => s.id === preferSlideId)
          ? preferSlideId
          : data.slides[0]?.id ?? null;
      if (prefer) setLibraryPreviewId(prefer);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar.');
      setDataReady(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setDataReady(false);
      setError(null);
      setPreviewTab('live');
      setEditingSlideId(null);
      setEditForm(null);
      setChimeBanner(null);
      setChimeSectionExpanded(false);
      setUploadFeedback(null);
      setBoardItems([]);
      if (chimeBannerTimerRef.current) {
        window.clearTimeout(chimeBannerTimerRef.current);
        chimeBannerTimerRef.current = null;
      }
      return;
    }
    void load();
    void loadMediaLibrary();
    void loadBoard();
  }, [isOpen, tvScope, loadBoard]);

  /** Atualiza o quadro ao vivo enquanto o preview "Ao vivo" está aberto. */
  useEffect(() => {
    if (!isOpen || !dataReady || previewTab !== 'live') return;
    void loadBoard();
    const t = window.setInterval(() => void loadBoard(), 15_000);
    return () => window.clearInterval(t);
  }, [isOpen, dataReady, previewTab, loadBoard]);

  const draftSlide = useMemo((): TvSlide | null => {
    if (newType === 'goal') {
      return {
        id: 'draft',
        slideType: 'goal',
        title: newTitle,
        body: newBody,
        mediaUrl: null,
        durationSeconds: newDuration,
        sortOrder: 0,
        goalCurrent: newGoalCurrent,
        goalTarget: newGoalTarget,
        goalLabel: newGoalLabel,
        playSound: newPlaySound,
        goalShowValues: newGoalShowValues,
        mediaFullscreen: false,
      };
    }
    if (newType === 'notice' || newType === 'alert') {
      if (!newTitle.trim() && !newBody.trim()) return null;
      return {
        id: 'draft',
        slideType: newType,
        title: newTitle,
        body: newBody,
        mediaUrl: null,
        durationSeconds: newDuration,
        sortOrder: 0,
        goalCurrent: null,
        goalTarget: null,
        goalLabel: null,
        playSound: newPlaySound,
        goalShowValues: false,
        mediaFullscreen: false,
      };
    }
    if ((newType === 'image' && !newMediaUrl.trim()) || (newType === 'video' && newMediaPlaylist.length === 0)) return null;
    const videoMedia = newType === 'video' ? mediaPlaylistForSave(newMediaPlaylist) : null;
    return {
      id: 'draft',
      slideType: newType,
      title: newTitle,
      body: newBody,
      mediaUrl: newType === 'video' ? videoMedia!.mediaUrl : newMediaUrl.trim() || null,
      mediaPlaylist: newType === 'video' ? videoMedia!.mediaPlaylist : undefined,
      durationSeconds: newDuration,
      sortOrder: 0,
      goalCurrent: null,
      goalTarget: null,
      goalLabel: null,
      playSound: newPlaySound,
      goalShowValues: false,
        mediaFullscreen: newType === 'image' || newType === 'video' ? newMediaFullscreen : false,
        mediaObjectFit: newType === 'image' || newType === 'video' ? newMediaObjectFit : 'cover',
    };
  }, [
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
  ]);

  const librarySlide = useMemo(() => {
    if (!libraryPreviewId) return null;
    return slides.find((s) => s.id === libraryPreviewId) ?? null;
  }, [slides, libraryPreviewId]);

  /** Preview “Na fila” reflete rascunho da edição enquanto o formulário está aberto. */
  const previewSlide = useMemo((): TvSlide | null => {
    if (previewTab === 'draft') return draftSlide;
    if (
      libraryPreviewId &&
      editingSlideId === libraryPreviewId &&
      editForm
    ) {
      const isGoal = editForm.slideType === 'goal';
      const videoMedia =
        editForm.slideType === 'video' ? mediaPlaylistForSave(editForm.mediaPlaylist) : null;
      return {
        id: libraryPreviewId,
        slideType: editForm.slideType,
        title: editForm.title,
        body: editForm.body,
        mediaUrl:
          editForm.slideType === 'video'
            ? videoMedia!.mediaUrl
            : editForm.mediaUrl.trim() || null,
        mediaPlaylist: editForm.slideType === 'video' ? videoMedia!.mediaPlaylist : undefined,
        durationSeconds: Math.min(300, Math.max(3, Number(editForm.durationSeconds) || 10)),
        sortOrder: 0,
        goalCurrent: isGoal ? editForm.goalCurrent : null,
        goalTarget: isGoal ? editForm.goalTarget : null,
        goalLabel: isGoal ? editForm.goalLabel : null,
        playSound: editForm.playSound,
        goalShowValues: isGoal ? editForm.goalShowValues : false,
        mediaFullscreen: (editForm.slideType === 'image' || editForm.slideType === 'video') ? editForm.mediaFullscreen : false,
        mediaObjectFit:
          editForm.slideType === 'image' || editForm.slideType === 'video'
            ? editForm.mediaObjectFit
            : 'cover',
      };
    }
    return librarySlide;
  }, [previewTab, draftSlide, librarySlide, libraryPreviewId, editingSlideId, editForm]);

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

  /** No preview: barra só quando simula lista de veículos (não quando há slide em tela cheia). */
  const liveBoard = useTvLiveBoardRotation(
    boardItems,
    slides,
    isOpen && dataReady && previewTab === 'live'
  );

  const previewShowsWeeklyStrip = useMemo(
    () =>
      showWeeklyBar &&
      weeklyTargetNum > 0 &&
      !(
        (previewTab === 'live' && liveBoard.frame?.kind === 'slide') ||
        (previewTab === 'draft' && draftSlide !== null) ||
        (previewTab === 'library' && librarySlide !== null)
      ),
    [
      showWeeklyBar,
      weeklyTargetNum,
      previewTab,
      liveBoard.frame,
      draftSlide,
      librarySlide,
    ]
  );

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
      setNewType('video');
      setPreviewTab('draft');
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
      setLibraryPreviewId(slideId);
      setPreviewTab('library');
      return;
    }
    setNewMediaPlaylist((list) => addVideoToPlaylist(list, url));
    setNewType('video');
    setPreviewTab('draft');
    setUploadFeedback({
      tone: 'success',
      text: successText ?? 'Vídeo adicionado. Toque em «Adicionar à rotação» para criar o slide.',
    });
  };

  if (!isOpen) return null;

  const saveWeekly = async () => {
    setLoading(true);
    setError(null);
    try {
      await putTvWeeklyGoal(
        {
          label: weeklyLabel,
          currentAmount: weeklyCurrentNum,
          targetAmount: weeklyTargetNum,
          showWeeklyBar,
        },
        tvScope
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const saveChime = async () => {
    setChimeSaving(true);
    setError(null);
    try {
      const saved = await putTvChimeSchedule(chimeConfig, tvScope);
      setChimeConfig(saved);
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
        },
        tvScope
      );
      setNewTitle('');
      setNewBody('');
      setNewMediaUrl('');
      setNewMediaPlaylist([]);
      setNewMediaFullscreen(true);
      setNewMediaObjectFit('cover');
      await load(createdId || null);
      if (createdId) {
        setLibraryPreviewId(createdId);
        setPreviewTab('library');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const removeSlide = async (id: string) => {
    if (!confirm('Excluir este slide da TV?')) return;
    setLoading(true);
    try {
      await deleteTvSlide(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
  };

  const toggleActive = async (s: TvSlide) => {
    try {
      await updateTvSlide(s.id, { isActive: !s.isActive });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    }
  };

  /** Fixa o slide na TV (sem rotação); só um por vez. Slide pausado não pode. */
  const togglePinImmediate = async (s: TvSlide) => {
    const currentlyPinned = s.pinImmediate === true;
    if (s.isActive === false && !currentlyPinned) return;
    setLoading(true);
    setError(null);
    try {
      await updateTvSlide(s.id, { pinImmediate: !currentlyPinned });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setLoading(false);
    }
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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    setUploadFeedback(null);
    try {
      const { url } = await uploadTvPatioMedia(file, tvScope);
      setNewMediaUrl(url);
      if (isTvVideoFile(file)) {
        setNewType('video');
        setNewMediaPlaylist((list) => (list.includes(url) ? list : [...list, url]));
      } else if (isTvImageFile(file)) {
        setNewType('image');
      }
      setPreviewTab('draft');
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
    });
    setLibraryPreviewId(s.id);
    setPreviewTab('library');
  };

  const cancelEdit = () => {
    setEditingSlideId(null);
    setEditForm(null);
  };

  const saveEdit = async () => {
    if (!editingSlideId || !editForm) return;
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
        mediaPlaylist: editForm.slideType === 'video' ? videoMedia!.mediaPlaylist : undefined,
        durationSeconds: Math.min(300, Math.max(3, Number(editForm.durationSeconds) || 10)),
        mediaFullscreen: (editForm.slideType === 'image' || editForm.slideType === 'video') ? editForm.mediaFullscreen : false,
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
      const { url } = await uploadTvPatioMedia(file, tvScope);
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


  const livePreviewSlide =
    previewTab === 'live'
      ? liveBoard.frame?.kind === 'slide'
        ? liveBoard.frame.slide
        : null
      : previewSlide;

  const liveBoardFrame = previewTab === 'live' && liveBoard.frame?.kind === 'board' ? liveBoard.frame : null;
  const liveBoardPageLabel =
    liveBoardFrame && liveBoard.totalPages > 0
      ? `PÁGINA ${liveBoard.page + 1} · ${liveBoard.totalPages}`
      : null;

  const setScope = (scope: TvScope) => {
    setTvScope(scope);
    setPreviewTab('live');
    setEditingSlideId(null);
    setEditForm(null);
  };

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
          dataReady
            ? isDesktopShell
              ? 'lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,40%)]'
              : 'lg:grid-cols-[minmax(0,1fr)_min(420px,100%)]'
            : 'lg:grid-cols-1'
        } lg:grid-rows-[auto_minmax(0,1fr)]`}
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

        {dataReady && (
          <div
            className={`flex max-lg:landscape:order-1 shrink-0 flex-col border-b border-[var(--rda-separator)] bg-transparent lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-b-0 lg:border-l ${
              isDesktopShell ? 'px-4 py-4' : 'px-4 py-5'
            }`}
          >
            <div className="portrait:order-2 lg:order-1">
              <div className="tv-admin-preview-head">
                <h2>Preview</h2>
                {previewTab === 'live' && liveBoard.queueLength > 0 ? (
                  <span className="tv-admin-page-pill">
                    {liveBoard.page + 1}/{liveBoard.totalPages}
                    {boardLoading ? ' · …' : ''}
                  </span>
                ) : null}
              </div>

              <div className="tv-admin-preview-tabs" role="tablist" aria-label="Modo do preview" style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewTab === 'live'}
                  onClick={() => setPreviewTab('live')}
                  className="tv-admin-preview-tabs__btn apple-press"
                >
                  Ao vivo
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewTab === 'draft'}
                  onClick={() => setPreviewTab('draft')}
                  className="tv-admin-preview-tabs__btn apple-press"
                >
                  Rascunho
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewTab === 'library'}
                  onClick={() => setPreviewTab('library')}
                  disabled={slides.length === 0}
                  className="tv-admin-preview-tabs__btn apple-press"
                >
                  Na fila
                </button>
              </div>

              {previewTab === 'library' && slides.length > 0 && (
                <select
                  value={libraryPreviewId ?? ''}
                  onChange={(e) => setLibraryPreviewId(e.target.value || null)}
                  className="tv-admin-select"
                  style={{ marginBottom: 12 }}
                  aria-label="Slide da fila"
                >
                  {slides.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title || SLIDE_TYPE_LABEL[s.slideType]} · {s.isActive === false ? 'pausado' : 'ativo'}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div
              className="portrait:order-1 flex min-h-[200px] flex-1 flex-col justify-center max-lg:portrait:flex-none portrait:w-[80%] portrait:self-center lg:order-2"
              data-tv-board-preview="true"
            >
              <TvPatioPreview
                weeklyLabel={weeklyLabel}
                weeklyCurrent={weeklyCurrentNum}
                weeklyTarget={weeklyTargetNum}
                showWeeklyStrip={previewShowsWeeklyStrip}
                slide={livePreviewSlide}
                showVehiclesPlaceholder={
                  previewTab === 'live' || (previewTab === 'draft' && !draftSlide)
                }
                boardItems={
                  previewTab === 'live'
                    ? liveBoardFrame?.items ?? []
                    : previewTab === 'draft' && !draftSlide
                      ? boardItems.slice(0, 6)
                      : []
                }
                tvScope={tvScope}
                boardTotalCount={boardItems.length}
                boardPageLabel={previewTab === 'live' ? liveBoardPageLabel : null}
                live={previewTab === 'live'}
                vehiclesHint={
                  previewTab === 'live' && boardItems.length === 0 && !boardLoading
                    ? tvScope === 'laboratorio'
                      ? 'Nenhuma peça/módulo no Laboratório no momento'
                      : 'Nenhum veículo no Pátio no momento'
                    : null
                }
              />
            </div>
          </div>
        )}

        <div
          className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain max-lg:portrait:flex-none max-lg:portrait:overflow-visible max-lg:landscape:order-3 lg:col-start-1 lg:row-start-2 ${
            isDesktopShell ? 'px-4 pb-4 lg:pr-5' : 'px-4 pb-8 sm:px-5'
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
                    <h2 className="tv-admin-card__title">Meta semanal</h2>
                  </div>
                  <div className="tv-admin-row">
                    <p className="tv-admin-row__label">Barra na TV</p>
                    <TvAdminSwitch
                      checked={showWeeklyBar}
                      onChange={() => setShowWeeklyBar((v) => !v)}
                      label="Exibir barra de meta na TV"
                    />
                  </div>
                  <div className="tv-admin-grid-3" style={{ marginTop: 12 }}>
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
                    </div>
                    <div>
                      <label className="tv-admin-label">Meta (R$)</label>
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
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void saveWeekly()}
                    disabled={loading}
                    className="tv-admin-btn tv-admin-btn--primary apple-press"
                    style={{ marginTop: 12 }}
                  >
                    Salvar meta
                  </button>
                </section>

                <section className="tv-admin-card">
                  <div className="tv-admin-row" style={{ background: 'transparent', padding: 0 }}>
                    <button
                      type="button"
                      onClick={() => setChimeSectionExpanded((v) => !v)}
                      className="tv-admin-collapse apple-press"
                      aria-expanded={chimeSectionExpanded}
                      aria-controls="tv-chime-settings-panel"
                      id="tv-chime-settings-summary"
                    >
                      <div className="tv-admin-collapse__text">
                        <h2>Avisos programados</h2>
                        <p>
                          {enabledChimeAlerts.length} ativo{enabledChimeAlerts.length === 1 ? '' : 's'} · rotina{' '}
                          {chimeConfig.masterEnabled ? 'ligada' : 'desligada'}
                        </p>
                      </div>
                      <ChevronDownIcon aria-hidden />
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

                  {chimeSectionExpanded ? (
                    <div
                      id="tv-chime-settings-panel"
                      role="region"
                      aria-labelledby="tv-chime-settings-summary"
                      className="tv-admin-stack"
                      style={{ marginTop: 12 }}
                    >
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
                              <p className="tv-admin-row__label">Ativo</p>
                              <TvAdminSwitch
                                checked={a.enabled}
                                onChange={() =>
                                  setChimeConfig((c) => ({
                                    ...c,
                                    alerts: c.alerts.map((x) =>
                                      x.id === a.id ? { ...x, enabled: !x.enabled } : x
                                    ),
                                  }))
                                }
                                label={`Aviso ${idx + 1} ativo`}
                              />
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

                      <button
                        type="button"
                        onClick={() => void saveChime()}
                        disabled={chimeSaving || loading}
                        className="tv-admin-btn tv-admin-btn--primary apple-press"
                      >
                        {chimeSaving ? (
                          <span className="inline-flex items-center justify-center gap-2">
                            <DynamicPill decorative />
                            Salvando…
                          </span>
                        ) : (
                          'Salvar horários'
                        )}
                      </button>
                    </div>
                  ) : null}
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

                <section className="tv-admin-card">
                  <div className="tv-admin-card__head">
                    <h2 className="tv-admin-card__title">Novo slide</h2>
                  </div>
                  <div className="tv-admin-chips tv-admin-chips--5" style={{ marginBottom: 12 }}>
                    {SLIDE_TYPES.map((t) => {
                      const videoLocked =
                        t.value === 'video' && isSingleVideoMode && !!primaryVideoSlide;
                      return (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => {
                            if (videoLocked) {
                              openPrimaryVideoSlide();
                              setUploadFeedback({
                                tone: 'success',
                                text: 'Edite o slide de vídeo existente para adicionar ou reordenar arquivos.',
                              });
                              return;
                            }
                            setNewType(t.value);
                            if (t.value === 'image' || t.value === 'video') setNewMediaFullscreen(true);
                          }}
                          className={`tv-admin-chip apple-press${
                            newType === t.value ? ' is-on' : ''
                          }${videoLocked && newType !== t.value ? ' is-locked' : ''}`}
                        >
                          {videoLocked ? 'Vídeo' : t.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="tv-admin-stack">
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

                    {(newType === 'image' || newType === 'video') && (
                      <div className="tv-admin-stack tv-admin-stack--tight">
                        {newType === 'video' ? (
                          isSingleVideoMode && primaryVideoSlide ? (
                            <TvVideoMediaBlock
                              cloudFileInputId="tv-primary-video-cloud"
                              playlist={normalizeMediaPlaylist(primaryVideoSlide)}
                              onPlaylistChange={(urls) =>
                                void saveVideoPlaylist(primaryVideoSlide.id, urls)
                              }
                              onPickPcVideo={() => void handlePickPcVideo('primary')}
                              onCloudFileChange={(e) => void handleVideoFileChange(e, 'primary')}
                              uploading={uploading}
                              uploadFeedback={uploadFeedback}
                              videos={cloudVideos}
                              libraryLoading={mediaLibraryLoading}
                              onDeleteVideo={(item) => void handleDeleteMedia(item)}
                              deletingId={deletingMediaId}
                            />
                          ) : (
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
                          )
                        ) : (
                          <>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleFileChange}
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={uploading}
                              className="tv-admin-btn tv-admin-btn--dashed apple-press"
                            >
                              {uploading ? (
                                <DynamicPill decorative />
                              ) : (
                                <ImagePlus />
                              )}
                              {uploading ? 'Enviando…' : 'Escolher imagem'}
                            </button>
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
                          <div className="tv-admin-card__head" style={{ marginBottom: 8 }}>
                            <p className="tv-admin-label" style={{ margin: 0 }}>Encaixe</p>
                            <AnchoredHelp
                              label="Encaixe da mídia na TV"
                              text="Preencher corta as bordas. Inteira mostra tudo, com faixas se precisar. Esticar ocupa a tela e pode distorcer. YouTube usa a proporção do próprio player."
                            />
                          </div>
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
                      <div className="tv-admin-row__aside" style={{ marginRight: 'auto' }}>
                        <p className="tv-admin-row__label">Som ao exibir</p>
                        <AnchoredHelp
                          label="Som do slide"
                          text="A TV precisa estar com o som ligado para o bip tocar ao entrar neste slide."
                        />
                      </div>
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

                    <div className="tv-admin-inline" style={{ alignItems: 'flex-end' }}>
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
                      {!(newType === 'video' && isSingleVideoMode && primaryVideoSlide) && (
                      <button
                        type="button"
                        onClick={() => void addSlide()}
                        disabled={loading}
                        className="tv-admin-btn tv-admin-btn--primary apple-press"
                      >
                        <Plus />
                        Adicionar à rotação
                      </button>
                      )}
                    </div>
                  </div>
                </section>

                <section className="tv-admin-card">
                  <div className="tv-admin-card__head">
                    <h2 className="tv-admin-card__title">Fila</h2>
                    <AnchoredHelp
                      label="Fila da TV"
                      text="Fixar deixa a TV só neste slide até desligar. Pausar tira o slide da rotação. As setas mudam a ordem."
                    />
                    <span className="tv-admin-card__meta">{slides.length}</span>
                  </div>
                  <ul className="tv-admin-list">
                    {slides.map((s, idx) => (
                      <li key={s.id} className="tv-admin-stack tv-admin-stack--tight">
                        <div
                          className={`tv-admin-slide${
                            s.pinImmediate
                              ? ' is-pinned'
                              : libraryPreviewId === s.id && previewTab === 'library'
                                ? ' is-selected'
                                : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setLibraryPreviewId(s.id);
                              setPreviewTab('library');
                            }}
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
                            <div className="tv-admin-slide__tools">
                              <div className="tv-admin-pin">
                                <Pin
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2.2}
                                  style={{ color: s.pinImmediate ? '#ff9f0a' : 'var(--rda-text-secondary)' }}
                                />
                                <span>Fixar</span>
                                <TvAdminSwitch
                                  compact
                                  tone="pin"
                                  checked={s.pinImmediate === true}
                                  disabled={loading || s.isActive === false}
                                  onChange={() => void togglePinImmediate(s)}
                                  label={
                                    s.pinImmediate
                                      ? 'Desligar fixação na TV'
                                      : 'Fixar este slide na TV'
                                  }
                                />
                              </div>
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
                                onClick={() => void removeSlide(s.id)}
                                className="tv-admin-icon-btn tv-admin-icon-btn--danger apple-press"
                                aria-label="Excluir slide"
                              >
                                <Trash2 />
                              </button>
                            </div>
                            <div className="tv-admin-slide__cmds">
                              <button
                                type="button"
                                onClick={() => startEdit(s)}
                                className={`tv-admin-btn apple-press${editingSlideId === s.id ? ' tv-admin-btn--primary' : ''}`}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => void toggleActive(s)}
                                disabled={loading}
                                className="tv-admin-btn apple-press"
                              >
                                {s.isActive === false ? 'Ativar' : 'Pausar'}
                              </button>
                            </div>
                          </div>
                        </div>

                        {editingSlideId === s.id && editForm && (
                          <div className="tv-admin-card tv-admin-card--edit tv-admin-stack">
                            <h3 className="tv-admin-card__title">Editar slide</h3>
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
                                      accept="image/*"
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
                              <div className="tv-admin-actions">
                                <button
                                  type="button"
                                  onClick={cancelEdit}
                                  disabled={loading}
                                  className="tv-admin-btn apple-press"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void saveEdit()}
                                  disabled={loading}
                                  className="tv-admin-btn tv-admin-btn--primary apple-press"
                                >
                                  <Save />
                                  Salvar
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                  {slides.length === 0 && (
                    <p className="tv-admin-empty">Nenhum slide</p>
                  )}
                </section>

                {error && <p className="tv-admin-error">{error}</p>}
              </>
            )}
          </div>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
};
