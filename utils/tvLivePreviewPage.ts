/**
 * Preview ao vivo da TV: reaproveita o HTML/JS do painel real
 * (https://patio-view.vercel.app) e injeta o controle de página do admin
 * e o rascunho do slide em criação ou edição.
 */

/** Mensagem do admin para o iframe do preview. Não altera a TV física. */
export const TV_PREVIEW_DRAFT_MESSAGE = 'rda-tv-preview-draft';
export const TV_PREVIEW_PIN_MESSAGE = 'rda-tv-preview-pin';

export const TV_LIVE_DISPLAY_ORIGIN = 'https://patio-view.vercel.app';
export const TV_LIVE_API_ORIGIN = 'https://sistema-rda.com';

export function normalizeTvLivePreviewMode(raw: unknown): 'patio' | 'laboratorio' {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (s === 'laboratorio' || s === 'lab' || s === 'laboratório') return 'laboratorio';
  return 'patio';
}

const PREVIEW_BOOT = `
(function () {
  var API_REMOTE = ${JSON.stringify(TV_LIVE_API_ORIGIN + '/api')};
  var origFetch = window.fetch.bind(window);
  var draftSlide = null;
  var pinnedSlide = null;
  var baseSlides = null;
  var savedBoardSlides = null;

  function isPlaylistUrl(url) {
    return typeof url === 'string' && url.indexOf('/tv/playlist') !== -1;
  }

  function displayUrl(url) {
    if (!url || typeof url !== 'string') return url;
    if (url.indexOf('blob:') === 0 || url.indexOf('data:') === 0 || url.indexOf('/api/tv/heic-preview') !== -1) return url;
    if (/\\.hei[cf](?:$|[?#])/i.test(url)) {
      return window.location.origin + '/api/tv/heic-preview?url=' + encodeURIComponent(url);
    }
    return url;
  }

  var MARKER_RE = /\\[\\[tv_[a-z0-9_]+(?::[^\\]\\n]*)?\\]\\]/gi;

  function stripMarkers(raw) {
    var text = String(raw == null ? '' : raw);
    var prev = '';
    while (prev !== text) {
      prev = text;
      text = text.replace(MARKER_RE, '');
    }
    return text.trim();
  }

  function markerValue(raw, name) {
    var m = String(raw == null ? '' : raw).match(new RegExp('\\\\[\\\\[tv_' + name + ':([^\\\\]]*)\\\\]\\\\]', 'i'));
    return m ? m[1] : null;
  }

  function rewriteSlideMedia(slide) {
    if (!slide || typeof slide !== 'object') return slide;
    var next = Object.assign({}, slide);
    if (typeof next.body === 'string' && next.body.indexOf('[[') !== -1) {
      if (next.textAlign == null && markerValue(next.body, 'text_align')) next.textAlign = markerValue(next.body, 'text_align');
      if (next.titleFontSize == null && markerValue(next.body, 'title_size')) next.titleFontSize = Number(markerValue(next.body, 'title_size'));
      if (next.bodyFontSize == null && markerValue(next.body, 'body_size')) next.bodyFontSize = Number(markerValue(next.body, 'body_size'));
      next.body = stripMarkers(next.body);
    }
    if (next.mediaUrl) next.mediaUrl = displayUrl(next.mediaUrl);
    if (Array.isArray(next.mediaPlaylist)) {
      next.mediaPlaylist = next.mediaPlaylist.map(displayUrl);
    }
    return next;
  }

  function overlaySlide() {
    return draftSlide || pinnedSlide;
  }

  function mergeDraftSlides(slides, draft) {
    var list = Array.isArray(slides) ? slides.slice() : [];
    if (!draft || !draft.id) return list.map(rewriteSlideMedia);
    var pin = draft.slideType !== 'goal';
    var next = [];
    var replaced = false;
    var ready = rewriteSlideMedia(draft);
    for (var i = 0; i < list.length; i++) {
      var slide = rewriteSlideMedia(list[i]);
      if (slide && slide.id === ready.id) {
        next.push(Object.assign({}, slide, ready, { pinImmediate: pin, isActive: true }));
        replaced = true;
      } else if (slide && slide.pinImmediate) {
        next.push(Object.assign({}, slide, { pinImmediate: false }));
      } else {
        next.push(slide);
      }
    }
    if (!replaced) next.push(Object.assign({}, ready, { pinImmediate: pin, isActive: true }));
    return next;
  }

  function rewritePlaylistResponse(url, res) {
    if (!isPlaylistUrl(url) || !res || !res.ok) return Promise.resolve(res);
    return res.clone().json().then(function (data) {
      if (!data || typeof data !== 'object') return res;
      baseSlides = Array.isArray(data.slides) ? data.slides.slice() : [];
      var slides = mergeDraftSlides(baseSlides, overlaySlide());
      var payload = Object.assign({}, data, { slides: slides });
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }).catch(function () {
      return res;
    });
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) ? input.url : '';
    var request;
    if (url.indexOf(API_REMOTE) === 0) {
      var local = window.location.origin + '/api' + url.slice(API_REMOTE.length);
      request = origFetch(local, init).then(function (res) {
        if (res && res.ok) return res;
        return origFetch(window.location.origin + '/api/tv/live-upstream' + url.slice(API_REMOTE.length), init);
      }).catch(function () {
        return origFetch(window.location.origin + '/api/tv/live-upstream' + url.slice(API_REMOTE.length), init);
      });
    } else {
      request = origFetch(input, init);
    }
    return request.then(function (res) {
      return rewritePlaylistResponse(url, res);
    });
  };

  var pending = [];
  var origSetTimeout = window.setTimeout.bind(window);
  var origClearTimeout = window.clearTimeout.bind(window);
  window.setTimeout = function (fn, ms) {
    var args = Array.prototype.slice.call(arguments, 2);
    var id = origSetTimeout(function () {
      pending = pending.filter(function (item) { return item.id !== id; });
      if (typeof fn === 'function') fn.apply(null, args);
    }, ms);
    if (typeof fn === 'function' && typeof ms === 'number' && ms >= 3000 && ms <= 120000) {
      pending.push({ id: id, fn: fn, ms: ms, args: args });
    }
    return id;
  };
  window.clearTimeout = function (id) {
    pending = pending.filter(function (item) { return item.id !== id; });
    return origClearTimeout(id);
  };

  function pageInfo() {
    var text = document.body ? document.body.innerText : '';
    var match = text.match(/PÁGINA\\s+(\\d+)\\s*[-·]\\s*(\\d+)/);
    if (!match) return { page: 1, total: 1 };
    return { page: Number(match[1]) || 1, total: Math.max(1, Number(match[2]) || 1) };
  }

  function fireLatestPageTimer() {
    var item = pending.length ? pending[pending.length - 1] : null;
    if (!item) return false;
    origClearTimeout(item.id);
    pending = pending.filter(function (entry) { return entry.id !== item.id; });
    item.fn.apply(null, item.args);
    return true;
  }

  function reactFiber(node) {
    if (!node) return null;
    var keys = Object.keys(node);
    for (var i = 0; i < keys.length; i++) {
      if (
        keys[i].indexOf('__reactFiber$') === 0 ||
        keys[i].indexOf('__reactInternalInstance$') === 0 ||
        keys[i].indexOf('__reactContainer$') === 0
      ) {
        return node[keys[i]];
      }
    }
    return null;
  }

  function findPageDispatch(currentIndex) {
    var root = document.getElementById('root');
    var fiber = reactFiber(root);
    if (!fiber) return null;
    var found = null;
    function walk(node) {
      if (!node || found) return;
      var hook = node.memoizedState;
      while (hook) {
        if (
          hook.queue &&
          typeof hook.queue.dispatch === 'function' &&
          typeof hook.memoizedState === 'number' &&
          hook.memoizedState === currentIndex
        ) {
          found = hook.queue.dispatch;
          return;
        }
        hook = hook.next;
      }
      walk(node.child);
      walk(node.sibling);
    }
    walk(fiber);
    return found;
  }

  function skip(dir) {
    var info = pageInfo();
    var currentIndex = Math.max(0, info.page - 1);
    if (dir > 0) {
      if (fireLatestPageTimer()) return;
      var nextDispatch = findPageDispatch(currentIndex);
      if (nextDispatch) nextDispatch(function (prev) { return (prev + 1) % info.total; });
      return;
    }
    var prevDispatch = findPageDispatch(currentIndex);
    if (prevDispatch) {
      prevDispatch(function (prev) { return (prev - 1 + info.total) % info.total; });
      return;
    }
    var steps = Math.max(0, info.total - 1);
    var n = 0;
    function step() {
      if (n >= steps) return;
      fireLatestPageTimer();
      n += 1;
      origSetTimeout(step, 40);
    }
    step();
  }

  function findBoardHook() {
    var root = document.getElementById('root');
    var fiber = reactFiber(root);
    if (!fiber) return null;
    var found = null;
    function walk(node) {
      if (!node || found) return;
      var hook = node.memoizedState;
      while (hook) {
        var state = hook.memoizedState;
        if (
          state &&
          typeof state === 'object' &&
          Array.isArray(state.tvSlides) &&
          Array.isArray(state.vehicles) &&
          hook.queue &&
          typeof hook.queue.dispatch === 'function'
        ) {
          found = hook;
          return;
        }
        hook = hook.next;
      }
      walk(node.child);
      walk(node.sibling);
    }
    walk(fiber);
    return found;
  }

  function applyDraftToBoard() {
    var hook = findBoardHook();
    if (!hook || !hook.memoizedState) return false;
    var overlay = overlaySlide();
    if (overlay) {
      if (!savedBoardSlides) savedBoardSlides = (hook.memoizedState.tvSlides || []).slice();
      var base = savedBoardSlides;
      hook.queue.dispatch(function (prev) {
        if (!prev || typeof prev !== 'object') return prev;
        return Object.assign({}, prev, { tvSlides: mergeDraftSlides(base, overlay) });
      });
      return true;
    }
    if (savedBoardSlides) {
      var restore = savedBoardSlides;
      savedBoardSlides = null;
      hook.queue.dispatch(function (prev) {
        if (!prev || typeof prev !== 'object') return prev;
        return Object.assign({}, prev, { tvSlides: restore.slice() });
      });
    }
    return true;
  }

  function scheduleDraftApply(attempt) {
    if (applyDraftToBoard()) return;
    if (attempt >= 40) return;
    origSetTimeout(function () { scheduleDraftApply(attempt + 1); }, 100);
  }

  /** Slide que a TV está mostrando, lido das props atuais do componente React. */
  function renderedSlide(node) {
    var container = reactFiber(document.getElementById('root'));
    var stack = container && container.stateNode && container.stateNode.current ? [container.stateNode.current] : [];
    var found = null;
    while (stack.length) {
      var fiber = stack.pop();
      if (fiber.sibling) stack.push(fiber.sibling);
      var props = fiber.memoizedProps;
      var slide = props && props.slide;
      if (slide && typeof slide === 'object' && slide.id && fiber.child && fiber.child.stateNode === node) {
        found = slide;
        break;
      }
      if (fiber.child) stack.push(fiber.child);
    }
    return found || overlaySlide();
  }

  /** Versões do Patio-View que já aplicam alinhamento e ajuste não são alteradas. */
  function hasNativeLayout(box, title) {
    if (box.hasAttribute('data-tv-text-layout')) return true;
    if (box.hasAttribute('data-rda-preview-layout')) return false;
    return title.style.whiteSpace === 'pre-wrap' || title.style.overflowWrap === 'anywhere';
  }

  function clampSize(value, fallback, min, max) {
    var n = Number(value);
    if (value == null || value === '' || !isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function styleText(node, align, lineHeight) {
    var s = node.style;
    s.textAlign = align;
    s.width = '100%';
    s.maxWidth = '100%';
    s.flex = '0 0 auto';
    s.margin = '0';
    s.overflowWrap = 'anywhere';
    s.wordBreak = 'break-word';
    s.whiteSpace = 'pre-wrap';
    s.lineHeight = lineHeight;
  }

  function fitTextBlock(box, title, body, titleSize, bodySize) {
    function apply(scale) {
      title.style.fontSize = Math.max(8, Math.floor(titleSize * scale * 10) / 10) + 'px';
      if (body) body.style.fontSize = Math.max(8, Math.floor(bodySize * scale * 10) / 10) + 'px';
    }
    function fits() {
      var style = window.getComputedStyle(box);
      var available = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      var gap = body ? parseFloat(style.rowGap) || 0 : 0;
      var used = title.offsetHeight + (body ? body.offsetHeight : 0) + gap;
      return used <= available && title.scrollWidth <= title.clientWidth + 1 && (!body || body.scrollWidth <= body.clientWidth + 1);
    }
    apply(1);
    if (fits()) return;
    var low = 0.1;
    var high = 1;
    for (var i = 0; i < 10; i++) {
      var mid = (low + high) / 2;
      apply(mid);
      if (fits()) low = mid; else high = mid;
    }
    apply(low);
  }

  var fontsReady = false;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { fontsReady = true; applySlideLayout(); });
  }

  /** Só para o Patio-View antigo: o bloco de texto é o filho direto de <main> com um <h2>. */
  function applySlideLayout() {
    var box = document.querySelector('#root main > div');
    if (!box) return;
    var title = null;
    var body = null;
    for (var i = 0; i < box.children.length; i++) {
      var child = box.children[i];
      if (child.tagName === 'H2') title = child;
      else if (child.tagName === 'P') body = child;
      else return;
    }
    if (!title || hasNativeLayout(box, title)) return;
    var slide = renderedSlide(box) || {};
    if (slide.slideType === 'goal' || slide.slideType === 'video') return;
    var align = String(slide.textAlign || 'center').toLowerCase();
    if (['left', 'center', 'right', 'justify'].indexOf(align) === -1) align = 'center';
    var titleSize = clampSize(slide.titleFontSize, 72, 28, 140);
    var bodySize = clampSize(slide.bodyFontSize, 30, 16, 80);
    var key = [align, titleSize, bodySize, title.textContent, body ? body.textContent : '', box.clientWidth, box.clientHeight, fontsReady].join('|');
    if (box.getAttribute('data-rda-preview-layout') === key) return;
    box.setAttribute('data-rda-preview-layout', key);
    var s = box.style;
    s.flex = '1 1 0%';
    s.display = 'flex';
    s.flexDirection = 'column';
    s.alignItems = 'stretch';
    s.justifyContent = 'center';
    s.minHeight = '0';
    s.width = '100%';
    s.boxSizing = 'border-box';
    s.overflow = 'hidden';
    s.padding = '2vh 4vw';
    s.gap = '24px';
    styleText(title, align, '1.15');
    if (body) styleText(body, align, '1.35');
    fitTextBlock(box, title, body, titleSize, bodySize);
    box.setAttribute('data-rda-preview-layout', [align, titleSize, bodySize, title.textContent, body ? body.textContent : '', box.clientWidth, box.clientHeight, fontsReady].join('|'));
  }

  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(applySlideLayout).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }
  origSetTimeout(function tick() {
    applySlideLayout();
    origSetTimeout(tick, 250);
  }, 250);

  window.__rdaTvPreviewSkip = skip;
  window.__rdaTvPreviewDraft = function (draft) {
    draftSlide = draft && draft.id ? draft : null;
    scheduleDraftApply(0);
  };
  window.__rdaTvPreviewPin = function (slide) {
    pinnedSlide = slide && slide.id ? slide : null;
    scheduleDraftApply(0);
  };
  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin) return;
    if (!event.data) return;
    if (event.data.type === 'rda-tv-preview-skip') {
      skip(event.data.dir > 0 ? 1 : -1);
      return;
    }
    if (event.data.type === 'rda-tv-preview-draft') {
      window.__rdaTvPreviewDraft(event.data.draft || null);
    }
    if (event.data.type === 'rda-tv-preview-pin') {
      window.__rdaTvPreviewPin(event.data.slide || null);
    }
  });
})();
`;

