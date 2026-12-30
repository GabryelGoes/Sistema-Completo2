import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TvMediaObjectFit, TvScope, TvSlideType } from '../../services/apiService';
import { tvLivePreviewSrc } from '../../utils/tvLiveDisplay';
import { TV_PREVIEW_DRAFT_MESSAGE, TV_PREVIEW_PIN_MESSAGE } from '../../utils/tvLivePreviewPage';

/** Resolução de palco da TV: o iframe desenha nela e o preview só reduz o quadro inteiro. */
export const TV_PREVIEW_STAGE_WIDTH = 1920;
export const TV_PREVIEW_STAGE_HEIGHT = 1080;

export type TvPreviewDraft = {
  id: string;
  slideType: TvSlideType;
  title: string;
  body: string;
  mediaUrl: string | null;
  mediaPlaylist?: string[];
  durationSeconds: number;
  goalCurrent: number | null;
  goalTarget: number | null;
  goalLabel: string | null;
  playSound?: boolean;
  goalShowValues?: boolean;
  mediaFullscreen?: boolean;
  mediaObjectFit?: TvMediaObjectFit;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  titleFontSize?: number;
  bodyFontSize?: number;
};

export function TvLivePreview({
  scope,
  active,
  visible = true,
  draft = null,
  pinnedSlide = null,
}: {
  scope: TvScope;
  active: boolean;
  visible?: boolean;
  draft?: TvPreviewDraft | null;
  pinnedSlide?: TvPreviewDraft | null;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef(draft);
  const pinRef = useRef(pinnedSlide);
  const [scale, setScale] = useState(0);
  draftRef.current = draft;
  pinRef.current = pinnedSlide;

  const postToPreview = useCallback((payload: Record<string, unknown>, apply?: (win: Window) => boolean) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      if (apply?.(win)) return;
    } catch {
      /* iframe ainda carregando */
    }
    win.postMessage(payload, window.location.origin);
  }, []);

  const postDraft = useCallback(
    (next: TvPreviewDraft | null) => {
      postToPreview({ type: TV_PREVIEW_DRAFT_MESSAGE, draft: next }, (win) => {
        const previewWin = win as Window & { __rdaTvPreviewDraft?: (draft: TvPreviewDraft | null) => void };
        if (typeof previewWin.__rdaTvPreviewDraft === 'function') {
          previewWin.__rdaTvPreviewDraft(next);
          return true;
        }
        return false;
      });
    },
    [postToPreview]
  );

  const postPin = useCallback(
    (next: TvPreviewDraft | null) => {
      postToPreview({ type: TV_PREVIEW_PIN_MESSAGE, slide: next }, (win) => {
        const previewWin = win as Window & { __rdaTvPreviewPin?: (slide: TvPreviewDraft | null) => void };
        if (typeof previewWin.__rdaTvPreviewPin === 'function') {
          previewWin.__rdaTvPreviewPin(next);
          return true;
        }
        return false;
      });
    },
    [postToPreview]
  );

  const skip = useCallback((dir: 1 | -1) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      const previewWin = win as Window & { __rdaTvPreviewSkip?: (d: number) => void };
      if (typeof previewWin.__rdaTvPreviewSkip === 'function') {
        previewWin.__rdaTvPreviewSkip(dir);
        return;
      }
    } catch {
      /* iframe ainda carregando */
    }
    win.postMessage({ type: 'rda-tv-preview-skip', dir }, window.location.origin);
  }, []);

  useEffect(() => {
    if (!active || !visible) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === 'ArrowLeft') skip(-1);
      if (e.key === 'ArrowRight') skip(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, visible, skip]);

  useEffect(() => {
    if (!active) return;
    postDraft(draft);
  }, [active, draft, postDraft, scope]);

  useEffect(() => {
    if (!active) return;
    postPin(pinnedSlide);
  }, [active, pinnedSlide, postPin, scope]);

  useLayoutEffect(() => {
    if (!active) {
      setScale(0);
      return;
    }
    const el = screenRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width <= 0 || height <= 0) return;
      setScale(Math.min(width / TV_PREVIEW_STAGE_WIDTH, height / TV_PREVIEW_STAGE_HEIGHT));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active, visible]);

  if (!active) return null;

  return (
    <div className="tv-admin-live" hidden={!visible}>
      <div className="tv-admin-live__bar">
        <h2>Preview</h2>
        <div className="tv-admin-live__arrows">
          <button
            type="button"
            className="tv-admin-live__arrow apple-press"
            onClick={() => skip(-1)}
            aria-label="Página anterior da TV"
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            className="tv-admin-live__arrow apple-press"
            onClick={() => skip(1)}
            aria-label="Próxima página da TV"
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div ref={screenRef} className="tv-admin-live__screen" data-tv-board-preview="true">
        <iframe
          ref={iframeRef}
          className="tv-admin-live__frame"
          src={tvLivePreviewSrc(scope)}
          title={scope === 'laboratorio' ? 'TV do Laboratório' : 'TV do Pátio'}
          allow="autoplay; fullscreen"
          width={TV_PREVIEW_STAGE_WIDTH}
          height={TV_PREVIEW_STAGE_HEIGHT}
          onLoad={() => {
            postDraft(draftRef.current);
            postPin(pinRef.current);
          }}
          style={{
            width: TV_PREVIEW_STAGE_WIDTH,
            height: TV_PREVIEW_STAGE_HEIGHT,
            transform: `scale(${scale || 0.0001})`,
            visibility: scale > 0 ? 'visible' : 'hidden',
          }}
        />
      </div>
    </div>
  );
}
