import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Share2,
  Trash2,
  X,
  Camera,
  Images,
  Check,
} from 'lucide-react';
import { StorageThumbImg } from '../ui/StorageThumbImg';
import { ModalPortal } from '../ui/ModalPortal';
import { patioOsSecModalPcClass, usePatioOsPcLayout } from './PatioOsPcLayoutContext';
import {
  createServiceOrderPhotoFolder,
  deleteServiceOrderPhoto,
  deleteServiceOrderPhotoFolder,
  getServiceOrderPhotoFolderDetail,
  getServiceOrderPhotoFolders,
  moveServiceOrderPhotoToFolder,
  renameServiceOrderPhotoFolder,
  renameServiceOrderPhoto,
  uploadServiceOrderPhoto,
  type ServiceOrderPhoto,
  type ServiceOrderPhotoFolder,
} from '../../services/apiService';
import { OS_PHOTO_REF_DRAG_MIME } from '../../utils/osCommentChatPhotos';

function attachmentDisplayName(fileName: string): string {
  const base = String(fileName || '').split('/').pop() || fileName;
  return base
    .replace(/^\d{10,}_/, '')
    .replace(/^entrada_[^_]+_\d+_/, 'Entrada · ')
    .replace(/^sem_conserto_/i, 'Sem conserto · ');
}

/** Nome editável (sem extensão) para o campo de renomear. */
function attachmentEditableBaseName(fileName: string): string {
  const label = attachmentDisplayName(fileName);
  const lastDot = label.lastIndexOf('.');
  if (lastDot > 0) return label.slice(0, lastDot);
  return label;
}

/** Storage costuma gravar `{timestamp}_entrada_{osId}_….jpg`. */
function isEntradaIntakePhotoFileName(name: string): boolean {
  const base = String(name || '').trim().split('/').pop() || '';
  return /(^|_)entrada_/i.test(base);
}

const VIRTUAL_ENTRADA_ID = '__virtual_entrada__';
const VIRTUAL_OUTRAS_ID = '__virtual_outras__';

function buildVirtualFoldersFromPhotos(photos: ServiceOrderPhoto[]): {
  folders: ServiceOrderPhotoFolder[];
  photosByFolder: Record<string, ServiceOrderPhoto[]>;
} {
  const entrada: ServiceOrderPhoto[] = [];
  const outras: ServiceOrderPhoto[] = [];
  for (const photo of photos) {
    if (isEntradaIntakePhotoFileName(photo.name)) entrada.push(photo);
    else outras.push(photo);
  }
  const folders: ServiceOrderPhotoFolder[] = [];
  const photosByFolder: Record<string, ServiceOrderPhoto[]> = {};
  folders.push({
    id: VIRTUAL_ENTRADA_ID,
    name: 'Entrada do veículo',
    slug: 'entrada',
    isSystem: true,
    sortOrder: 0,
    photoCount: entrada.length,
    coverUrls: entrada.slice(0, 4).map((p) => p.url),
  });
  photosByFolder[VIRTUAL_ENTRADA_ID] = entrada;
  if (outras.length > 0) {
    folders.push({
      id: VIRTUAL_OUTRAS_ID,
      name: 'Biblioteca',
      slug: 'outras',
      isSystem: false,
      sortOrder: 50,
      photoCount: outras.length,
      coverUrls: outras.slice(0, 4).map((p) => p.url),
    });
    photosByFolder[VIRTUAL_OUTRAS_ID] = outras;
  }
  return { folders, photosByFolder };
}

function FolderCover({
  urls,
  className = '',
  dense = false,
}: {
  urls: string[];
  className?: string;
  dense?: boolean;
}) {
  const covers = urls.slice(0, 4);
  if (covers.length === 0) {
    return (
      <div
        className={`flex aspect-square items-center justify-center bg-gradient-to-br from-zinc-100 via-zinc-50 to-zinc-200/80 dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-950 ${className}`}
      >
        <ImageIcon
          className={`${dense ? 'h-7 w-7' : 'h-10 w-10'} text-zinc-300 dark:text-zinc-600`}
          strokeWidth={1.5}
        />
      </div>
    );
  }
  if (covers.length === 1) {
    return (
      <div className={`relative aspect-square overflow-hidden bg-zinc-100 dark:bg-zinc-900 ${className}`}>
        <StorageThumbImg
          src={covers[0]}
          alt=""
          className="h-full w-full object-cover"
          sizes={dense ? '148px' : '200px'}
          thumbMaxWidth={dense ? 200 : 280}
          thumbMaxHeight={dense ? 200 : 280}
          thumbQuality={58}
        />
      </div>
    );
  }
  return (
    <div className={`grid aspect-square grid-cols-2 grid-rows-2 gap-px overflow-hidden bg-white/40 dark:bg-black/40 ${className}`}>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="relative min-h-0 min-w-0 overflow-hidden bg-zinc-100 dark:bg-zinc-900">
          {covers[i] ? (
            <StorageThumbImg
              src={covers[i]}
              alt=""
              className="h-full w-full object-cover"
              sizes={dense ? '74px' : '100px'}
              thumbMaxWidth={dense ? 110 : 140}
              thumbMaxHeight={dense ? 110 : 140}
              thumbQuality={50}
            />
          ) : (
            <div className="h-full w-full bg-zinc-100/80 dark:bg-zinc-900/80" />
          )}
        </div>
      ))}
    </div>
  );
}

export type PatioPhotoAlbumsProps = {
  serviceOrderId: string;
  canEdit: boolean;
  sectionTitleClassName?: string;
  onPhotosChanged?: () => void | Promise<void>;
  onPreviewPhoto?: (photos: ServiceOrderPhoto[], index: number) => void;
  onSharePhoto?: (e: React.MouseEvent, photo: { url: string; name: string }) => void;
  /** Notifica pasta aberta (para uploads do menu superior). */
  onActiveFolderChange?: (
    target: { folderId?: string; folderSlug?: string } | null
  ) => void;
  /** Permite o pai disparar refresh após upload externo. */
  refreshKey?: number;
  /**
   * Fotos já carregadas da OS (Storage). Usado para montar pastas locais
   * quando a API de pastas falha (ex.: migration ainda não aplicada) e para
   * garantir que a entrada do veículo continue visível em Anexos.
   */
  fallbackPhotos?: ServiceOrderPhoto[];
  /** Layout mais compacto (modal PC). */
  dense?: boolean;
  /** PC: permite arrastar a foto para o chat como referência. */
  enableDragToChat?: boolean;
  /** Destaca/abre a pasta da foto (ex.: clique no chat). */
  focusPhotoPath?: string | null;
  onFocusPhotoHandled?: () => void;
};

