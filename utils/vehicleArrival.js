// Called immediately before React switches tabs. Never owns navigation or saving.
let cancelPrevious = () => {};
const DURATION = 680;
const curve = 'cubic-bezier(.31,0,.13,1)';

/** @param {string} id The service order ID returned by the intake API. */
export function startVehicleArrival(id) {
  cancelPrevious();
  let sheet, halo, raf, alarm, stopped = false;
  const root = document.documentElement;
  const events = ['pointerdown','keydown','wheel','resize','pagehide','blur'];
  function onInterrupt(event) {
    // blur em captura também chega de botão/campo. Só a janela perdendo foco cancela.
    if (event.type === 'blur' && event.target !== window) return;
    stop();
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    clearTimeout(alarm);
    sheet?.remove();
    halo?.remove();
    root.removeAttribute('data-rda-arriving');
    events.forEach(e => window.removeEventListener(e,onInterrupt,true));
    document.removeEventListener('visibilitychange',stop);
    cancelPrevious = () => {};
  }
  try {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const source = document.querySelector('[role="tabpanel"][data-rda-tab="reception"]:not([hidden])');
    if (!id || !source || !source.querySelector('.rda-native-reception') ||
        reduced.matches || document.hidden || !Element.prototype.animate ||
        !CSS.escape || !CSS.supports('clip-path','inset(0 round 10px)')) return;
    // zoom do shell/navegador: getBoundingClientRect vem em px visuais; left/top do overlay, não.
    const zoom = (() => {
      const probe = document.createElement('div');
      probe.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:0;visibility:hidden;pointer-events:none;';
      document.body.appendChild(probe);
      const width = probe.getBoundingClientRect().width;
      probe.remove();
      return width > 1 ? width / 100 : 1;
    })();
    const toCss = (rect) => ({
      left: rect.left / zoom, top: rect.top / zoom, width: rect.width / zoom, height: rect.height / zoom,
      right: rect.right / zoom, bottom: rect.bottom / zoom,
    });
    const panelView = source.getBoundingClientRect();
    // No PC a ficha rola no shell, não no painel. O quadro inicial é só o recorte visível.
    const hostView = (source.closest('.desktop-shell-content') || source).getBoundingClientRect();
    const visLeft = Math.max(panelView.left, hostView.left, 0);
    const visTop = Math.max(panelView.top, hostView.top, 0);
    const visRight = Math.min(panelView.right, hostView.right, innerWidth);
    const visBottom = Math.min(panelView.bottom, hostView.bottom, innerHeight);
    const fromView = { left: visLeft, top: visTop, width: visRight - visLeft, height: visBottom - visTop, right: visRight, bottom: visBottom };
    const from = toCss(fromView);
    if (from.width < 430 || from.height < 220) return;
    const selector = '[data-rda-tab="patio"]:not([hidden]) [data-apple-board-card="' + CSS.escape(id) + '"]';
    cancelPrevious = stop;
    const overlay = () => {
      const el = document.createElement('div');
      el.setAttribute('aria-hidden','true');
      el.setAttribute('inert','');
      el.style.cssText = 'position:fixed;pointer-events:none;overflow:hidden;z-index:2147483000;transform-origin:0 0;contain:paint;';
      return el;
    };
    sheet = overlay();
    Object.assign(sheet.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px',
      background: source.closest('.dark') ? '#17171b' : '#fafafa'});
    // Only the reception content, never the navigation, portal, or the entire app.
    const copy = source.cloneNode(true);
    copy.removeAttribute('data-rda-tab');
    copy.removeAttribute('role');
    copy.removeAttribute('id');
    copy.querySelectorAll('script,iframe,video,audio,dialog,[role="dialog"],[data-no-snapshot]').forEach(el=>el.remove());
    copy.querySelectorAll('[id],[name],[autofocus],[form]').forEach(el=>{
      for (const k of ['id','name','autofocus','form']) el.removeAttribute(k);
    });
    copy.querySelectorAll('input,textarea,select,button,a').forEach(el=>el.setAttribute('tabindex','-1'));
    Object.assign(copy.style,{
      position:'absolute',
      left:((panelView.left - fromView.left) / zoom)+'px',
      top:((panelView.top - fromView.top) / zoom)+'px',
      width:(panelView.width / zoom)+'px',
      height:(panelView.height / zoom)+'px',
      animation:'none',
      pointerEvents:'none',
    });
    if (source.closest('.dark')) sheet.classList.add('dark');
    const quiet = document.createElement('style');
    quiet.textContent = '[data-rda-sheet] *{animation:none!important;transition:none!important;pointer-events:none!important}';
    sheet.setAttribute('data-rda-sheet','');
    sheet.append(quiet,copy);
    document.body.appendChild(sheet);
    copy.scrollTop = source.scrollTop;
    const inner = '.rda-native-reception';
    copy.querySelector(inner).scrollTop = source.querySelector(inner).scrollTop;
    root.setAttribute('data-rda-arriving','');
    events.forEach(e=>window.addEventListener(e,onInterrupt,{capture:true,passive:true}));
    document.addEventListener('visibilitychange',stop);
    alarm = setTimeout(stop,1450);
    const started = performance.now();
    let previous, landing, phase = 'waiting';
    function tick() {
      if (stopped) return;
      try {
        if (reduced.matches || document.hidden) return stop();
        const target = document.querySelector(selector);
        const view = target?.getBoundingClientRect();
        const r = view && toCss(view);
        const same = (a,b)=>a && b && ['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<1);
        if (phase === 'moving') {
          if (!same(landing,r)) return stop();
        } else if (performance.now()-started > 190) {
          // No scrolling and no guessed destination for hidden/filtered cards.
          root.removeAttribute('data-rda-arriving');
          sheet.animate([{opacity:1},{opacity:0}],{duration:100,fill:'forwards'}).onfinish = stop;
          return;
        } else if (view && r.width>40 && r.height>32 &&
            view.left>=fromView.left-2 && view.top>=fromView.top-2 && view.right<=Math.min(innerWidth,fromView.right)+2 &&
            view.bottom<=Math.min(innerHeight,fromView.bottom)+2 &&
            [[.12,.15],[.88,.85],[.5,.5]].every(([x,y])=>target.contains(document.elementFromPoint(view.left+view.width*x,view.top+view.height*y)))) {
          // A troca de aba segura o próximo quadro além dos 190 ms. Confirma o
          // mesmo retângulo ainda neste quadro; se o card se mexer, o movimento aborta.
          const again = toCss(target.getBoundingClientRect());
          if (!same(r, again) || (previous && !same(previous, r))) {
            previous = r;
            raf = requestAnimationFrame(tick);
            return;
          }
          landing = again;
          phase = 'moving';
          const scale = Math.max(landing.width/from.width,landing.height/from.height);
          const dx = (from.width-landing.width/scale)/2, dy = (from.height-landing.height/scale)/2;
          const left = landing.left-from.left-dx*scale, top = landing.top-from.top-dy*scale;
          // O quadro aplica zoom no ancestral: o raio computado não é o raio visual do card.
          const layoutRadius = parseFloat(getComputedStyle(target).borderTopLeftRadius)||16;
          const boardScale = target.offsetWidth > 0 ? view.width / target.offsetWidth : 1;
          const radius = (layoutRadius * boardScale) / zoom;
          const opts = {duration:DURATION,easing:curve,fill:'forwards'};
          // Uniform scale plus clipping prevents stretched text and aspect-ratio jumps.
          sheet.animate([{transform:'translate(0px,0px) scale(1)',clipPath:'inset(0px 0px round 0px)'},
            {transform:'translate('+left+'px,'+top+'px) scale('+scale+')',
             clipPath:'inset('+dy+'px '+dx+'px round '+radius/scale+'px)'}],opts);
          copy.animate([{opacity:1},{opacity:1,offset:.22},{opacity:0,offset:.66},{opacity:0}],
            {duration:DURATION,fill:'forwards'});
          sheet.animate([{opacity:1},{opacity:1,offset:.51},{opacity:0}],
            {duration:DURATION,fill:'forwards'}).onfinish=()=>sheet.remove();
          halo=overlay();
          Object.assign(halo.style,{left:landing.left+'px',top:landing.top+'px',width:landing.width+'px',height:landing.height+'px',
            borderRadius:radius+'px',boxShadow:'0 0 0 1.5px #489cff,0 0 18px #368bff38',opacity:'0'});
          document.body.appendChild(halo);
          halo.animate([{opacity:0},{opacity:.86,offset:.34},{opacity:0}],
            {duration:450,delay:555,easing:'ease-in-out'}).onfinish=stop;
        }
        previous=r;
        raf=requestAnimationFrame(tick);
      } catch { stop(); }
    }
    raf=requestAnimationFrame(tick);
  } catch { stop(); }
}
