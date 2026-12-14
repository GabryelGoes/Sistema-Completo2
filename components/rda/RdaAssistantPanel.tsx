import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Send, Sparkles, X, RefreshCw } from 'lucide-react';
import {
  getRdaStatus,
  postRdaChat,
  runRdaManagementScan,
  setRdaIntelligenceEnabled,
  type AuthSession,
  type RdaPendingChatAction,
  type RdaStatusDto,
} from '../../services/apiService';
import { ModalPortal } from '../ui/ModalPortal';
import { resolveIosModalOverlayClass } from '../ui/iosModalStyles';
import { useDesktopShellLayout } from '../ui/DesktopShellContext';

import { DynamicPill } from '../ui/DynamicPill';
type ChatLine = { role: 'user' | 'assistant'; content: string };

type Props = {
  authSession: AuthSession | null;
  contextServiceOrderId?: string | null;
  onProposeOpenOs?: (serviceOrderId: string) => void;
  /** Atalho para o painel de produtividade (Fase 6), fora do cabeçalho. */
  onOpenProductivity?: () => void;
};

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function canSeeAssistant(session: AuthSession | null): boolean {
  if (!session) return false;
  if (session.role === 'admin') return true;
  const p = session.permissions || {};
  return !!(
    p.full_access ||
    p.access_radar_qualidade ||
    p.access_patio ||
    p.access_laboratorio ||
    p.access_home
  );
}

function canManageFlag(session: AuthSession | null): boolean {
  if (!session) return false;
  if (session.role === 'admin') return true;
  return !!session.permissions?.full_access;
}

/**
 * Assistente RDA — conversa real com tools do backend.
 * Voz: Web Speech API preenche o campo de texto para revisão — nunca envia sozinha.
 */