/** Pastas de fotos nos Anexos do Pátio — NÃO REMOVER esta integração nem o menu de pastas. */
export function PatioPhotoAlbums({
  serviceOrderId,
  canEdit,
  sectionTitleClassName = 'text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-white',
  onPhotosChanged,
  onPreviewPhoto,
  onSharePhoto,
  onActiveFolderChange,
  refreshKey = 0,
  fallbackPhotos = [],
  dense = false,
  enableDragToChat = false,
  focusPhotoPath = null,
  onFocusPhotoHandled,
}: PatioPhotoAlbumsProps) {
  const patioOsPcLayout = usePatioOsPcLayout();
  const [folders, setFolders] = useState<ServiceOrderPhotoFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [usingVirtualFolders, setUsingVirtualFolders] = useState(false);
  const [virtualPhotosByFolder, setVirtualPhotosByFolder] = useState<
    Record<string, ServiceOrderPhoto[]>
  >({});
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [highlightedPhotoPath, setHighlightedPhotoPath] = useState<string | null>(null);
  const [openFolder, setOpenFolder] = useState<ServiceOrderPhotoFolder | null>(null);
  const [photos, setPhotos] = useState<ServiceOrderPhoto[]>([]);
  const [loadingFolder, setLoadingFolder] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [libraryPhotos, setLibraryPhotos] = useState<ServiceOrderPhoto[]>([]);
  const [loadingLibraryPhotos, setLoadingLibraryPhotos] = useState(false);
  const [importPhotoPaths, setImportPhotoPaths] = useState<string[]>([]);
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [busyFolderId, setBusyFolderId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [renamingPhotoPath, setRenamingPhotoPath] = useState<string | null>(null);
  const [renamePhotoValue, setRenamePhotoValue] = useState('');
  const [renamingPhotoBusy, setRenamingPhotoBusy] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const liveCameraVideoRef = useRef<HTMLVideoElement>(null);
  const liveCameraCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveCameraStreamRef = useRef<MediaStream | null>(null);
  const [isLiveCameraOpen, setIsLiveCameraOpen] = useState(false);
  const [liveCameraCapturing, setLiveCameraCapturing] = useState(false);
  const [liveCameraFlash, setLiveCameraFlash] = useState(false);
  const [liveCameraUploadCount, setLiveCameraUploadCount] = useState(0);
  /** PC (dense): pagina miniaturas para não renderizar álbuns muito grandes de uma vez. */
  const DENSE_PHOTO_BATCH = 24;
  const [denseVisibleCount, setDenseVisibleCount] = useState(DENSE_PHOTO_BATCH);

  const foldersRef = useRef(folders);
  foldersRef.current = folders;
  const usingVirtualRef = useRef(usingVirtualFolders);
  usingVirtualRef.current = usingVirtualFolders;
  const virtualPhotosRef = useRef(virtualPhotosByFolder);
  virtualPhotosRef.current = virtualPhotosByFolder;
  const fallbackPhotosRef = useRef(fallbackPhotos);
  fallbackPhotosRef.current = fallbackPhotos;
  const openFolderIdRef = useRef(openFolderId);
  openFolderIdRef.current = openFolderId;
  const detailRequestIdRef = useRef(0);

  const applyVirtualFallback = useCallback((sourcePhotos: ServiceOrderPhoto[]) => {
    const built = buildVirtualFoldersFromPhotos(sourcePhotos);
    setFolders(built.folders);
    setVirtualPhotosByFolder(built.photosByFolder);
    setUsingVirtualFolders(true);
    setError(null);
  }, []);

  const fallbackSignature = useMemo(
    () =>
      fallbackPhotos
        .map((p) => p.path)
        .filter(Boolean)
        .sort()
        .join('|'),
    [fallbackPhotos]
  );

  const resolveLocalFolderPhotos = useCallback((folderId: string) => {
    const built = buildVirtualFoldersFromPhotos(fallbackPhotosRef.current);
    const folder =
      foldersRef.current.find((f) => f.id === folderId) ||
      built.folders.find((f) => f.id === folderId) ||
      null;
    const list =
      virtualPhotosRef.current[folderId] ||
      built.photosByFolder[folderId] ||
      (folder?.slug === 'entrada'
        ? built.photosByFolder[VIRTUAL_ENTRADA_ID]
        : folder?.slug === 'outras'
          ? built.photosByFolder[VIRTUAL_OUTRAS_ID]
          : undefined) ||
      [];
    return { folder, list };
  }, []);

  const loadFolders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getServiceOrderPhotoFolders(serviceOrderId);
      setFolders(list);
      const byFolder: Record<string, ServiceOrderPhoto[]> = {};
      for (const folder of list) {
        if (Array.isArray(folder.photos)) {
          byFolder[folder.id] = folder.photos;
        }
      }
      setVirtualPhotosByFolder(byFolder);
      setUsingVirtualFolders(false);
    } catch {
      if (fallbackPhotosRef.current.length > 0) {
        applyVirtualFallback(fallbackPhotosRef.current);
      } else {
        setError('Não foi possível carregar as pastas.');
      }
    } finally {
      setLoading(false);
    }
  }, [serviceOrderId, applyVirtualFallback]);

  const loadFolderDetail = useCallback(
    async (folderId: string) => {
      const requestId = ++detailRequestIdRef.current;
      setError(null);

      const folderMeta = foldersRef.current.find((f) => f.id === folderId) || null;
      const cachedFromMap = virtualPhotosRef.current[folderId];
      const cachedFromFolder = folderMeta?.photos;
      const isVirtual = usingVirtualRef.current || folderId.startsWith('__virtual_');
      const cached =
        cachedFromMap ||
        cachedFromFolder ||
        (isVirtual ? resolveLocalFolderPhotos(folderId).list : undefined);

      // Abre na hora com o cache da listagem — sem spinner.
      if (cached) {
        if (requestId !== detailRequestIdRef.current) return;
        setOpenFolder(folderMeta || resolveLocalFolderPhotos(folderId).folder);
        setPhotos(cached);
        setLoadingFolder(false);
        return;
      }

      if (isVirtual) {
        const { folder, list } = resolveLocalFolderPhotos(folderId);
        if (requestId !== detailRequestIdRef.current) return;
        setOpenFolder(folder);
        setPhotos(list);
        setLoadingFolder(false);
        return;
      }

      setLoadingFolder(true);
      try {
        const detail = await getServiceOrderPhotoFolderDetail(serviceOrderId, folderId);
        if (requestId !== detailRequestIdRef.current) return;

        let nextPhotos = detail.photos;
        if (nextPhotos.length === 0 && fallbackPhotosRef.current.length > 0) {
          const built = buildVirtualFoldersFromPhotos(fallbackPhotosRef.current);
          if (detail.folder.slug === 'entrada') {
            nextPhotos = built.photosByFolder[VIRTUAL_ENTRADA_ID] || [];
          } else if (detail.folder.slug === 'outras') {
            nextPhotos = built.photosByFolder[VIRTUAL_OUTRAS_ID] || [];
          }
        }

        setOpenFolder(detail.folder);
        setPhotos(nextPhotos);
        setVirtualPhotosByFolder((prev) => ({ ...prev, [folderId]: nextPhotos }));
        setFolders((prev) =>
          prev.map((f) =>
            f.id === detail.folder.id
              ? {
                  ...f,
                  name: detail.folder.name,
                  slug: detail.folder.slug,
                  isSystem: detail.folder.isSystem,
                  photoCount: nextPhotos.length,
                  coverUrls:
                    nextPhotos.slice(0, 4).map((p) => p.url) ||
                    detail.folder.coverUrls ||
                    f.coverUrls,
                  photos: nextPhotos,
                }
              : f
          )
        );
      } catch (err) {
        if (fallbackPhotosRef.current.length > 0) {
          const built = buildVirtualFoldersFromPhotos(fallbackPhotosRef.current);
          const folder =
            built.folders.find((f) => f.id === folderId) ||
            foldersRef.current.find((f) => f.id === folderId) ||
            built.folders[0] ||
            null;
          const list = folder
            ? built.photosByFolder[folder.id] ||
              (folder.slug === 'entrada'
                ? built.photosByFolder[VIRTUAL_ENTRADA_ID]
                : folder.slug === 'outras'
                  ? built.photosByFolder[VIRTUAL_OUTRAS_ID]
                  : []) ||
              []
            : [];
          if (requestId !== detailRequestIdRef.current) return;
          setOpenFolder(folder);
          setPhotos(list);
          setUsingVirtualFolders(true);
          setVirtualPhotosByFolder(built.photosByFolder);
          setFolders(built.folders);
        } else if (requestId === detailRequestIdRef.current) {
          setError(err instanceof Error ? err.message : 'Não foi possível abrir a pasta.');
        }
      } finally {
        if (requestId === detailRequestIdRef.current) {
          setLoadingFolder(false);
        }
      }
    },
    [serviceOrderId, resolveLocalFolderPhotos]
  );

  useEffect(() => {
    void loadFolders();
  }, [loadFolders, refreshKey]);

  useEffect(() => {
    if (!usingVirtualFolders) return;
    applyVirtualFallback(fallbackPhotosRef.current);
    const currentId = openFolderIdRef.current;
    if (!currentId) return;
    const { folder, list } = resolveLocalFolderPhotos(currentId);
    setOpenFolder(folder);
    setPhotos(list);
  }, [fallbackSignature, usingVirtualFolders, applyVirtualFallback, resolveLocalFolderPhotos]);

  useEffect(() => {
    if (!openFolderId) {
      onActiveFolderChange?.(null);
      return;
    }
    const folderMeta = foldersRef.current.find((f) => f.id === openFolderId);
    const slug = folderMeta?.slug || openFolder?.slug || null;
    if (openFolderId === VIRTUAL_ENTRADA_ID || slug === 'entrada') {
      onActiveFolderChange?.(
        openFolderId.startsWith('__virtual_')
          ? { folderSlug: 'entrada' }
          : { folderId: openFolderId, folderSlug: 'entrada' }
      );
      return;
    }
    if (openFolderId === VIRTUAL_OUTRAS_ID || slug === 'outras') {
      onActiveFolderChange?.(
        openFolderId.startsWith('__virtual_')
          ? { folderSlug: 'outras' }
          : { folderId: openFolderId, folderSlug: 'outras' }
      );
      return;
    }
    onActiveFolderChange?.({ folderId: openFolderId });
  }, [openFolderId, openFolder?.slug, onActiveFolderChange]);

  const loadFolderDetailRef = useRef(loadFolderDetail);
  loadFolderDetailRef.current = loadFolderDetail;

  // Só reage a openFolderId/refreshKey — evita loop infinito quando folders muda.
  useEffect(() => {
    if (!openFolderId) {
      detailRequestIdRef.current += 1;
      setOpenFolder(null);
      setPhotos([]);
      setLoadingFolder(false);
      setDenseVisibleCount(DENSE_PHOTO_BATCH);
      return;
    }
    setDenseVisibleCount(DENSE_PHOTO_BATCH);
    void loadFolderDetailRef.current(openFolderId);
  }, [openFolderId, refreshKey, serviceOrderId]);

  /** Chat → Arquivos: abre a pasta e destaca a foto. */
  useEffect(() => {
    const path = String(focusPhotoPath || '').trim();
    if (!path) return;

    const findFolderId = (): string | null => {
      for (const [folderId, list] of Object.entries(virtualPhotosRef.current)) {
        if (list.some((p) => p.path === path)) return folderId;
      }
      for (const folder of foldersRef.current) {
        const list = Array.isArray(folder.photos) ? folder.photos : [];
        if (list.some((p) => p.path === path)) return folder.id;
      }
      return null;
    };

    if (!openFolderId) {
      const folderId = findFolderId();
      if (folderId) {
        setOpenFolderId(folderId);
        return;
      }
      // Sem pasta conhecida: destaca quando a foto aparecer após abrir qualquer álbum.
      setHighlightedPhotoPath(path);
      onFocusPhotoHandled?.();
      return;
    }

    if (loadingFolder) return;

    const idx = photos.findIndex((p) => p.path === path);
    if (idx < 0) {
      const folderId = findFolderId();
      if (folderId && folderId !== openFolderId) {
        setOpenFolderId(folderId);
        return;
      }
      setHighlightedPhotoPath(path);
      onFocusPhotoHandled?.();
      return;
    }

    if (dense && idx >= denseVisibleCount) {
      setDenseVisibleCount(Math.max(idx + 1, denseVisibleCount));
    }
    setHighlightedPhotoPath(path);
    window.requestAnimationFrame(() => {
      const el = document.querySelector(
        `[data-os-photo-path="${CSS.escape(path)}"]`
      ) as HTMLElement | null;
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    });
    const clearTimer = window.setTimeout(() => {
      setHighlightedPhotoPath((prev) => (prev === path ? null : prev));
    }, 3200);
    onFocusPhotoHandled?.();
    return () => window.clearTimeout(clearTimer);
  }, [
    focusPhotoPath,
    openFolderId,
    loadingFolder,
    photos,
    dense,
    denseVisibleCount,
    onFocusPhotoHandled,
  ]);

  const totalPhotos = useMemo(
    () => folders.reduce((sum, f) => sum + (f.photoCount || 0), 0),
    [folders]
  );

  useEffect(() => {
    if (!createOpen) {
      setLibraryPhotos([]);
      setImportPhotoPaths([]);
      setLoadingLibraryPhotos(false);
      return;
    }
    let cancelled = false;
    setLoadingLibraryPhotos(true);
    void (async () => {
      try {
        const libraryFolder =
          foldersRef.current.find((f) => f.slug === 'outras') ||
          foldersRef.current.find((f) => /^(biblioteca|outras fotos)$/i.test(f.name));
        if (libraryFolder && !libraryFolder.id.startsWith('__virtual_')) {
          const detail = await getServiceOrderPhotoFolderDetail(
            serviceOrderId,
            libraryFolder.id
          );
          if (!cancelled) setLibraryPhotos(detail.photos);
          return;
        }
        const built = buildVirtualFoldersFromPhotos(fallbackPhotosRef.current);
        if (!cancelled) {
          setLibraryPhotos(built.photosByFolder[VIRTUAL_OUTRAS_ID] || []);
        }
      } catch {
        const built = buildVirtualFoldersFromPhotos(fallbackPhotosRef.current);
        if (!cancelled) {
          setLibraryPhotos(built.photosByFolder[VIRTUAL_OUTRAS_ID] || []);
        }
      } finally {
        if (!cancelled) setLoadingLibraryPhotos(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [createOpen, serviceOrderId]);

  const toggleImportPhoto = (path: string) => {
    setImportPhotoPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name || creating) return;
    if (usingVirtualFolders) {
      alert(
        'Para criar pastas novas, aplique a migration de pastas de fotos no Supabase e atualize a página.'
      );
      return;
    }
    setCreating(true);
    try {
      const created = await createServiceOrderPhotoFolder(serviceOrderId, name);
      if (importPhotoPaths.length > 0) {
        for (const path of importPhotoPaths) {
          await moveServiceOrderPhotoToFolder(serviceOrderId, path, created.id);
        }
      }
      setCreateOpen(false);
      setNewFolderName('');
      setImportPhotoPaths([]);
      setUsingVirtualFolders(false);
      await onPhotosChanged?.();
      await loadFolders();
      setOpenFolderId(created.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao criar pasta.');
    } finally {
      setCreating(false);
    }
  };

  const handleRenameFolder = async (folderId: string) => {
    const name = renameValue.trim();
    if (!name) return;
    setBusyFolderId(folderId);
    try {
      const updated = await renameServiceOrderPhotoFolder(serviceOrderId, folderId, name);
      setFolders((prev) => prev.map((f) => (f.id === folderId ? { ...f, ...updated, photoCount: f.photoCount, coverUrls: f.coverUrls } : f)));
      if (openFolder?.id === folderId) {
        setOpenFolder((prev) => (prev ? { ...prev, name: updated.name } : prev));
      }
      setRenamingId(null);
      setRenameValue('');
      setFolderMenuId(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao renomear pasta.');
    } finally {
      setBusyFolderId(null);
    }
  };

  const handleDeleteFolder = async (folder: ServiceOrderPhotoFolder) => {
    if (folder.isSystem) return;
    const msg =
      folder.photoCount > 0
        ? `Excluir a pasta “${folder.name}”? As ${folder.photoCount} foto(s) serão movidas para a Biblioteca.`
        : `Excluir a pasta “${folder.name}”?`;
    if (!window.confirm(msg)) return;
    setBusyFolderId(folder.id);
    try {
      await deleteServiceOrderPhotoFolder(serviceOrderId, folder.id);
      if (openFolderId === folder.id) setOpenFolderId(null);
      await loadFolders();
      await onPhotosChanged?.();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao excluir pasta.');
    } finally {
      setBusyFolderId(null);
      setFolderMenuId(null);
    }
  };

  const uploadIntoOpenFolder = async (
    files: FileList | File[],
    opts?: { quiet?: boolean }
  ) => {
    if (!openFolderId || !canEdit) return;
    const list = Array.from(files).filter((f) => f && f.size > 0);
    if (list.length === 0) return;
    const quiet = opts?.quiet === true;
    if (!quiet) setUploading(true);
    else setLiveCameraUploadCount((n) => n + 1);
    try {
      const folderOpts = openFolderId.startsWith('__virtual_')
        ? {
            folderSlug:
              openFolderId === VIRTUAL_ENTRADA_ID
                ? 'entrada'
                : openFolderId === VIRTUAL_OUTRAS_ID
                  ? 'outras'
                  : undefined,
          }
        : { folderId: openFolderId };
      for (const file of list) {
        const fileName =
          openFolderId === VIRTUAL_ENTRADA_ID || openFolder?.slug === 'entrada'
            ? `entrada_${serviceOrderId}_${Date.now()}.jpg`
            : file.name;
        const uploaded = await uploadServiceOrderPhoto(
          serviceOrderId,
          file,
          fileName,
          folderOpts
        );
        // Atualiza a grade na hora sem fechar a câmera / recarregar pastas.
        if (quiet && uploaded) {
          setPhotos((prev) => {
            if (prev.some((p) => p.path === uploaded.path)) return prev;
            return [...prev, uploaded];
          });
        }
      }
      if (!quiet) {
        await onPhotosChanged?.();
        await loadFolders();
        if (openFolderId) await loadFolderDetail(openFolderId);
      } else {
        void onPhotosChanged?.();
        void getServiceOrderPhotoFolders(serviceOrderId)
          .then((listFolders) => {
            setFolders(listFolders);
            setUsingVirtualFolders(false);
          })
          .catch(() => {
            /* ignore — lista local já foi atualizada */
          });
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao enviar foto.');
    } finally {
      if (!quiet) {
        setUploading(false);
        if (cameraRef.current) cameraRef.current.value = '';
        if (galleryRef.current) galleryRef.current.value = '';
      } else {
        setLiveCameraUploadCount((n) => Math.max(0, n - 1));
      }
    }
  };

  const uploadIntoOpenFolderRef = useRef(uploadIntoOpenFolder);
  uploadIntoOpenFolderRef.current = uploadIntoOpenFolder;

  const stopLiveCamera = useCallback(() => {
    if (liveCameraStreamRef.current) {
      liveCameraStreamRef.current.getTracks().forEach((track) => track.stop());
      liveCameraStreamRef.current = null;
    }
    if (liveCameraVideoRef.current) {
      liveCameraVideoRef.current.srcObject = null;
    }
    setIsLiveCameraOpen(false);
    setLiveCameraCapturing(false);
    setLiveCameraFlash(false);
  }, []);

  /** Mesmo fluxo da recepção: abre overlay e pede stream no effect. */
  const openLiveCamera = useCallback(() => {
    if (!openFolderId || !canEdit || uploading) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      const input = cameraRef.current;
      if (input) {
        input.value = '';
        input.click();
      }
      return;
    }
    setIsLiveCameraOpen(true);
  }, [canEdit, openFolderId, uploading]);

  useEffect(() => {
    if (!isLiveCameraOpen) {
      if (liveCameraStreamRef.current) {
        liveCameraStreamRef.current.getTracks().forEach((track) => track.stop());
        liveCameraStreamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const init = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        liveCameraStreamRef.current = stream;
        if (liveCameraVideoRef.current) {
          liveCameraVideoRef.current.srcObject = stream;
          try {
            await liveCameraVideoRef.current.play();
          } catch {
            /* autoplay / playsInline */
          }
        }
      } catch (err) {
        console.error('Erro ao acessar a câmera:', err);
        setIsLiveCameraOpen(false);
        window.alert('Não foi possível abrir a câmera no app. Usando a câmera do sistema.');
        const input = cameraRef.current;
        if (input) {
          input.value = '';
          input.click();
        }
      }
    };
    void init();

    return () => {
      cancelled = true;
      if (liveCameraStreamRef.current) {
        liveCameraStreamRef.current.getTracks().forEach((track) => track.stop());
        liveCameraStreamRef.current = null;
      }
    };
  }, [isLiveCameraOpen]);

  const captureLiveCameraPhoto = useCallback(() => {
    if (liveCameraCapturing) return;
    const video = liveCameraVideoRef.current;
    const canvas = liveCameraCanvasRef.current;
    if (!video || !canvas) return;
    if (video.videoWidth <= 0 || video.videoHeight <= 0) return;

    setLiveCameraCapturing(true);
    setLiveCameraFlash(true);
    window.setTimeout(() => setLiveCameraFlash(false), 120);

    const context = canvas.getContext('2d');
    if (!context) {
      setLiveCameraCapturing(false);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        setLiveCameraCapturing(false);
        if (!blob) return;
        const file = new File([blob], `pasta_${Date.now()}.jpg`, { type: 'image/jpeg' });
        // quiet: não bloqueia o shutter nem desmonta o overlay enquanto sobe.
        void uploadIntoOpenFolderRef.current([file], { quiet: true });
      },
      'image/jpeg',
      0.88
    );
  }, [liveCameraCapturing]);

  useEffect(() => {
    if (!openFolderId && isLiveCameraOpen) stopLiveCamera();
  }, [isLiveCameraOpen, openFolderId, stopLiveCamera]);

  useEffect(() => {
    if (!isLiveCameraOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        stopLiveCamera();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isLiveCameraOpen, stopLiveCamera]);

  const handleDeletePhoto = async (photo: ServiceOrderPhoto) => {
    if (!canEdit) return;
    if (!window.confirm('Excluir esta foto permanentemente?')) return;
    setDeletingPath(photo.path);
    try {
      await deleteServiceOrderPhoto(serviceOrderId, photo.path);
      setPhotos((prev) => prev.filter((p) => p.path !== photo.path));
      await loadFolders();
      await onPhotosChanged?.();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao excluir foto.');
    } finally {
      setDeletingPath(null);
    }
  };

  const startRenamePhoto = (photo: ServiceOrderPhoto) => {
    if (!canEdit) return;
    setRenamingPhotoPath(photo.path);
    setRenamePhotoValue(attachmentEditableBaseName(photo.name));
  };

  const cancelRenamePhoto = () => {
    setRenamingPhotoPath(null);
    setRenamePhotoValue('');
    setRenamingPhotoBusy(false);
  };

  const handleRenamePhoto = async (photo: ServiceOrderPhoto) => {
    const name = renamePhotoValue.trim();
    if (!name || renamingPhotoBusy) return;
    setRenamingPhotoBusy(true);
    try {
      const updated = await renameServiceOrderPhoto(serviceOrderId, photo.path, name);
      setPhotos((prev) =>
        prev.map((p) =>
          p.path === photo.path
            ? { ...p, path: updated.path, name: updated.name, url: updated.url }
            : p
        )
      );
      cancelRenamePhoto();
      await onPhotosChanged?.();
      await loadFolders();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao renomear foto.');
      setRenamingPhotoBusy(false);
    }
  };

  if (loading && folders.length === 0) {
    return (
      <div
        className={`flex items-center justify-center gap-2 py-10 ${
          dense ? 'rounded-xl bg-zinc-50/80 dark:bg-white/[0.03]' : ''
        }`}
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-5 w-5 animate-spin text-[#007AFF]" aria-hidden />
        {dense ? (
          <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
            Carregando pastas…
          </span>
        ) : null}
      </div>
    );
  }

  if (error && folders.length === 0 && !openFolderId) {
    return (
      <div
        className={`rounded-2xl bg-zinc-50/80 px-4 py-6 text-center dark:bg-white/[0.03] ${
          dense ? 'border border-dashed border-zinc-300/90 dark:border-white/[0.12]' : ''
        }`}
        role="alert"
      >
        <p className="text-[13px] font-medium text-zinc-600 dark:text-zinc-300">{error}</p>
        <button
          type="button"
          onClick={() => void loadFolders()}
          className="mt-3 text-[13px] font-semibold text-[#007AFF] transition-opacity hover:opacity-90 active:opacity-80"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const liveCameraOverlay = isLiveCameraOpen ? (
    <ModalPortal manageBackLayer={false} onRequestClose={stopLiveCamera}>
      <div
        className={patioOsSecModalPcClass(
          patioOsPcLayout,
          'fixed inset-0 z-[220] flex flex-col bg-black'
        )}
        data-patio-os-sec-role={patioOsPcLayout ? 'media' : undefined}
        role="dialog"
        aria-modal="true"
        aria-label="Câmera"
      >
        <div className="relative min-h-0 flex-1 bg-black">
          <video
            ref={liveCameraVideoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />
          <canvas ref={liveCameraCanvasRef} className="hidden" />
          {liveCameraFlash ? (
            <div className="pointer-events-none absolute inset-0 bg-white" aria-hidden />
          ) : null}
          <button
            type="button"
            onClick={stopLiveCamera}
            className="absolute right-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
            aria-label="Fechar câmera"
          >
            <X className="h-7 w-7" strokeWidth={1.75} />
          </button>
          {liveCameraUploadCount > 0 ? (
            <div className="absolute left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-[12px] font-semibold text-white">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Salvando…
            </div>
          ) : null}
          <div className="absolute inset-x-0 bottom-0 flex justify-center pb-[max(2rem,calc(env(safe-area-inset-bottom)+1.25rem))] pt-10">
            <button
              type="button"
              onClick={captureLiveCameraPhoto}
              disabled={liveCameraCapturing}
              className="group relative flex h-[76px] w-[76px] items-center justify-center rounded-full disabled:opacity-40"
              aria-label="Capturar foto"
            >
              <span
                aria-hidden
                className="absolute inset-0 rounded-full border-[4px] border-white"
              />
              <span
                aria-hidden
                className="h-[62px] w-[62px] rounded-full bg-white transition-transform duration-100 ease-out group-active:scale-[0.88]"
              />
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  ) : null;

  /* —— Interior da pasta —— */
  if (openFolderId) {
    const photosForGrid = dense ? photos.slice(0, denseVisibleCount) : photos;
    const hasMorePhotos = dense && photos.length > denseVisibleCount;
    return (
      <>
      <div className={`space-y-4${dense ? ' patio-vm-arq-albums' : ''}`}>
        <div className={`flex items-center gap-2${dense ? ' patio-vm-arq-folder-chrome' : ''}`}>
          <button
            type="button"
            onClick={() => setOpenFolderId(null)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100/90 text-[#007AFF] transition-colors hover:bg-zinc-200/90 active:scale-[0.97] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
            aria-label="Voltar às pastas"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.25} />
          </button>
          <div className="min-w-0 flex-1">
            <p className={`${sectionTitleClassName} truncate`}>
              {openFolder?.name || 'Pasta'}
            </p>
            <p className="text-[12px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
              {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
            </p>
          </div>
          {canEdit ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void uploadIntoOpenFolder(e.target.files);
                }}
              />
              <input
                ref={galleryRef}
                type="file"
                accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.heif,.bmp"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void uploadIntoOpenFolder(e.target.files);
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => openLiveCamera()}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#007AFF] text-white transition-[filter,transform] hover:brightness-110 active:scale-[0.97] disabled:opacity-50"
                title="Câmera"
                aria-label="Adicionar pela câmera"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" strokeWidth={2.25} />
                )}
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => galleryRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-100/90 px-3 text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-200/90 active:scale-[0.98] disabled:opacity-50 dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.12]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Galeria
              </button>
            </div>
          ) : null}
        </div>

        {loadingFolder ? (
          <div className="flex items-center justify-center gap-2 py-12" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-[#007AFF]" aria-hidden />
            {dense ? (
              <span className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
                Carregando fotos…
              </span>
            ) : null}
          </div>
        ) : photos.length === 0 ? (
          <div
            className={`flex flex-col items-center justify-center bg-gradient-to-b from-zinc-50 to-zinc-100/60 px-6 text-center dark:from-white/[0.04] dark:to-white/[0.02] ${
              dense ? 'rounded-2xl py-12' : 'rounded-3xl py-14'
            }`}
          >
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-[0_8px_24px_-12px_rgba(0,0,0,0.2)] dark:bg-zinc-900 dark:shadow-none">
              <Images className="h-7 w-7 text-[#007AFF]" strokeWidth={1.75} />
            </div>
            <p className="text-[15px] font-semibold text-zinc-900 dark:text-white">Nenhuma foto nesta pasta</p>
            <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              Adicione fotos da câmera ou da galeria. Elas ficam organizadas neste álbum.
            </p>
          </div>
        ) : (
          <>
          <div
            className={
              dense
                ? 'patio-vm-arq-photo-grid grid grid-cols-3 gap-2 sm:grid-cols-4 md:gap-2.5 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7'
                : 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 md:gap-3'
            }
          >
            {photosForGrid.map((photo, photoIndex) => {
              const label = attachmentDisplayName(photo.name);
              const isDeleting = deletingPath === photo.path;
              const isEditingName = renamingPhotoPath === photo.path;
              const isRenamingThis = isEditingName && renamingPhotoBusy;
              const isHighlighted = highlightedPhotoPath === photo.path;
              return (
                <div
                  key={photo.path}
                  data-os-photo-path={photo.path}
                  draggable={enableDragToChat}
                  onDragStart={(e) => {
                    if (!enableDragToChat) return;
                    const payload = JSON.stringify({
                      path: photo.path,
                      name: photo.name,
                      source: 'arquivos',
                      url: photo.url,
                    });
                    e.dataTransfer.setData(OS_PHOTO_REF_DRAG_MIME, payload);
                    e.dataTransfer.setData('text/plain', photo.name || 'foto');
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  title={enableDragToChat ? 'Arraste para o chat para responder sobre esta foto' : undefined}
                  className={`group flex min-w-0 flex-col gap-1.5${dense ? ' patio-vm-arq-photo-cell' : ''}${
                    enableDragToChat ? ' cursor-grab active:cursor-grabbing' : ''
                  }`}
                >
                  <div
                    className={`relative aspect-square overflow-hidden bg-zinc-100 dark:bg-zinc-900 ${
                      dense ? 'rounded-xl' : 'rounded-2xl'
                    } ${
                      isHighlighted
                        ? 'ring-2 ring-[#007AFF] ring-offset-2 ring-offset-white dark:ring-[#64B5FF] dark:ring-offset-zinc-950'
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPreviewPhoto?.(photos, photoIndex)}
                      className="patio-vm-arq-thumb absolute inset-0 z-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60"
                    >
                      <StorageThumbImg
                        src={photo.url}
                        alt={label}
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                        sizes={
                          dense
                            ? '(min-width:1536px) 12vw, (min-width:1280px) 14vw, (min-width:1024px) 16vw, 22vw'
                            : '(max-width: 640px) 45vw, 180px'
                        }
                        thumbMaxWidth={dense ? 260 : 220}
                        thumbMaxHeight={dense ? 260 : 220}
                        thumbQuality={dense ? 56 : 54}
                        loading={photoIndex < (dense ? 12 : 8) ? 'eager' : 'lazy'}
                        fetchPriority={photoIndex < 4 ? 'high' : 'low'}
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                    </button>
                    {/* Sempre visíveis (toque não tem hover); acima do preview para receber clique */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-1 p-2">
                      {onSharePhoto ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSharePhoto(e, { url: photo.url, name: photo.name });
                          }}
                          className="pointer-events-auto rounded-full bg-black/55 p-1.5 text-white shadow-sm backdrop-blur-sm"
                          title="Compartilhar"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <span />
                      )}
                      {canEdit ? (
                        <div className="pointer-events-auto flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isDeleting || renamingPhotoBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              startRenamePhoto(photo);
                            }}
                            className="rounded-full bg-black/55 p-1.5 text-white shadow-sm backdrop-blur-sm disabled:opacity-50"
                            title="Renomear"
                            aria-label="Renomear foto"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting || renamingPhotoBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeletePhoto(photo);
                            }}
                            className="rounded-full bg-black/55 p-1.5 text-white shadow-sm backdrop-blur-sm disabled:opacity-50"
                            title="Excluir"
                            aria-label="Excluir foto"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {isEditingName ? (
                    <div className="rounded-xl border border-zinc-200/90 bg-white p-1.5 dark:border-white/[0.12] dark:bg-zinc-950">
                      <input
                        type="text"
                        value={renamePhotoValue}
                        onChange={(e) => setRenamePhotoValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleRenamePhoto(photo);
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            cancelRenamePhoto();
                          }
                        }}
                        className="w-full rounded-lg border-0 bg-transparent px-1.5 py-1 text-[12px] font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/35 dark:text-zinc-100"
                        placeholder="Nome da foto"
                        autoFocus
                        disabled={isRenamingThis}
                      />
                      <div className="mt-1 flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={cancelRenamePhoto}
                          disabled={isRenamingThis}
                          className="rounded-lg px-2 py-0.5 text-[11px] font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.08]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={isRenamingThis || !renamePhotoValue.trim()}
                          onClick={() => void handleRenamePhoto(photo)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#007AFF] px-2 py-0.5 text-[11px] font-semibold text-white disabled:opacity-50"
                        >
                          {isRenamingThis ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                          OK
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => startRenamePhoto(photo)}
                      className="truncate px-0.5 text-left text-[11px] font-medium text-zinc-500 transition-colors hover:text-[#007AFF] disabled:hover:text-zinc-500 dark:text-zinc-400 dark:hover:text-[#7ab8ff]"
                      title={canEdit ? `Renomear: ${label}` : label}
                    >
                      {label}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {hasMorePhotos ? (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() =>
                  setDenseVisibleCount((n) => Math.min(photos.length, n + DENSE_PHOTO_BATCH))
                }
                className="inline-flex items-center rounded-full bg-zinc-100/90 px-4 py-2 text-[12px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-200/90 active:scale-[0.98] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.12]"
              >
                Mostrar mais ({photos.length - denseVisibleCount} restante
                {photos.length - denseVisibleCount === 1 ? '' : 's'})
              </button>
            </div>
          ) : null}
          </>
        )}
      </div>
      {liveCameraOverlay}
      </>
    );
  }

  /* —— Grade de álbuns —— */
  return (
    <div className={`space-y-4${dense ? ' patio-vm-arq-albums' : ''}`}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={sectionTitleClassName}>Fotos</p>
          <p className="mt-0.5 text-[12px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
            {folders.length} {folders.length === 1 ? 'pasta' : 'pastas'}
            {totalPhotos > 0 ? ` · ${totalPhotos} ${totalPhotos === 1 ? 'foto' : 'fotos'}` : ''}
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            onClick={() => {
              setCreateOpen(true);
              setNewFolderName('');
              setImportPhotoPaths([]);
            }}
            className="inline-flex shrink-0 items-center rounded-full bg-[#4FA8FF] px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm shadow-blue-500/25 transition-[filter,transform] hover:bg-[#3397F8] active:scale-[0.98]"
          >
            Nova pasta
          </button>
        ) : null}
      </div>

      {folders.length === 0 && !loading ? (
        <div
          className={`flex flex-col items-center justify-center px-6 text-center ${
            dense
              ? 'rounded-2xl border border-dashed border-zinc-300/95 bg-zinc-50/90 py-10 dark:border-white/[0.12] dark:bg-white/[0.04]'
              : 'rounded-3xl bg-gradient-to-b from-zinc-50 to-zinc-100/60 py-12 dark:from-white/[0.04] dark:to-white/[0.02]'
          }`}
        >
          <Images className="mb-2 h-7 w-7 text-[#007AFF]" strokeWidth={1.75} aria-hidden />
          <p className="text-[14px] font-semibold text-zinc-900 dark:text-white">Nenhuma pasta ainda</p>
          <p className="mt-1 max-w-sm text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
            Use + Adicionar acima ou crie uma pasta para organizar as fotos.
          </p>
        </div>
      ) : null}

      <div
        className={
          dense
            ? 'patio-vm-arq-folder-grid grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6'
            : 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4'
        }
      >
        {folders.map((folder) => {
          const busy = busyFolderId === folder.id;
          const menuOpen = folderMenuId === folder.id;
          const isRenaming = renamingId === folder.id;
          return (
            <div
              key={folder.id}
              className={`relative min-w-0${dense ? ' patio-vm-arq-folder-cell' : ''}`}
            >
              {isRenaming ? (
                <div className="rounded-2xl bg-zinc-50 p-3 dark:bg-white/[0.04]">
                  <input
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleRenameFolder(folder.id);
                      }
                      if (e.key === 'Escape') {
                        setRenamingId(null);
                        setRenameValue('');
                      }
                    }}
                    className="w-full rounded-xl bg-white px-3 py-2 text-[13px] font-medium text-zinc-900 outline-none ring-1 ring-zinc-200/80 focus:ring-2 focus:ring-[#007AFF]/35 dark:bg-zinc-900 dark:text-white dark:ring-white/10"
                    autoFocus
                    disabled={busy}
                    maxLength={80}
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(null);
                        setRenameValue('');
                      }}
                      className="rounded-lg px-2.5 py-1 text-[12px] font-semibold text-zinc-500"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={busy || !renameValue.trim()}
                      onClick={() => void handleRenameFolder(folder.id)}
                      className="rounded-lg bg-[#007AFF] px-2.5 py-1 text-[12px] font-semibold text-white disabled:opacity-50"
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setOpenFolderId(folder.id)}
                    className="patio-vm-arq-folder-btn group w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/35 focus-visible:ring-offset-2"
                  >
                    <div
                      className={`overflow-hidden shadow-[0_12px_32px_-18px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-out group-hover:scale-[1.015] group-active:scale-[0.985] dark:shadow-[0_16px_40px_-20px_rgba(0,0,0,0.65)] ${
                        dense ? 'rounded-xl' : 'rounded-2xl'
                      }`}
                    >
                      <FolderCover
                        urls={folder.coverUrls || []}
                        dense={dense}
                        className={dense ? '!rounded-xl' : undefined}
                      />
                    </div>
                    <div className={`mt-2 flex items-start gap-1 ${dense ? 'px-0' : 'px-0.5'}`}>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate font-semibold tracking-tight text-zinc-900 dark:text-white ${
                            dense ? 'text-[13px]' : 'text-[14px]'
                          }`}
                        >
                          {folder.name}
                        </p>
                        <p
                          className={`font-medium tabular-nums text-zinc-500 dark:text-zinc-400 ${
                            dense ? 'text-[11px]' : 'text-[12px]'
                          }`}
                        >
                          {folder.photoCount} {folder.photoCount === 1 ? 'foto' : 'fotos'}
                          {folder.isSystem ? ' · Sistema' : ''}
                        </p>
                      </div>
                    </div>
                  </button>
                  {canEdit && !folder.isSystem && !folder.id.startsWith('__virtual_') ? (
                    <div className="absolute right-1 top-[calc(100%-2.6rem)]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFolderMenuId(menuOpen ? null : folder.id);
                        }}
                        className="rounded-full p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.08] dark:hover:text-zinc-200"
                        aria-label="Opções da pasta"
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <MoreHorizontal className="h-4 w-4" />
                        )}
                      </button>
                      {menuOpen ? (
                        <div className="absolute right-0 z-20 mt-1 min-w-[9.5rem] overflow-hidden rounded-xl bg-white py-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.35)] dark:bg-zinc-900 dark:shadow-[0_20px_48px_-14px_rgba(0,0,0,0.7)]">
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-zinc-800 hover:bg-zinc-50 dark:text-zinc-100 dark:hover:bg-white/[0.06]"
                            onClick={() => {
                              setRenamingId(folder.id);
                              setRenameValue(folder.name);
                              setFolderMenuId(null);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5 text-[#007AFF]" />
                            Renomear
                          </button>
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            onClick={() => void handleDeleteFolder(folder)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Excluir
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          );
        })}
      </div>

      {createOpen ? (
        <div className="fixed inset-0 z-[420] flex items-end justify-center bg-black/35 p-4 backdrop-blur-[2px] sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="patio-new-photo-folder-title"
            className="flex max-h-[min(88vh,640px)] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-[0_24px_80px_-20px_rgba(0,0,0,0.45)] dark:bg-zinc-950"
          >
            <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-5">
              <h3 id="patio-new-photo-folder-title" className="text-[17px] font-semibold tracking-tight text-zinc-900 dark:text-white">
                Nova pasta
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-full bg-zinc-100 p-1.5 text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2 pt-2">
              <p className="mb-3 text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Dê um nome ao álbum. Você pode trazer fotos da Biblioteca para esta pasta.
              </p>
              <input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreateFolder();
                  }
                }}
                placeholder="Diagnóstico"
                maxLength={80}
                autoFocus
                className="w-full rounded-2xl bg-zinc-100 px-4 py-3 text-[15px] font-medium text-zinc-900 outline-none ring-0 placeholder:text-zinc-400 focus:bg-zinc-50 focus:ring-2 focus:ring-[#007AFF]/30 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-zinc-500 dark:focus:bg-white/[0.08]"
              />

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Importar da Biblioteca
                  </p>
                  {libraryPhotos.length > 0 ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={creating || importPhotoPaths.length === libraryPhotos.length}
                        onClick={() => setImportPhotoPaths(libraryPhotos.map((p) => p.path))}
                        className="text-[12px] font-semibold text-[#007AFF] disabled:opacity-40"
                      >
                        Todas
                      </button>
                      <span className="text-zinc-300 dark:text-zinc-600" aria-hidden>
                        ·
                      </span>
                      <button
                        type="button"
                        disabled={creating || importPhotoPaths.length === 0}
                        onClick={() => setImportPhotoPaths([])}
                        className="text-[12px] font-semibold text-zinc-500 disabled:opacity-40 dark:text-zinc-400"
                      >
                        Limpar
                      </button>
                    </div>
                  ) : null}
                </div>
                {loadingLibraryPhotos ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-[#007AFF]" />
                  </div>
                ) : libraryPhotos.length === 0 ? (
                  <p className="rounded-2xl bg-zinc-50 px-3 py-4 text-center text-[13px] text-zinc-500 dark:bg-white/[0.04] dark:text-zinc-400">
                    A Biblioteca ainda não tem fotos para importar.
                  </p>
                ) : (
                  <>
                    <p className="mb-2 text-[12px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                      {importPhotoPaths.length} de {libraryPhotos.length} selecionada
                      {libraryPhotos.length === 1 ? '' : 's'}
                    </p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {libraryPhotos.map((photo) => {
                        const selected = importPhotoPaths.includes(photo.path);
                        const label = attachmentDisplayName(photo.name);
                        return (
                          <button
                            key={photo.path}
                            type="button"
                            disabled={creating}
                            onClick={() => toggleImportPhoto(photo.path)}
                            aria-pressed={selected}
                            title={label}
                            className={`relative overflow-hidden rounded-xl text-left transition active:scale-[0.99] disabled:opacity-55 ${
                              selected
                                ? 'ring-2 ring-[#007AFF] ring-offset-1 ring-offset-white dark:ring-[#7ab8ff] dark:ring-offset-zinc-950'
                                : ''
                            }`}
                          >
                            <StorageThumbImg
                              src={photo.url}
                              alt={label}
                              className="aspect-square h-full w-full object-cover"
                              thumbMaxWidth={160}
                              thumbMaxHeight={160}
                              thumbQuality={52}
                            />
                            <span
                              className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full ${
                                selected
                                  ? 'bg-[#007AFF] text-white'
                                  : 'bg-black/35 text-white/90'
                              }`}
                              aria-hidden
                            >
                              {selected ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="flex shrink-0 justify-end gap-2 border-t border-zinc-100 px-5 py-4 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-full px-4 py-2.5 text-[14px] font-semibold text-zinc-600 dark:text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={creating || !newFolderName.trim()}
                onClick={() => void handleCreateFolder()}
                className="inline-flex items-center gap-2 rounded-full bg-[#007AFF] px-5 py-2.5 text-[14px] font-semibold text-white disabled:opacity-50"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {importPhotoPaths.length > 0
                  ? `Criar com ${importPhotoPaths.length} foto${importPhotoPaths.length === 1 ? '' : 's'}`
                  : 'Criar'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {liveCameraOverlay}
    </div>
  );
}
