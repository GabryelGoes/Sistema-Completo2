/**
 * Abre o diálogo de impressão com HTML (ex.: orçamento) sem depender de pop-up.
 * Evita bloqueio de `window.open` e falhas de timing com `window.onload` na janela nova.
 */
export function printHtmlDocument(htmlFullDocument: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  // Largura real do A4: o documento de orçamento mede a altura renderizada antes de imprimir.
  // Um iframe 0×0 distorce a quebra de linha e a medição.
  iframe.style.cssText =
    'position:fixed;left:-12000px;top:0;width:210mm;height:297mm;border:0;opacity:0;pointer-events:none;background:#fff';
  document.body.appendChild(iframe);

  const idoc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!idoc || !win) {
    iframe.remove();
    return;
  }

  idoc.open();
  idoc.write(htmlFullDocument);
  idoc.close();

  const cleanup = () => {
    try {
      iframe.remove();
    } catch {
      /* ignore */
    }
  };

  const runPrint = () => {
    try {
      win.focus();
      win.print();
    } catch {
      /* ignore */
    } finally {
      setTimeout(cleanup, 750);
    }
  };

  const waitReady = async () => {
    const fonts = idoc.fonts;
    if (fonts?.ready) {
      try {
        await Promise.race([
          fonts.ready,
          new Promise<void>((resolve) => {
            setTimeout(resolve, 1500);
          }),
        ]);
      } catch {
        /* ignore */
      }
    }

    const started = Date.now();
    const pending = win as Window & { __budgetPrintPending?: boolean };
    while (pending.__budgetPrintPending && Date.now() - started < 2500) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 16);
      });
    }

    // Folga curta para o layout estabilizar depois da compactação.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 40);
    });
    runPrint();
  };

  void waitReady();
}
