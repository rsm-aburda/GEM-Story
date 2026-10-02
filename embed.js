/*
 * GEM Sticker button for GIA Report Check.
 *
 *   <script src="https://rsm-aburda.github.io/GEM-Story/embed.js" defer></script>
 *   <div data-gem-sticker="6495581397"></div>
 *
 * Report Check renders the element with the report being viewed. It becomes a
 * button (or, if it already has content, is wired up as-is). Clicking opens the
 * compact GEM Sticker widget for that report in an overlay, where the viewer
 * can customize, copy or share it.
 * Optional: data-gem-theme="light" for a light button.
 */
(function () {
  if (window.__gemStickerEmbed) return;
  window.__gemStickerEmbed = true;

  // Resolve the app URL from wherever this script was served
  var me = document.currentScript || document.querySelector('script[src*="embed.js"]');
  var BASE = me ? me.src.replace(/embed\.js(\?.*)?$/, '') : './';

  var css = '' +
    '.gems-btn{display:inline-flex;align-items:center;gap:10px;padding:11px 18px 11px 14px;border-radius:10px;' +
    'font:700 11px/1 Georgia,serif;letter-spacing:1.8px;text-transform:uppercase;cursor:pointer;' +
    'background:transparent;color:#1a1a1a;border:1.5px solid #C9A24B;transition:transform .15s,border-color .2s,box-shadow .2s}' +
    '.gems-btn:hover{border-color:#B08A36;box-shadow:0 6px 20px rgba(201,162,75,.18);transform:translateY(-1px)}' +
    '.gems-btn.light{background:#F7F2E9;color:#7a5c12;border-color:rgba(122,92,18,.4)}' +
    '.gems-btn svg{width:16px;height:16px;flex-shrink:0;color:#C9A24B}' +
    '.gems-btn small{display:block;font:italic 400 9px/1.2 Georgia,serif;letter-spacing:.5px;text-transform:none;opacity:.7;margin-top:3px}' +
    '.gems-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(8,6,4,.62);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);' +
    'display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity .25s}' +
    '.gems-ov.open{opacity:1}' +
    '.gems-box{position:relative;width:100%;max-width:440px;height:min(680px,calc(100vh - 32px));border-radius:18px;overflow:hidden;' +
    'background:#17130D;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px #4A3D22;transform:translateY(14px) scale(.98);transition:transform .35s cubic-bezier(.22,1,.36,1)}' +
    '.gems-ov.open .gems-box{transform:none}' +
    '.gems-box iframe{width:100%;height:100%;border:0;display:block}' +
    '.gems-x{position:absolute;top:10px;right:10px;z-index:2;width:30px;height:30px;border-radius:50%;border:1px solid #4A3D22;' +
    'background:rgba(23,19,13,.9);color:#9A8F79;font:18px/1 Georgia,serif;cursor:pointer}' +
    '.gems-x:hover{color:#C9A24B;border-color:#C9A24B}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var GEM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' +
    '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3l3 18M15 3l-3 18"/></svg>';

  function open(report) {
    var ov = document.createElement('div');
    ov.className = 'gems-ov';
    ov.innerHTML = '<div class="gems-box" role="dialog" aria-label="GEM Sticker">' +
      '<button class="gems-x" aria-label="Close">&times;</button>' +
      '<iframe allow="clipboard-write; web-share" title="GEM Sticker" src="' +
      BASE + 'sticker.html?embed=1&report=' + encodeURIComponent(report) + '"></iframe></div>';

    function close() {
      ov.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { ov.remove(); }, 250);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }

    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.querySelector('.gems-x').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add('open'); });
  }

  function mount(el) {
    if (el.__gems) return;
    el.__gems = true;
    var report = el.getAttribute('data-gem-sticker');
    var target = el;
    if (!el.children.length && !el.textContent.trim()) {
      target = document.createElement('button');
      target.type = 'button';
      target.className = 'gems-btn' + (el.getAttribute('data-gem-theme') === 'light' ? ' light' : '');
      target.innerHTML = GEM + '<span>GEM Sticker<small>Share this stone&rsquo;s GIA report</small></span>';
      el.appendChild(target);
    }
    target.addEventListener('click', function (e) { e.preventDefault(); open(report); });
  }

  function scan() { Array.prototype.forEach.call(document.querySelectorAll('[data-gem-sticker]'), mount); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();

  window.GEMSticker = { open: open, scan: scan };
})();
