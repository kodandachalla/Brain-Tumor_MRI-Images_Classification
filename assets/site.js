const samples = document.querySelectorAll('figcaption button');
const sample = document.querySelector('#sample');
// Coordinates in the original sample grid from ML_Project_2.
const positions = [[1053,59],[12,443],[1053,1210],[12,827]];
samples.forEach((button, i) => button.onclick = () => {
  samples.forEach(item => item.setAttribute('aria-pressed', item === button));
  sample.setAttribute('viewBox', positions[i].join(' ') + ' 324 324');
  sample.setAttribute('aria-label', button.textContent + ' sample MRI');
  document.querySelector('.tr').textContent = '0' + (i + 1) + ' / 04';

});

"use strict";
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const icon = name => '<svg class="glyph" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const menu = $('.menu');
function toggleMenu(show) {
  $('#nav').classList.toggle('open', show);
  menu.setAttribute('aria-expanded', show);
  menu.innerHTML = icon(show ? 'close' : 'menu');
}
menu.onclick = () => toggleMenu(!$('#nav').classList.contains('open'));
document.addEventListener('click', event => {
  if (!event.composedPath().includes(menu) && $('#nav').classList.contains('open')) toggleMenu(false);
});
const sections = all('nav a').map(link => [link, $(link.hash)]);
function highlightSection() {
  const active = sections.filter(([,section]) => section.getBoundingClientRect().top <= 115).pop();
  sections.forEach(([a]) => {
    if (a === active?.[0]) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
addEventListener('scroll', highlightSection, {passive:true});
highlightSection();


const docs = {
  report: {name:'Project report', path:'Readme/Brain_Tumor_ML_Project_Report.pdf', count:24,
    chapters:[[1,'Cover'],[2,'Contents'],[4,'Introduction'],[6,'Data exploration'],[8,'Classical ML'],[10,'Tuning'],[13,'CNN'],[15,'Grad-CAM'],[18,'ResNet50'],[20,'LIME'],[22,'LIME vs Grad-CAM'],[23,'Results'],[24,'Summary']]},
  slides: {name:'Presentation', path:'assets/presentation.pdf', count:24,
    chapters:[[1,'Overview'],[3,'Agenda'],[4,'Problem'],[5,'Preprocessing'],[6,'Classical ML'],[7,'CNN'],[8,'Grad-CAM'],[9,'ResNet50'],[10,'LIME'],[11,'Results'],[13,'Appendix'],[16,'HOG'],[18,'Model tuning'],[20,'Learning curves'],[21,'Grad-CAM examples'],[22,'LIME examples'],[24,'Conclusions']]}
};
const reader = $('#reader'), paper = $('#paper'), outline = $('#outline');
const compact = matchMedia('(max-width:810px)');
let current, page, zoom, native = false, resizeTimer;
function contents(show) {
  outline.hidden = !show;
  $('#toc').setAttribute('aria-expanded',show);
}
contents(!compact.matches);
compact.addEventListener('change', () => contents(!compact.matches));
$('#toc').onclick = () => contents(outline.hidden);
paper.onclick = () => {if (compact.matches) contents(false);};

function toolbar() {
  $('#page').max = current.count;
  $('#page').value = page;
  $('#total').textContent = '/ ' + current.count;
  $('#prev').disabled = page === 1;
  $('#next').disabled = page === current.count;
  $('#scale').textContent = Math.round(zoom * 100) + '%';
  $('#smaller').disabled = zoom <= 0.5;
  $('#bigger').disabled = zoom >= 3;
  const active = current.chapters.filter(([p]) => p <= page).pop()[0];
  for (const b of outline.children) {
    if (Number(b.value) === active) b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  }
  $('#announcement').textContent = current.name + ', page ' + page + ' of ' + current.count;
}
function go(value) {
  page = Math.min(current.count, Math.max(1, Math.trunc(value) || page));
  if (compact.matches) contents(false);
  renderPage();
}
function choose(key) {
  current = docs[key];
  page = 1;
  zoom = 1;
  all('[data-doc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.doc === key));
  $('#filename').textContent = current.name;
  $('#download').href = current.path;
  outline.replaceChildren(...current.chapters.map(([number,label]) => {
    const button = document.createElement('button');
    button.value = number;
    button.textContent = label;
    const span = document.createElement('span');
    span.textContent = number;
    button.append(span);
    button.onclick = () => go(number);
    return button;
  }));
  renderPage();
}

function nativeReader() {
  paper.removeAttribute('aria-busy');
  const frame = document.createElement('iframe');
  frame.title = current.name;
  frame.src = current.path + '#page=' + page + '&zoom=' + Math.round(zoom*100);
  const note = document.createElement('a');
  note.href = current.path;
  note.target = '_blank';
  note.rel = 'noopener';
  note.textContent = 'Open ' + current.name.toLowerCase() + ' in your PDF viewer';
  paper.replaceChildren(frame,note);
  paper.classList.add('native');
}

// Self-hosted pdfjs-dist 5.6.205. Local file URLs cannot fetch sibling PDFs.
let revision = 0, pendingRender;
async function loadPDF(doc) {
  const lib = await import('./pdfjs/pdf.min.js');
  lib.GlobalWorkerOptions.workerSrc = new URL('assets/pdfjs/pdf.worker.min.js', document.baseURI).href;
  return lib.getDocument({url:doc.path, isEvalSupported:false}).promise;
}

async function renderPage() {
  const ticket = ++revision, doc = current;
  pendingRender?.cancel();
  pendingRender = null;
  toolbar();
  $('#original').href = doc.path + '#page=' + page;
  if (native || location.protocol === 'file:') return nativeReader();
  paper.classList.remove('native');
  paper.setAttribute('aria-busy','true');
  try {
    if (!doc.loading) {
      const status = document.createElement('span');
      status.className = 'status';
      status.textContent = 'Loading PDF…';
      paper.replaceChildren(status);
      doc.loading = loadPDF(doc);
    }
    const pdf = await doc.loading;
    if (ticket !== revision) return;
    doc.count = pdf.numPages;
    page = Math.min(page, doc.count);
    toolbar();
    const sheet = await pdf.getPage(page);
    if (ticket !== revision) return;

    const base = sheet.getViewport({scale:1});
    const pad = 2 * parseFloat(getComputedStyle(paper).paddingLeft);
    const fit = Math.min((paper.clientWidth-pad)/base.width, (paper.clientHeight-pad)/base.height);
    const scale = Math.max(.1,fit) * zoom;
    const density = Math.min(2.5, Math.max(1.5,devicePixelRatio), 4096/(scale*Math.max(base.width,base.height)));
    const viewport = sheet.getViewport({scale:scale*density});
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    canvas.style.width = Math.floor(base.width*scale)+'px';
    canvas.style.height = Math.floor(base.height*scale)+'px';
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label', doc.name + ', page ' + page + ' of ' + doc.count);
    pendingRender = sheet.render({canvasContext:canvas.getContext('2d'),viewport});
    await pendingRender.promise;
    if (ticket !== revision) return;
    paper.replaceChildren(canvas);
    paper.scrollTop = 0;
    paper.scrollLeft = Math.max(0,(paper.scrollWidth-paper.clientWidth)/2);
  } catch (error) {
    if (ticket !== revision) return;
    console.warn('PDF.js could not render this page.',error);
    doc.loading = null;
    nativeReader();
  } finally {
    if (ticket === revision) {
      pendingRender = null;
      paper.removeAttribute('aria-busy');
    }
  }
}
$('#native').hidden = location.protocol === 'file:';
$('#native').onclick = () => {
  native = !native;
  $('#native').setAttribute('aria-pressed',native);
  $('#native').textContent = native ? 'Use PDF.js' : 'Embed original PDF';
  renderPage();
};
function expand(on) {
  reader.classList.toggle('big',on);
  const b = $('#fill');
  b.innerHTML = icon(on ? 'close':'expand');
  b.setAttribute('aria-pressed',on);
  b.title = on ? 'Exit expanded view' : 'Expand viewer';
  b.setAttribute('aria-label',b.title);
  if (!on) reader.scrollIntoView({block:'nearest'});
  b.focus({preventScroll:true});
}
$('#fill').onclick = () => expand(!reader.classList.contains('big'));
$('#prev').onclick = () => go(page-1);
$('#next').onclick = () => go(page+1);
$('#page').onchange = e => go(Number(e.target.value));
$('#page').onkeydown = e => {if (e.key === 'Enter') e.target.blur();};
$('#smaller').onclick = () => {zoom = Math.max(.5,zoom-.25);renderPage();};
$('#bigger').onclick = () => {zoom = Math.min(3,zoom+.25);renderPage();};
$('#scale').onclick = () => {zoom = 1;renderPage();};
reader.onkeydown = e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    go(page + (e.key === 'ArrowRight' ? 1 : -1));
  }
  if (e.key === 'Tab' && reader.classList.contains('big')) {
    if (e.shiftKey && (e.target === $('#toc') || e.target === reader)) {e.preventDefault();paper.focus();}
    if (!e.shiftKey && e.target === paper) {e.preventDefault();$('#toc').focus();}
  }
};
all('[data-doc],[data-open]').forEach(b => b.onclick = () => choose(b.dataset.doc || b.dataset.open));
choose('report');
if ('ResizeObserver' in window) new ResizeObserver(() => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(()=> {
    if (!native) renderPage();
  },110);
}).observe(paper);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (reader.classList.contains('big')) expand(false);
    else if ($('#nav').classList.contains('open')) {toggleMenu(false);menu.focus();}
    else if (compact.matches && !outline.hidden) contents(false);
  }
});

all('pre').forEach(pre => {
  const button = document.createElement('button');
  const code = pre.querySelector('code');
  button.className = 'copy';
  button.innerHTML = icon('copy') + ' Copy';
  button.setAttribute('aria-live','polite');
  pre.append(button);
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.innerHTML = icon('check')+' Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Selected';
    }
    setTimeout(()=>button.innerHTML = icon('copy')+' Copy',2000);
  };
});

function followDocumentLink() {
  const key = location.hash.slice(1);
  if (key === 'slides' || key === 'report') {
    choose(key);
    $('#documents').scrollIntoView();
  }
}
addEventListener('hashchange',followDocumentLink);
followDocumentLink();