export const RdaAssistantPanel: React.FC<Props> = ({
  authSession,
  contextServiceOrderId,
  onProposeOpenOs,
  onOpenProductivity,
}) => {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<RdaStatusDto | null>(null);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingActions, setPendingActions] = useState<RdaPendingChatAction[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef<SpeechRec | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const isDesktopShell = useDesktopShellLayout();

  useEffect(() => {
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => SpeechRec;
      SpeechRecognition?: new () => SpeechRec;
    };
    setVoiceSupported(Boolean(w.webkitSpeechRecognition || w.SpeechRecognition));
  }, []);

  const visible = canSeeAssistant(authSession);

  const refreshStatus = useCallback(async () => {
    try {
      const s = await getRdaStatus();
      setStatus(s);
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    if (!visible || !open) return;
    void refreshStatus();
  }, [visible, open, refreshStatus]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [open, lines, busy, error]);

  const send = async (opts?: {
    message?: string;
    confirmActionIds?: string[];
    echoUser?: boolean;
  }) => {
    const message = (opts?.message ?? input).trim();
    if ((!message && !(opts?.confirmActionIds || []).length) || busy) return;
    setBusy(true);
    setError(null);
    if (opts?.echoUser !== false && message) {
      setLines((prev) => [...prev, { role: 'user', content: message }]);
    }
    if (!opts?.message) setInput('');
    try {
      const res = await postRdaChat({
        message: message || 'Confirmar',
        conversationId,
        contextServiceOrderId,
        confirmActionIds: opts?.confirmActionIds,
      });
      setConversationId(res.conversationId);
      setLines((prev) => [...prev, { role: 'assistant', content: res.assistantMessage }]);
      setPendingActions(res.pendingActions || []);
      for (const action of res.proposedActions || []) {
        const a = action as { proposedAction?: string; serviceOrderId?: string };
        if (a.proposedAction === 'open_service_order' && a.serviceOrderId && onProposeOpenOs) {
          // abertura de OS só após confirmação da ação pendente correspondente
        }
      }
      void refreshStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha no assistente');
    } finally {
      setBusy(false);
    }
  };

  const confirmPending = () => {
    if (!pendingActions.length || busy) return;
    const ids = pendingActions.map((a) => a.id);
    setPendingActions([]);
    void send({
      message: 'Confirmar',
      confirmActionIds: ids,
      echoUser: true,
    });
  };

  const cancelPending = () => {
    setPendingActions([]);
    setLines((prev) => [
      ...prev,
      { role: 'assistant', content: 'Ok — ação cancelada. Nada foi executado.' },
    ]);
  };

  const stopVoice = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    recognitionRef.current = null;
    setListening(false);
  };

  const startVoice = () => {
    if (listening) {
      stopVoice();
      return;
    }
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => SpeechRec;
      SpeechRecognition?: new () => SpeechRec;
    };
    const SR = w.webkitSpeechRecognition || w.SpeechRecognition;
    if (!SR) {
      setError('Reconhecimento de voz não disponível neste navegador.');
      return;
    }
    // Permissão de microfone (quando o browser expõe getUserMedia).
    if (navigator.mediaDevices?.getUserMedia) {
      void navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          stream.getTracks().forEach((t) => t.stop());
        })
        .catch(() => {
          setError('Permissão de microfone necessária para ditado.');
        });
    }
    const rec = new SR();
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      if (text) setInput((prev) => (prev ? `${prev} ${text}` : text).trim());
      // Não envia automaticamente — o usuário revisa e confirma no campo de texto.
    };
    rec.onerror = (ev) => {
      setListening(false);
      recognitionRef.current = null;
      if (ev?.error === 'not-allowed') {
        setError('Permissão de microfone negada.');
      }
    };
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = rec;
    setListening(true);
    setError(null);
    try {
      rec.start();
    } catch {
      setListening(false);
      setError('Não foi possível iniciar o microfone.');
    }
  };

  if (!visible) return null;
  /** FAB e painel do assistente: exclusivos do PC. */
  if (!isDesktopShell) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-[80] flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-white shadow-lg dark:bg-amber-500 dark:text-zinc-900 md:bottom-6"
        title="Assistente RDA"
        aria-label="Abrir assistente RDA"
      >
        <Sparkles className="h-5 w-5" />
      </button>

      {open ? (
        <ModalPortal forceBody onRequestClose={() => setOpen(false)}>
          <div
            className={resolveIosModalOverlayClass(isDesktopShell, 'z-[90]')}
            onClick={() => setOpen(false)}
            role="presentation"
          >
            <div
              className={`flex w-full min-h-0 flex-col overflow-hidden border-0 bg-white shadow-2xl dark:bg-zinc-900 ${
                isDesktopShell
                  ? 'h-[min(720px,88dvh)] max-h-[min(720px,88dvh)] max-w-lg rounded-[1.75rem]'
                  : 'h-[min(860px,94dvh)] max-h-[min(860px,94dvh)] max-w-lg rounded-[1.75rem]'
              }`}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Assistente RDA Intelligence"
            >
              <header className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
                <div>
                  <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                    RDA Intelligence
                  </h2>
                  <p className="text-[12px] text-zinc-500">
                    {status?.feature.enabled
                      ? status.operational
                        ? 'Operacional'
                        : 'Ativo — configure OpenAI no servidor'
                      : 'Desligado (somente leitura/sugestões quando ativo)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  aria-label="Fechar"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
                {canManageFlag(authSession) ? (
                  <button
                    type="button"
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      status?.feature.enabled
                        ? 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-200'
                        : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100'
                    }`}
                    onClick={async () => {
                      try {
                        await setRdaIntelligenceEnabled(!status?.feature.enabled);
                        await refreshStatus();
                      } catch (e) {
                        setError(e instanceof Error ? e.message : 'Falha ao salvar');
                      }
                    }}
                    title="Também em Ajustes → RDA Intelligence → Ligar / desligar RDA"
                  >
                    {status?.feature.enabled ? 'Desligar (economizar tokens)' : 'Ligar RDA'}
                  </button>
                ) : null}
                {canManageFlag(authSession) || authSession?.permissions?.access_radar_qualidade ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2 py-1 text-[11px] dark:bg-zinc-800"
                    onClick={async () => {
                      try {
                        const r = await runRdaManagementScan();
                        setLines((prev) => [
                          ...prev,
                          {
                            role: 'assistant',
                            content: `Varredura: ${r.alertsCreated} alerta(s) novo(s).`,
                          },
                        ]);
                      } catch (e) {
                        setError(e instanceof Error ? e.message : 'Falha na varredura');
                      }
                    }}
                  >
                    <RefreshCw className="h-3 w-3" /> Scan gestão
                  </button>
                ) : null}
                {typeof onOpenProductivity === 'function' ? (
                  <button
                    type="button"
                    className="rounded-lg bg-zinc-100 px-2 py-1 text-[11px] dark:bg-zinc-800"
                    onClick={() => {
                      setOpen(false);
                      onOpenProductivity();
                    }}
                  >
                    Tarefas
                  </button>
                ) : null}
              </div>

              <div className="rda-chat-messages-shell">
                <div ref={listRef} className="rda-chat-messages-scroll px-4 py-3 custom-scrollbar">
                  <div className="space-y-3">
                    {lines.length === 0 ? (
                      <p className="text-[13px] text-zinc-500">
                        Exemplos: “Quais tarefas estão atrasadas?” · “Crie uma tarefa para o João
                        revisar o estoque amanhã.” · “Resuma as pendências da equipe.”
                      </p>
                    ) : null}
                    {lines.map((l, i) => (
                      <div
                        key={`${l.role}-${i}`}
                        className={`rounded-xl px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                          l.role === 'user'
                            ? 'ml-8 bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-900'
                            : 'mr-4 bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100'
                        }`}
                      >
                        {l.content}
                      </div>
                    ))}
                    {busy ? (
                      <p className="flex items-center gap-2 text-[12px] text-zinc-500">
                        <DynamicPill size="compact" decorative /> Pensando…
                      </p>
                    ) : null}
                    {error ? <p className="text-[12px] text-red-600">{error}</p> : null}
                  </div>
                </div>
              </div>

              {pendingActions.length > 0 ? (
                <div className="shrink-0 space-y-2 border-t border-amber-200 bg-amber-50 px-3 py-2 text-[12px] dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-50">
                  <p className="font-semibold text-amber-950 dark:text-amber-100">
                    Confirmação única
                  </p>
                  <ul className="space-y-1 text-amber-900 dark:text-amber-100/90">
                    {pendingActions.map((a) => (
                      <li key={a.id}>• {a.summary}</li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className="rounded-lg bg-zinc-900 px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40 dark:bg-amber-500 dark:text-zinc-900"
                      onClick={confirmPending}
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="rounded-lg border border-amber-300 px-3 py-1.5 text-[12px] font-semibold text-amber-950 disabled:opacity-40 dark:border-amber-700 dark:text-amber-100"
                      onClick={cancelPending}
                    >
                      Cancelar
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-800/80 dark:text-amber-200/70">
                    Também aceita “Sim”, “Confirmo” ou “Pode fazer” no campo de texto.
                  </p>
                </div>
              ) : null}

              {listening ? (
                <p className="shrink-0 border-t border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                  Ouvindo… a fala só preenche o campo. Revise e envie manualmente.
                </p>
              ) : null}
              <div className="flex shrink-0 items-end gap-2 border-t border-zinc-200 p-3 dark:border-zinc-700">
                {voiceSupported ? (
                  <button
                    type="button"
                    onClick={startVoice}
                    className={`rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                      listening ? 'text-amber-600' : 'text-zinc-500'
                    }`}
                    title={
                      listening
                        ? 'Parar ditado'
                        : 'Ditado por voz (preenche o texto — não envia sozinho)'
                    }
                    aria-label={listening ? 'Parar ditado' : 'Iniciar ditado por voz'}
                    aria-pressed={listening}
                  >
                    <Mic className={`h-5 w-5 ${listening ? 'animate-pulse' : ''}`} />
                  </button>
                ) : null}
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  rows={2}
                  placeholder="Pergunte ao RDA…"
                  className="min-h-[44px] max-h-28 flex-1 resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send({});
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={busy || !input.trim()}
                  onClick={() => void send({})}
                  className="rounded-xl bg-zinc-900 p-2.5 text-white disabled:opacity-40 dark:bg-amber-500 dark:text-zinc-900"
                >
                  {busy ? <DynamicPill /> : <Send className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      ) : null}
    </>
  );
};
