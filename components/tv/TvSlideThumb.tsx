import React from 'react';
import type { TvSlide } from '../../services/apiService';
import { normalizeMediaPlaylist } from '../../utils/tvSlideVideo';
import { tvPreviewMediaUrl } from '../../utils/tvPreviewMedia';

const TYPE_LABEL: Record<TvSlide['slideType'], string> = {
  notice: 'Aviso',
  alert: 'Alerta',
  image: 'Imagem',
  video: 'Vídeo',
  goal: 'Meta',
};

function youtubeThumb(url: string): string | null {
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  return m ? `https://img.youtube.com/vi/${m[1]}/mqdefault.jpg` : null;
}

export function TvSlideThumb({ slide }: { slide: TvSlide }) {
  const type = slide.slideType;
  const playlist = type === 'video' ? normalizeMediaPlaylist(slide) : [];
  const media = tvPreviewMediaUrl((type === 'video' ? playlist[0] : slide.mediaUrl)?.trim() || '') || '';
  const yt = media ? youtubeThumb(media) : null;
  const isImage = type === 'image' && !!media;
  const isVideoFile = type === 'video' && !!media && !media.toLowerCase().startsWith('local:') && !yt;
  const typeLabel = TYPE_LABEL[type] || 'Slide';
  const caption = String(slide.title || slide.goalLabel || typeLabel).slice(0, 28);

  return (
    <span className={`tv-admin-thumb tv-admin-thumb--${type || 'notice'}`} aria-hidden>
      {isImage ? (
        <img src={media} alt="" />
      ) : yt ? (
        <img src={yt} alt="" />
      ) : isVideoFile ? (
        <video src={media} muted playsInline preload="metadata" />
      ) : (
        <span className="tv-admin-thumb__fallback">
          <span>{typeLabel}</span>
          <strong>{caption}</strong>
        </span>
      )}
    </span>
  );
}
