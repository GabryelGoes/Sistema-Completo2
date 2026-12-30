import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TvScope } from '../../services/apiService';
import { tvLivePreviewSrc } from '../../utils/tvLiveDisplay';

/** Resolução de palco da TV: o iframe desenha nela e o preview só reduz o quadro inteiro. */
export const TV_PREVIEW_STAGE_WIDTH = 1920;
export const TV_PREVIEW_STAGE_HEIGHT = 1080;

export function TvLivePreview({
  scope,
  active,
}: {
  scope: TvScope;
  active: boolean;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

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
    if (!active) return;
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
  }, [active, skip]);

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
  }, [active]);

  if (!active) return null;

  return (
    <div className="tv-admin-live">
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
          key={scope}
          ref={iframeRef}
          className="tv-admin-live__frame"
          src={tvLivePreviewSrc(scope)}
          title={scope === 'laboratorio' ? 'TV do Laboratório' : 'TV do Pátio'}
          allow="autoplay; fullscreen"
          width={TV_PREVIEW_STAGE_WIDTH}
          height={TV_PREVIEW_STAGE_HEIGHT}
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
