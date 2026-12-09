const widthControl = document.querySelector('.reading-width');
const tocDetails = document.querySelector('.article-toc details');
// Set the initial mobile state once; subsequent user toggles remain authoritative.
if (tocDetails && window.matchMedia('(max-width:760px)').matches) tocDetails.open = false;

const tocEntries = [...document.querySelectorAll('.article-toc nav a[href^="#"]')]
  .map(link => {
    let id;
    try { id = decodeURIComponent(link.hash.slice(1)); } catch { return null; }
    const heading = document.getElementById(id);
    return heading ? { link, heading } : null;
  }).filter(Boolean);
let tocFrame = 0;
function updateCurrentSection() {
  tocFrame = 0;
  let current = null;
  for (const entry of tocEntries) {
    if (entry.heading.getBoundingClientRect().top <= 100) current = entry;
  }
  for (const entry of tocEntries) {
    if (entry === current) entry.link.setAttribute('aria-current', 'location');
    else entry.link.removeAttribute('aria-current');
  }
}
function scheduleCurrentSection() {
  if (!tocFrame) tocFrame = requestAnimationFrame(updateCurrentSection);
}
if (tocEntries.length) {
  window.addEventListener('scroll', scheduleCurrentSection, { passive: true });
  window.addEventListener('resize', scheduleCurrentSection, { passive: true });
  window.addEventListener('hashchange', scheduleCurrentSection);
  document.fonts.ready.then(scheduleCurrentSection);
  if ('ResizeObserver' in window) {
    const tocObserver = new ResizeObserver(scheduleCurrentSection);
    tocObserver.observe(document.querySelector('.article-body'));
  }
  scheduleCurrentSection();
}

if (widthControl) {
  const buttons = widthControl.querySelectorAll('[data-reading-width]');
  function applyWidth(value) {
    const width = value === 'wide' ? 'wide' : 'standard';
    document.documentElement.dataset.articleWidth = width;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.readingWidth === width)));
  }
  applyWidth(document.documentElement.dataset.articleWidth);
  widthControl.hidden = false;
  buttons.forEach(button => button.addEventListener('click', () => {
    applyWidth(button.dataset.readingWidth);
    try { localStorage.setItem('haowu-article-width', button.dataset.readingWidth); } catch { /* This page still works without storage. */ }
  }));
  window.addEventListener('storage', event => {
    if (event.key === 'haowu-article-width' || event.key === null) applyWidth(event.newValue);
  });
}

// Keep equation markup untouched; add a hint only when its scroll area overflows.
const equations = [...document.querySelectorAll('.article-body .math-display')];
const equationHints = equations.map((equation, index) => {
  const hint = document.createElement('span');
  hint.className = 'math-scroll-hint';
  hint.lang = 'zh-CN';
  hint.textContent = '↔ 横向滚动查看完整公式';
  hint.hidden = true;
  let id = `equation-scroll-hint-${index}`;
  while (document.getElementById(id)) id += '-hint';
  hint.id = id;
  equation.after(hint);
  return { equation, hint, description: equation.getAttribute('aria-describedby') };
});
let equationFrame = 0;
function refreshEquationHints() {
  equationFrame = 0;
  equationHints.forEach(({ equation, hint, description }) => {
    const overflowing = equation.clientWidth > 0 && equation.scrollWidth > equation.clientWidth + 1;
    hint.hidden = !overflowing;
    if (overflowing) equation.setAttribute('aria-describedby', [description, hint.id].filter(Boolean).join(' '));
    else if (description) equation.setAttribute('aria-describedby', description);
    else equation.removeAttribute('aria-describedby');
  });
}
function scheduleEquationHints() {
  if (!equationFrame) equationFrame = requestAnimationFrame(refreshEquationHints);
}
if (equations.length) {
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(scheduleEquationHints);
    equations.forEach(equation => observer.observe(equation));
  }
  window.addEventListener('resize', scheduleEquationHints, { passive: true });
  document.fonts.ready.then(scheduleEquationHints);
  scheduleEquationHints();
}

const progressEl = document.querySelector('.reading-progress');
if (progressEl) {
  let progressFrame = 0;
  function updateProgress() {
    progressFrame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const pct = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
    progressEl.style.setProperty('--read-progress', `${pct.toFixed(1)}%`);
  }
  function scheduleProgress() {
    if (!progressFrame) progressFrame = requestAnimationFrame(updateProgress);
  }
  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress, { passive: true });
  if ('ResizeObserver' in window) {
    const articleBody = document.querySelector('.article-body');
    if (articleBody) new ResizeObserver(scheduleProgress).observe(articleBody);
  }
  updateProgress();
}

async function copyEquationTex(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* Fallback below when Clipboard API is unavailable. */ }
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { /* Ignore copy failure. */ }
  area.remove();
  return copied;
}

equations.forEach(equation => {
  const tex = equation.getAttribute('data-tex');
  if (!tex || equation.parentElement?.classList.contains('math-display-wrap')) return;
  const wrap = document.createElement('div');
  wrap.className = 'math-display-wrap';
  equation.parentNode.insertBefore(wrap, equation);
  wrap.appendChild(equation);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-tex-btn';
  button.textContent = 'Copy TeX';
  button.setAttribute('aria-label', 'Copy original LaTeX formula');
  let timer = 0;
  button.addEventListener('click', async () => {
    const copied = await copyEquationTex(tex.trim());
    if (!copied) return;
    button.classList.add('is-copied');
    button.textContent = 'Copied ✓';
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.classList.remove('is-copied');
      button.textContent = 'Copy TeX';
    }, 1600);
  });
  wrap.appendChild(button);
});
