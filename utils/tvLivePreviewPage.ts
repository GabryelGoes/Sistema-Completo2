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
    if (/\\.hei[cf](?:$|\\?)/i.test(url)) {
      return window.location.origin + '/api/tv/heic-preview?url=' + encodeURIComponent(url);
    }
    return url;
  }

  function rewriteSlideMedia(slide) {
    if (!slide || typeof slide !== 'object') return slide;
    var next = Object.assign({}, slide);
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

  function currentLayoutSlide() {
    if (draftSlide && draftSlide.id) return draftSlide;
    if (pinnedSlide && pinnedSlide.id) return pinnedSlide;
    var root = document.getElementById('root');
    var title = root && root.querySelector('main h2');
    var shown = title ? String(title.textContent || '').trim() : '';
    var slides = Array.isArray(baseSlides) ? baseSlides : [];
    if (shown) {
      for (var i = 0; i < slides.length; i++) {
        var slide = slides[i];
        if (!slide) continue;
        var label = String(slide.title || slide.goalLabel || '').trim();
        if (label && (shown === label || shown === label.toUpperCase())) return slide;
      }
    }
    return null;
  }

  function stageOverflows(stage) {
    if (!stage) return false;
    if (stage.scrollHeight > stage.clientHeight + 1 || stage.scrollWidth > stage.clientWidth + 1) return true;
    var nodes = stage.querySelectorAll('h2, p');
    var bounds = stage.getBoundingClientRect();
    for (var i = 0; i < nodes.length; i++) {
      var rect = nodes[i].getBoundingClientRect();
      if (rect.bottom > bounds.bottom + 1 || rect.right > bounds.right + 1 || rect.top < bounds.top - 1 || rect.left < bounds.left - 1) return true;
      if (nodes[i].scrollWidth > nodes[i].clientWidth + 2) return true;
      if (nodes[i].scrollHeight > nodes[i].clientHeight + 2) return true;
    }
    if (nodes.length >= 2) {
      var a = nodes[0].getBoundingClientRect();
      var b = nodes[1].getBoundingClientRect();
      if (a.bottom > b.top + 1) return true;
    }
    return false;
  }

  function shrinkUntilFits(node, maxPx, minPx, stage) {
    if (!node) return;
    var size = maxPx;
    node.style.fontSize = size + 'px';
    node.style.lineHeight = '1.15';
    node.style.maxWidth = '100%';
    node.style.overflowWrap = 'anywhere';
    node.style.wordBreak = 'break-word';
    node.style.whiteSpace = 'pre-wrap';
    var guard = 0;
    while (guard < 120 && size > minPx && stageOverflows(stage)) {
      size -= 1;
      node.style.fontSize = size + 'px';
      guard += 1;
    }
  }

  function applySlideLayout() {
    var slide = currentLayoutSlide();
    var root = document.getElementById('root');
    if (!root) return;
    var stage = root.querySelector('main') || root;
    var titles = root.querySelectorAll('main h2');
    var bodies = root.querySelectorAll('main p');
    var align = (slide && slide.textAlign) || 'center';
    var titleSize = (slide && Number(slide.titleFontSize)) || 72;
    var bodySize = (slide && Number(slide.bodyFontSize)) || 30;
    var justify = align === 'justify' ? 'justify' : align;
    var title = null;
    var body = null;
    for (var i = 0; i < titles.length; i++) {
      var candidate = titles[i];
      var box = candidate && candidate.parentElement;
      if (!box || box.querySelector('img') || box.querySelector('video')) continue;
      title = candidate;
      title.style.textAlign = justify;
      title.style.width = '100%';
      title.style.maxWidth = '100%';
      title.style.overflowWrap = 'anywhere';
      title.style.flex = '0 0 auto';
      title.style.minHeight = 'auto';
      title.style.height = 'auto';
      title.style.overflow = 'visible';
      box.style.alignItems = 'stretch';
      box.style.width = '100%';
      box.style.maxWidth = '100%';
      box.style.height = '100%';
      box.style.maxHeight = '100%';
      box.style.minHeight = '0';
      box.style.overflow = 'hidden';
      box.style.paddingLeft = '4vw';
      box.style.paddingRight = '4vw';
      box.style.boxSizing = 'border-box';
      box.style.justifyContent = 'center';
      break;
    }
    for (var j = 0; j < bodies.length; j++) {
      var paragraph = bodies[j];
      var parent = paragraph && paragraph.parentElement;
      if (!parent || parent.querySelector('img')) continue;
      if (!parent.querySelector('h2')) continue;
      body = paragraph;
      body.style.textAlign = justify;
      body.style.width = '100%';
      body.style.maxWidth = '100%';
      body.style.flex = '0 0 auto';
      body.style.minHeight = 'auto';
      body.style.height = 'auto';
      body.style.overflow = 'visible';
      break;
    }
    if (title) title.style.fontSize = titleSize + 'px';
    if (body) body.style.fontSize = bodySize + 'px';
    if (body) shrinkUntilFits(body, bodySize, 12, stage);
    if (title) shrinkUntilFits(title, titleSize, 16, stage);
    if (body && stageOverflows(stage)) shrinkUntilFits(body, parseFloat(body.style.fontSize) || bodySize, 12, stage);
  }

  var layoutTimer = origSetTimeout(function tick() {
    applySlideLayout();
    layoutTimer = origSetTimeout(tick, 250);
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
