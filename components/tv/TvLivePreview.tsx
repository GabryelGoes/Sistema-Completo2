import React, { useCallback, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TvScope } from '../../services/apiService';
import { tvLivePreviewSrc } from '../../utils/tvLiveDisplay';

export function TvLivePreview({
  scope,
  active,
}: {
  scope: TvScope;
  active: boolean;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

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
      <div className="tv-admin-live__screen" data-tv-board-preview="true">
        <iframe
          key={scope}
          ref={iframeRef}
          className="tv-admin-live__frame"
          src={tvLivePreviewSrc(scope)}
          title={scope === 'laboratorio' ? 'TV do Laboratório' : 'TV do Pátio'}
          allow="autoplay; fullscreen"
        />
      </div>
    </div>
  );
}
