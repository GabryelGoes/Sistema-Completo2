import React, { useState } from 'react';
import { ChevronDown, ChevronUp, CloudUpload, HardDrive, Trash2 } from 'lucide-react';
import type { TvMediaItem } from '../../services/apiService';
import { TV_SHORT_VIDEO_MAX_MB, formatTvMediaSize } from '../../services/apiService';
import { DynamicPill } from '../ui/DynamicPill';
import { AnchoredHelp } from '../ui/AnchoredHelp';
import { isLocalVideoMediaUrl, localVideoMediaFileName } from '../../utils/tvLocalVideoAdmin';
import { TV_VIDEO_ACCEPT } from '../../utils/tvMediaFile';

function videoUrlLabel(url: string): string {
  if (isLocalVideoMediaUrl(url)) return localVideoMediaFileName(url);
  try {
    const name = new URL(url).pathname.split('/').pop();
    return name || url;
  } catch {
    return url.length > 48 ? `${url.slice(0, 45)}…` : url;
  }
}

function addVideoToPlaylist(playlist: string[], url: string): string[] {
  const trimmed = url.trim();
  if (!trimmed || playlist.includes(trimmed)) return playlist;
  return [...playlist, trimmed];
}

export interface TvVideoMediaBlockProps {
  playlist: string[];
  onPlaylistChange: (urls: string[]) => void;
  onPickPcVideo: () => void;
  cloudFileInputId: string;
  onCloudFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  uploading: boolean;
  uploadFeedback: { tone: 'error' | 'success'; text: string } | null;
  videos: TvMediaItem[];
  libraryLoading: boolean;
  onDeleteVideo: (item: TvMediaItem) => void;
  deletingId: string | null;
}

export function TvVideoMediaBlock({
  playlist,
  onPlaylistChange,
  onPickPcVideo,
  cloudFileInputId,
  onCloudFileChange,
  uploading,
  uploadFeedback,
  videos,
  libraryLoading,
  onDeleteVideo,
  deletingId,
}: TvVideoMediaBlockProps) {
  const [linkDraft, setLinkDraft] = useState('');

  const removeAt = (index: number) => onPlaylistChange(playlist.filter((_, i) => i !== index));
  const move = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= playlist.length) return;
    const copy = [...playlist];
    [copy[index], copy[next]] = [copy[next], copy[index]];
    onPlaylistChange(copy);
  };

  return (
    <div className="tv-admin-stack tv-admin-stack--tight">
      <div className="tv-admin-card__head">
        <h3 className="tv-admin-card__title tv-admin-card__title--sm">Vídeos deste slide</h3>
        <AnchoredHelp
          label="Como os vídeos entram na TV"
          text="Vários arquivos no mesmo slide alternam a cada volta da TV, entre as páginas do quadro."
        />
      </div>

      {playlist.length > 0 ? (
        <ul className="tv-admin-list">
          {playlist.map((url, index) => (
            <li key={`${url}-${index}`} className="tv-admin-media-row">
              <span className="tv-admin-media-row__index">{index + 1}</span>
              <div className="tv-admin-media-row__body">
                <p className="tv-admin-media-row__title">{videoUrlLabel(url)}</p>
                {isLocalVideoMediaUrl(url) ? (
                  <p className="tv-admin-media-row__meta">Pasta do PC · {localVideoMediaFileName(url)}</p>
                ) : null}
              </div>
              <div className="tv-admin-icon-group">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  className="tv-admin-icon-btn apple-press"
                  title="Subir"
                  aria-label="Subir vídeo"
                >
                  <ChevronUp />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === playlist.length - 1}
                  className="tv-admin-icon-btn apple-press"
                  title="Descer"
                  aria-label="Descer vídeo"
                >
                  <ChevronDown />
                </button>
                <button
                  type="button"
                  onClick={() => removeAt(index)}
                  className="tv-admin-icon-btn tv-admin-icon-btn--danger apple-press"
                  title="Remover"
                  aria-label="Remover vídeo"
                >
                  <Trash2 />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tv-admin-empty">Nenhum vídeo</p>
      )}

      <button
        type="button"
        onClick={onPickPcVideo}
        disabled={uploading}
        className="tv-admin-btn tv-admin-btn--dashed apple-press"
      >
        {uploading ? <DynamicPill /> : <HardDrive />}
        {uploading ? 'Configurando…' : 'Vídeo do computador'}
      </button>

      {uploadFeedback ? (
        <p className={`tv-admin-feedback tv-admin-feedback--${uploadFeedback.tone}`}>{uploadFeedback.text}</p>
      ) : null}

      <details className="tv-admin-disclose">
        <summary>Nuvem · até {TV_SHORT_VIDEO_MAX_MB} MB</summary>
        <div className="tv-admin-stack tv-admin-stack--tight">
          <label
            htmlFor={cloudFileInputId}
            className={`tv-admin-btn tv-admin-btn--dashed apple-press${uploading ? ' is-disabled' : ''}`}
          >
            {uploading ? <DynamicPill /> : <CloudUpload />}
            Enviar para a nuvem
          </label>
          <input
            id={cloudFileInputId}
            type="file"
            accept={TV_VIDEO_ACCEPT}
            className="sr-only"
            disabled={uploading}
            onChange={onCloudFileChange}
          />
          {libraryLoading ? (
            <p className="tv-admin-empty">Carregando…</p>
          ) : videos.length > 0 ? (
            <ul className="tv-admin-list tv-admin-list--scroll">
              {videos.map((v) => (
                <li key={v.id} className="tv-admin-media-row">
                  <button
                    type="button"
                    onClick={() => onPlaylistChange(addVideoToPlaylist(playlist, v.mediaUrl))}
                    className="tv-admin-media-row__add apple-press"
                  >
                    {v.title || v.fileName}
                    <span className="tv-admin-media-row__meta">{formatTvMediaSize(v.sizeBytes)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteVideo(v)}
                    disabled={deletingId === v.id}
                    className="tv-admin-icon-btn tv-admin-icon-btn--danger apple-press"
                    title="Excluir da biblioteca"
                    aria-label="Excluir da biblioteca"
                  >
                    {deletingId === v.id ? <DynamicPill size="compact" /> : <Trash2 />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tv-admin-empty">Biblioteca vazia</p>
          )}
        </div>
      </details>

      <details className="tv-admin-disclose">
        <summary>Link da internet</summary>
        <div className="tv-admin-inline">
          <input
            value={linkDraft}
            onChange={(e) => setLinkDraft(e.target.value)}
            className="tv-admin-input"
            placeholder="https://..."
          />
          <button
            type="button"
            onClick={() => {
              if (!linkDraft.trim()) return;
              onPlaylistChange(addVideoToPlaylist(playlist, linkDraft));
              setLinkDraft('');
            }}
            className="tv-admin-btn tv-admin-btn--primary apple-press"
          >
            Adicionar
          </button>
        </div>
      </details>
    </div>
  );
}
