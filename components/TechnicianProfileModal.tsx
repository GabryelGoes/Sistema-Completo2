import React, { useState, useRef, useEffect } from 'react';
import { X, Camera, Check } from 'lucide-react';
import { iosModalShell, iosModalClose, iosInput, resolveIosModalOverlayClass, PROFILE_PHOTO_EDITOR_Z } from './ui/iosModalStyles';
import { ModalPortal } from './ui/ModalPortal';
import { useDesktopShellLayout } from './ui/DesktopShellContext';
import { IosModalHeader } from './ui/IosModalHeader';
import { getWorkshopTechnicians, updateWorkshopTechnician, uploadWorkshopTechnicianPhoto } from '../services/apiService';
import { TechnicianPhotoEditorModal } from './TechnicianPhotoEditorModal';
import { useRegisterModalOpen } from './ui/ModalLayerContext';
import { isSelectableProfilePhoto } from '../utils/profilePhotoFile';
import { ajustesPcChildClass } from './ajustes/AjustesPcLayoutContext';

import { DynamicPill } from './ui/DynamicPill';
function capitalizeFirst(str: string): string {
  if (!str || !str.trim()) return str;
  return str.trim().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

interface TechnicianProfileModalProps {
  isOpen: boolean;
  technicianId: string;
  initialName: string;
  initialPhotoUrl: string | null;
  onClose: () => void;
  onSaved: (newName: string) => void;
}

export const TechnicianProfileModal: React.FC<TechnicianProfileModalProps> = ({
  isOpen,
  technicianId,
  initialName,
  initialPhotoUrl,
  onClose,
  onSaved,
}) => {
  const isDesktopShell = useDesktopShellLayout();
  const [name, setName] = useState(initialName);
  const [photoUrl, setPhotoUrl] = useState<string | null>(initialPhotoUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoEditorFile, setPhotoEditorFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen || !technicianId) return;
    setName(initialName);
    setPhotoUrl(initialPhotoUrl);
    getWorkshopTechnicians()
      .then((list) => {
        const t = list.find((x) => x.id === technicianId);
        if (t) {
          setName(t.name);
          setPhotoUrl(t.photo_url ?? null);
        }
      })
      .catch(() => {});
  }, [isOpen, technicianId, initialName, initialPhotoUrl]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const trimmedName = name.trim();
      if (!trimmedName) {
        setError('Informe o nome.');
        setSaving(false);
        return;
      }
      await updateWorkshopTechnician(technicianId, { name: trimmedName });
      onSaved(capitalizeFirst(trimmedName));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoSelect = () => fileInputRef.current?.click();

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!isSelectableProfilePhoto(file)) {
      setError('Selecione uma imagem (JPG ou PNG).');
      return;
    }
    setError(null);
    setPhotoEditorFile(file);
  };

  const handlePhotoEditorSave = async (blob: Blob) => {
    setPhotoEditorFile(null);
    setSaving(true);
    setError(null);
    const previewUrl = URL.createObjectURL(blob);
    setPhotoUrl(previewUrl);
    try {
      const file = new File([blob], 'foto.jpg', { type: 'image/jpeg' });
      const updated = await uploadWorkshopTechnicianPhoto(technicianId, file, file.name);
      const nextUrl = typeof updated.photo_url === 'string' ? updated.photo_url.trim() : '';
      if (!nextUrl) throw new Error('O servidor não devolveu a URL da foto.');
      URL.revokeObjectURL(previewUrl);
      setPhotoUrl(nextUrl);
    } catch (e) {
      URL.revokeObjectURL(previewUrl);
      setPhotoUrl(initialPhotoUrl);
      setError(e instanceof Error ? e.message : 'Erro ao enviar foto.');
    } finally {
      setSaving(false);
    }
  };

  useRegisterModalOpen(isOpen);

  if (!isOpen) return null;

  return (
    <ModalPortal>
    <div className={resolveIosModalOverlayClass(isDesktopShell)}>
      <div className={`${iosModalShell} ${ajustesPcChildClass(isDesktopShell)} max-w-md max-h-[94vh]`}>
        <button type="button" onClick={onClose} className={iosModalClose} aria-label="Fechar">
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col min-h-0 flex-1 overflow-hidden">
          <div className="px-6 sm:px-8 pt-8 pb-4 pr-14 shrink-0">
            {isDesktopShell ? (
              <p className="ajustes-pc-child-eyebrow">Ajustes · Conta e equipe</p>
            ) : null}
            <IosModalHeader
              icon={<img src="/icons/perfil-ios.png" alt="" className="h-full w-full min-h-0 object-cover" />}
              title="Meu perfil"
              subtitle="Nome e foto — sem senha/PIN neste perfil"
              gradientClass="from-cyan-500 to-blue-600"
            />
          </div>

        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />

        <TechnicianPhotoEditorModal
          isOpen={!!photoEditorFile}
          imageFile={photoEditorFile}
          technicianName={name}
          onSave={handlePhotoEditorSave}
          onCancel={() => setPhotoEditorFile(null)}
          overlayZIndexClass={PROFILE_PHOTO_EDITOR_Z}
        />

        <form onSubmit={handleSave} className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-8 pb-8 space-y-6">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-sm">
              {error}
            </div>
          )}

          <div className="flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={handlePhotoSelect}
              className="relative w-24 h-24 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 border-2 border-zinc-300 dark:border-zinc-600 flex items-center justify-center hover:opacity-90 transition-opacity"
            >
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt=""
                  className="absolute inset-0 size-full min-h-0 min-w-0 object-cover object-center"
                />
              ) : (
                <Camera className="relative z-[1] w-10 h-10 text-zinc-500 dark:text-zinc-400" />
              )}
            </button>
            <span className="text-[12px] text-zinc-500 dark:text-zinc-400">Toque para alterar a foto</span>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-2">Nome</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={iosInput}
              placeholder="Seu nome"
            />
          </div>

          <div className={`flex gap-3 ${isDesktopShell ? 'ajustes-pc-child-footer' : ''}`}>
            <button type="button" onClick={onClose} className="flex-1 py-3 rounded-xl bg-zinc-200 dark:bg-white/10 text-zinc-700 dark:text-zinc-300 font-medium">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="flex-1 py-3 rounded-xl bg-violet-500 hover:bg-violet-600 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-2">
              {saving ? <DynamicPill /> : <Check className="w-5 h-5" />}
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
          {isDesktopShell ? (
            <p className="text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
              PIN do Pátio fica em Segurança · Senhas operacionais, não neste perfil.
            </p>
          ) : null}
        </form>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