const PREVIEW_VIEWPORT =
  '<meta name="viewport" content="width=1920, height=1080, initial-scale=1.0" />';

export function rewriteTvLivePreviewHtml(sourceHtml: string): string {
  let rewritten = sourceHtml.replace(
    /\b(href|src)="\/(?!\/)/g,
    `$1="${TV_LIVE_DISPLAY_ORIGIN}/`
  );
  if (/<meta\s+name=["']viewport["'][^>]*>/i.test(rewritten)) {
    rewritten = rewritten.replace(/<meta\s+name=["']viewport["'][^>]*>/i, PREVIEW_VIEWPORT);
  } else if (rewritten.includes('<head>')) {
    rewritten = rewritten.replace('<head>', () => `<head>${PREVIEW_VIEWPORT}`);
  }
  const boot = `<script>${PREVIEW_BOOT}</script>`;
  if (rewritten.includes('<head>')) {
    // Função evita que `$` do script seja tratado como padrão de String.replace.
    return rewritten.replace('<head>', () => `<head>${boot}`);
  }
  return `${boot}${rewritten}`;
}

export function tvLivePreviewFallbackHtml(mode: 'patio' | 'laboratorio'): string {
  const src = `${TV_LIVE_DISPLAY_ORIGIN}/?mode=${mode}`;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1920, height=1080, initial-scale=1.0" />
  <title>Preview da TV</title>
  <style>html,body,iframe{margin:0;width:100%;height:100%;border:0;background:#000}</style>
</head>
<body>
  <iframe src="${src}" title="TV" allow="autoplay; fullscreen"></iframe>
</body>
</html>`;
}
