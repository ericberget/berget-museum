/*
  BERGET MUSEUM — POST-IT MODE
  Lightweight, dependency-free exhibit annotation layer.
  Include before </body> on pages where you want the feature:
  <script src="berget-postit-mode.js"></script>

  OPTIONAL: Mark stable exhibit containers with data-berget-note-anchor="unique-id"
  so annotations remain attached when the layout changes.

  The notes are stored in localStorage on THIS browser. Export/import JSON allows
  a manual handoff; it does not publish the notes to other devices.
*/
(function () {
  'use strict';
  if (window.BergetPostit) return;
  const KEY = 'berget.museum.postit.notes.v1';
  const CATEGORIES = { memory: 'Memory', question: 'Question', detail: 'Detail' };
  const icons = {
    paper: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10l4 4v14H3V3h4"/><path d="M17 3v4h4"/><path d="M7 12h10M7 16h7"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>',
    download: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg>',
    upload: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17V5m-5 5 5-5 5 5M4 17v4h16v-4"/></svg>',
    pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m16 3 5 5-3 1-3 5-5 1-1 6-3-3 1-6 5-1 1-5z"/></svg>',
  };
  const style = document.createElement('style');
  style.id = 'bmn-styles';
  style.textContent = `
#bmn-root{--bmn-ink:#29332e;--bmn-blue:#203c44;--bmn-gold:#e7c36f;--bmn-cream:#f5f0e6;position:absolute;left:0;top:0;width:100%;height:0;z-index:2147483000;pointer-events:none;font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;line-height:1.4;color:var(--bmn-ink)}
#bmn-root *{box-sizing:border-box}
#bmn-root button,#bmn-root input,#bmn-root select,#bmn-root textarea{font:inherit}
#bmn-root button{cursor:pointer}
.bmn-visible{pointer-events:auto}
.bmn-dock{position:fixed;bottom:24px;right:24px;display:flex;align-items:center;gap:8px;z-index:12;pointer-events:auto;filter:drop-shadow(0 9px 25px rgba(0,0,0,.16))}
.bmn-toggle{display:flex;align-items:center;gap:10px;border:1px solid rgba(255,255,255,.25);background:#223b40;color:#faf7ed;border-radius:100px;padding:13px 18px;font-size:11px!important;font-weight:760!important;letter-spacing:.12em;box-shadow:0 3px 12px #102a2938;transition:background .2s,transform .2s}
.bmn-toggle:hover{background:#31515a;transform:translateY(-2px)}
.bmn-toggle[aria-pressed="true"]{background:#e1b94e;color:#253330;border-color:#e8ca77}
.bmn-counter{min-width:23px;height:23px;padding:0 5px;display:grid;place-items:center;border-radius:50%;background:#f2f0e7;color:#293b3a;font-size:10px;letter-spacing:0;font-weight:800}
.bmn-toggle[aria-pressed="true"] .bmn-counter{background:#253b40;color:#fff}
.bmn-extra{display:none;align-items:center;gap:5px;background:#f3efe5;padding:5px;border-radius:30px;border:1px solid #dad4c6}
.bmn-enabled .bmn-extra{display:flex}
.bmn-action{border:0;background:transparent;color:#29434a;border-radius:50%;height:34px;width:34px;display:grid;place-items:center;transition:background .2s}
.bmn-action:hover{background:#e0d9cb}
.bmn-uses-menu .bmn-dock{display:none}
.bmn-tip{position:fixed;z-index:8;top:auto;bottom:17px;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:9px;background:#fffaf0;color:#2b3838;border:1px solid #ead8aa;box-shadow:0 10px 35px #141c1926;border-radius:100px;padding:12px 16px;font-size:12px;font-weight:650;letter-spacing:.01em;pointer-events:auto;max-width:calc(100vw - 30px);text-align:center}
.bmn-tip span{color:#a8812a;display:inline-flex}
.bmn-enabled .bmn-tip{display:flex}
.bmn-tip-close{border:0;background:transparent;color:#4f5e56;display:grid;place-items:center;margin-left:6px}
.bmn-note-layer{position:absolute;left:0;top:0;width:100%;pointer-events:none;display:none}
.bmn-enabled .bmn-note-layer{display:block}
.bmn-note{width:222px;min-height:155px;max-width:260px;position:absolute;padding:24px 18px 16px;pointer-events:auto;box-shadow:2px 6px 4px #161b1421,5px 16px 30px #12171427;transition:box-shadow .15s;transform:rotate(var(--twist, -1deg));border:1px solid #746e5120;background:#f5df99;color:#3e3528;isolation:isolate;overflow-wrap:anywhere}
.bmn-note:before{content:"";position:absolute;inset:0;pointer-events:none;z-index:-1;opacity:.25;background-image:repeating-linear-gradient(0deg,transparent,transparent 3px,#fff4ce22 4px)}
.bmn-note[data-kind="question"]{background:#cbdce2;color:#273b47}
.bmn-note[data-kind="detail"]{background:#e9c6ae;color:#563c2a}
.bmn-note:hover,.bmn-note:focus-within{box-shadow:4px 10px 9px #111b1428,7px 20px 40px #1217142c;z-index:3}
.bmn-note.touched{box-shadow:4px 15px 27px #111b143d;z-index:4;transform:rotate(0deg)}
.bmn-tape{height:21px;width:69px;position:absolute;top:-8px;left:calc(50% - 35px);background:#fff9eacc;box-shadow:0 1px 4px #78694a26;transform:rotate(-3deg);pointer-events:none;opacity:.9}
.bmn-note-top{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid #6b5f3d36;user-select:none;touch-action:none;cursor:grab}
.bmn-note-top:active{cursor:grabbing}
.bmn-kind{font-size:9px;letter-spacing:.16em;font-weight:820;text-transform:uppercase;opacity:.76}
.bmn-handle{opacity:.45;display:inline-flex;align-items:center}
.bmn-note-text{font-family:'Bradley Hand','Segoe Print','Marker Felt','Comic Sans MS',cursive;font-size:17px;line-height:1.33;white-space:pre-wrap;text-align:left;min-height:40px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:7;overflow:hidden}
.bmn-note-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:15px;padding-top:10px;border-top:1px solid #64553522;color:inherit;opacity:.66;font-size:10px}
.bmn-edit-note{border:0;background:transparent;color:inherit;font-size:10px!important;font-weight:760!important;text-decoration:underline;text-underline-offset:3px;padding:4px;opacity:.85}
.bmn-edit-note:hover{opacity:1}
.bmn-modal-backdrop{position:fixed;inset:0;background:rgba(14,24,24,.63);display:flex;align-items:center;justify-content:center;padding:20px;pointer-events:auto;z-index:20;backdrop-filter:blur(5px)}
.bmn-dialog{width:min(450px,100%);background:#f6f0e4;color:#263834;border-radius:7px;box-shadow:0 22px 90px #060e1155;overflow:hidden;border:1px solid #fff8e2}
.bmn-dialog-head{padding:26px 29px 20px;display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:1px solid #dcd5c6}
.bmn-eyebrow{color:#aa873e;font-size:10px;letter-spacing:.17em;font-weight:800}
.bmn-dialog h2{font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.05;font-weight:400;margin:8px 0 0;letter-spacing:-.03em}
.bmn-x{border:1px solid #dad2c2;border-radius:50%;height:34px;width:34px;background:transparent;color:#374946;display:grid;place-items:center}
.bmn-dialog-body{padding:23px 29px 14px}
.bmn-field{margin:0 0 18px}
.bmn-field label{display:block;color:#516158;font-size:10px;letter-spacing:.11em;text-transform:uppercase;font-weight:820;margin-bottom:9px}
.bmn-field textarea,.bmn-field input,.bmn-field select{outline:none;width:100%;display:block;color:#293833;border:1px solid #d6cdbf;background:#fffdf6;padding:12px 14px;border-radius:3px;font-size:14px;transition:border-color .2s}
.bmn-field textarea:focus,.bmn-field input:focus,.bmn-field select:focus{border-color:#aa8e52;box-shadow:0 0 0 3px #e9d7a260}
.bmn-field textarea{height:148px;resize:vertical;line-height:1.5;font-family:'Bradley Hand','Segoe Print',system-ui,sans-serif;font-size:17px}
.bmn-field-row{display:grid;grid-template-columns:1fr 1fr;gap:15px}
.bmn-privacy{padding:0 29px 16px;color:#75786b;font-size:11px}
.bmn-dialog-foot{border-top:1px solid #dcd5c6;padding:17px 29px;display:flex;align-items:center;gap:10px}
.bmn-primary{background:#26444c;color:white;border:0;padding:12px 19px;border-radius:3px;font-size:12px!important;font-weight:720!important;letter-spacing:.03em}
.bmn-primary:hover{background:#345c63}
.bmn-neutral,.bmn-danger{border:1px solid #d6cdbf;background:transparent;color:#3b514c;padding:11px 13px;border-radius:3px;font-size:12px!important}
.bmn-danger{color:#ad513d;border-color:transparent;padding-left:0}
.bmn-danger:hover{text-decoration:underline}
.bmn-spacer{flex:1}
.bmn-import{position:absolute;display:none}
body.bmn-placement-on{cursor:crosshair!important}
@media(max-width:650px){.bmn-dock{bottom:14px;right:12px;gap:4px}.bmn-toggle{padding:10px 12px;font-size:10px!important}.bmn-tip{top:auto;bottom:12px;padding:9px 12px;font-size:10px}.bmn-note{width:175px;min-height:137px;padding:20px 13px 12px}.bmn-note-text{font-size:15px}.bmn-dialog-head,.bmn-dialog-body,.bmn-dialog-foot{padding-left:20px;padding-right:20px}.bmn-privacy{padding-left:20px;padding-right:20px}}
@media(prefers-reduced-motion:reduce){#bmn-root *,#bmn-root *:before{transition:none!important;animation:none!important}}
`;
  document.head.appendChild(style);

  const root = document.createElement('div'); root.id='bmn-root';
  root.innerHTML = `
  <div class="bmn-note-layer" aria-label="Family notes"></div>
  <div class="bmn-tip"><span>${icons.plus}</span><div>Click an exhibit or image to leave a note</div><button type="button" class="bmn-tip-close" aria-label="Dismiss tip">${icons.close}</button></div>
  <div class="bmn-dock"><div class="bmn-extra"><button type="button" class="bmn-action bmn-export" title="Export notes as JSON" aria-label="Export all notes">${icons.download}</button><button type="button" class="bmn-action bmn-import-btn" title="Import notes from JSON" aria-label="Import notes">${icons.upload}</button></div><button type="button" class="bmn-toggle" aria-pressed="false">${icons.paper}<span class="bmn-toggle-label">POST-IT MODE</span><span class="bmn-counter">0</span></button><input class="bmn-import" type="file" accept="application/json,.json" aria-label="Select notes JSON file" /></div>`;
  document.body.appendChild(root);
  const layer=root.querySelector('.bmn-note-layer'),floatingToggle=root.querySelector('.bmn-toggle'),count=root.querySelector('.bmn-counter');
  const menuToggles=[...document.querySelectorAll('[data-berget-postit-toggle]')];
  const toggleButtons=menuToggles.length?menuToggles:[floatingToggle];
  if(menuToggles.length)root.classList.add('bmn-uses-menu');
  const tip=root.querySelector('.bmn-tip');
  let active=false, modal=null, notes=load();
  let currentPage=pageKey();
  function pageKey(){let raw=location.hash.replace(/^#/, '')||'home',h;try{h=decodeURIComponent(raw);}catch(e){h=raw;}return 'bergetmuseum#' + (h==='ship'?'crossing':h);}
  function load(){try{const parsed=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(parsed)?parsed.filter(n=>n&&typeof n.id==='string'&&typeof n.text==='string').slice(0,2000):[];}catch(e){return []}}
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(notes));}catch(e){console.warn('Berget notes could not be saved. Check browser storage settings.',e)}}
  function currentNotes(){return notes.filter(n=>n.page===currentPage);}
  function setActive(on){
    active=!!on;
    root.classList.toggle('bmn-enabled',active);
    document.body.classList.toggle('bmn-placement-on',active);
    for(const button of toggleButtons){
      button.setAttribute('aria-pressed',String(active));
      button.setAttribute('aria-label',active?'Exit Post-it Mode':'Turn on Post-it Mode');
      const label=button.querySelector('[data-berget-postit-label],.bmn-toggle-label');
      if(label)label.textContent=active?'Exit Post-it Mode':'Post-it Mode';
      const status=button.querySelector('[data-berget-postit-status]');
      if(status)status.textContent=active?'On':'Off';
    }
    document.querySelectorAll('[data-berget-postit-tools]').forEach(el=>{el.hidden=!active;});
    updateCount();render();
    // The original museum has separate desktop and mobile menus.
    const dropdown=document.getElementById('xmenu'),dropdownButton=document.getElementById('xbtn');
    if(dropdown&&!dropdown.hidden){dropdown.hidden=true;dropdownButton?.setAttribute('aria-expanded','false');}
    const mobileMenu=document.getElementById('mnav'),burger=document.getElementById('burger');
    if(mobileMenu&&!mobileMenu.hidden&&burger?.getAttribute('aria-expanded')==='true')burger.click();
  }
  function updateCount(){count.textContent=String(currentNotes().length);}
  function createId(){return 'note-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);}
  function docWidth(){return Math.max(1,document.documentElement.scrollWidth,window.innerWidth);}
  function findAnchor(name){if(!name)return null;return Array.from(document.querySelectorAll('[data-berget-note-anchor]')).find(el=>el.getAttribute('data-berget-note-anchor')===name)||null;}
  function position(n){let left=(Number.isFinite(n.xRatio)?n.xRatio:.5)*docWidth(),top=Number.isFinite(n.y)?n.y:150;const a=findAnchor(n.anchor);if(a){const r=a.getBoundingClientRect();left=window.scrollX+r.left+(Number(n.anchorX)||0)*r.width;top=window.scrollY+r.top+(Number(n.anchorY)||0)*r.height;}return {x:Math.max(5,Math.min(docWidth()-Math.min(222,window.innerWidth*.48)-5,left)),y:Math.max(5,top)};}
  function render(){layer.replaceChildren();updateCount();if(!active)return;const frag=document.createDocumentFragment();for(const n of currentNotes()){
    let el=document.createElement('article');el.className='bmn-note';el.dataset.kind=(n.kind in CATEGORIES)?n.kind:'memory';el.dataset.id=n.id;el.style.setProperty('--twist',((n.id.length%5)-2)*.7+'deg');let p=position(n);el.style.left=p.x+'px';el.style.top=p.y+'px';el.setAttribute('aria-label',CATEGORIES[n.kind]+' note: '+n.text.slice(0,80));
    el.innerHTML=`<div class="bmn-tape"></div><div class="bmn-note-top" title="Drag to move"><span class="bmn-kind"></span><span class="bmn-handle">${icons.pin}</span></div><div class="bmn-note-text"></div><div class="bmn-note-foot"><span class="bmn-author"></span><button type="button" class="bmn-edit-note">Edit note</button></div>`;
    el.querySelector('.bmn-kind').textContent=CATEGORIES[n.kind]||'Memory';el.querySelector('.bmn-note-text').textContent=n.text;
    el.querySelector('.bmn-author').textContent=n.author||'Family note';
    el.querySelector('.bmn-edit-note').addEventListener('click',e=>{e.stopPropagation();openEditor(n,false)});
    el.querySelector('.bmn-note-text').addEventListener('click',e=>{e.stopPropagation();openEditor(n,false)});
    setupDrag(el,n);frag.appendChild(el);
  }layer.appendChild(frag);}
  function setupDrag(el,n){const head=el.querySelector('.bmn-note-top');let drag;
    head.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.stopPropagation();drag={startX:e.clientX,startY:e.clientY,x:parseFloat(el.style.left),y:parseFloat(el.style.top),moved:false};head.setPointerCapture(e.pointerId);el.classList.add('touched');});
    head.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;el.style.left=Math.max(5,Math.min(docWidth()-el.offsetWidth-5,drag.x+dx))+'px';el.style.top=Math.max(5,drag.y+dy)+'px';});
    head.addEventListener('pointerup',e=>{if(!drag)return;if(drag.moved){n.anchor='';n.xRatio=parseFloat(el.style.left)/docWidth();n.y=parseFloat(el.style.top);persist();}else{openEditor(n,false);}drag=null;el.classList.remove('touched')});
    head.addEventListener('pointercancel',()=>{drag=null;el.classList.remove('touched')});
  }
  function openEditor(note,isNew){if(modal)closeEditor();modal=document.createElement('div');modal.className='bmn-modal-backdrop';modal.setAttribute('role','presentation');modal.innerHTML=`
    <section class="bmn-dialog" role="dialog" aria-modal="true" aria-labelledby="bmn-dialog-title">
      <div class="bmn-dialog-head"><div><div class="bmn-eyebrow">BERGET MUSEUM / FAMILY ANNOTATIONS</div><h2 id="bmn-dialog-title">${isNew?'Leave a note':'Edit your note'}</h2></div><button type="button" class="bmn-x" aria-label="Close editor">${icons.close}</button></div>
      <form class="bmn-form"><div class="bmn-dialog-body"><div class="bmn-field"><label for="bmn-note-body">Your note</label><textarea id="bmn-note-body" maxlength="750" required placeholder="I remember… / Who was… / Look closer at…"></textarea></div><div class="bmn-field-row"><div class="bmn-field"><label for="bmn-note-kind">What kind?</label><select id="bmn-note-kind"><option value="memory">A memory</option><option value="question">A question</option><option value="detail">A detail</option></select></div><div class="bmn-field"><label for="bmn-note-author">From</label><input type="text" maxlength="50" id="bmn-note-author" placeholder="Your name (optional)" /></div></div></div><div class="bmn-privacy">Notes are private to this browser until you export or publish them.</div><div class="bmn-dialog-foot">${!isNew?'<button type="button" class="bmn-danger">Delete note</button>':''}<span class="bmn-spacer"></span><button type="button" class="bmn-neutral bmn-cancel">Cancel</button><button type="submit" class="bmn-primary">Save note</button></div></form>
    </section>`;
    root.appendChild(modal);const body=modal.querySelector('textarea'),kind=modal.querySelector('select'),author=modal.querySelector('input');body.value=note.text||'';kind.value=note.kind||'memory';author.value=note.author||'';
    modal.querySelector('.bmn-x').addEventListener('click',closeEditor);modal.querySelector('.bmn-cancel').addEventListener('click',closeEditor);
    modal.addEventListener('pointerdown',e=>{if(e.target===modal)closeEditor()});
    if(!isNew)modal.querySelector('.bmn-danger').addEventListener('click',()=>{if(window.confirm('Delete this family note?')){notes=notes.filter(n=>n.id!==note.id);persist();closeEditor();render();}});
    modal.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const text=body.value.trim();if(!text){body.focus();return;}note.text=text.slice(0,750);note.kind=(kind.value in CATEGORIES)?kind.value:'memory';note.author=author.value.trim().slice(0,50);note.updated=new Date().toISOString();if(isNew)notes.push(note);persist();closeEditor();render();});
    requestAnimationFrame(()=>body.focus());
  }
  function closeEditor(){if(modal){modal.remove();modal=null;}}
  function handlePlacement(e){if(!active||modal||!e.isTrusted)return;if(root.contains(e.target)||e.target.closest('[data-berget-postit-ignore], button, input, textarea, select, label, [contenteditable]'))return;if(e.button!==0)return;
    e.preventDefault();e.stopImmediatePropagation();e.stopPropagation();
    const anchor=e.target.closest('[data-berget-note-anchor]'),r=anchor?.getBoundingClientRect();
    const note={id:createId(),page:currentPage,text:'',kind:'memory',author:'',xRatio:Math.max(0,(e.pageX-25)/docWidth()),y:Math.max(5,e.pageY-22),created:new Date().toISOString()};
    if(anchor&&r){note.anchor=anchor.getAttribute('data-berget-note-anchor');note.anchorX=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));note.anchorY=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));}
    openEditor(note,true);
  }
  function exportNotes(){const blob=new Blob([JSON.stringify({format:'BergetMuseumPostit',version:1,exported:new Date().toISOString(),notes},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='berget-museum-family-notes.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function importNotes(data){if(!data||data.format!=='BergetMuseumPostit'||!Array.isArray(data.notes))throw Error('Not a Berget Museum note export.');let added=0;const ids=new Set(notes.map(n=>n.id));for(const raw of data.notes.slice(0,2000)){if(!raw||typeof raw.text!=='string'||!raw.text.trim())continue;let n={id:typeof raw.id==='string'&&raw.id.length<100?raw.id:createId(),page:typeof raw.page==='string'?raw.page:currentPage,text:raw.text.slice(0,750),kind:raw.kind in CATEGORIES?raw.kind:'memory',author:typeof raw.author==='string'?raw.author.slice(0,50):'',xRatio:Number.isFinite(raw.xRatio)?Math.min(1,Math.max(0,raw.xRatio)):.4,y:Number.isFinite(raw.y)?Math.min(100000,Math.max(0,raw.y)):200,anchor:typeof raw.anchor==='string'?raw.anchor.slice(0,150):'',anchorX:Number.isFinite(raw.anchorX)?raw.anchorX:0,anchorY:Number.isFinite(raw.anchorY)?raw.anchorY:0,created:raw.created||new Date().toISOString()};if(ids.has(n.id))continue;notes.push(n);ids.add(n.id);added++;}persist();render();return added;}
  for(const button of toggleButtons)button.addEventListener('click',()=>setActive(!active));
  for(const button of document.querySelectorAll('[data-berget-postit-export]'))button.addEventListener('click',exportNotes);
  for(const button of document.querySelectorAll('[data-berget-postit-import]'))button.addEventListener('click',()=>root.querySelector('.bmn-import').click());
  root.querySelector('.bmn-tip-close').addEventListener('click',()=>{tip.style.display='none'});
  root.querySelector('.bmn-export').addEventListener('click',exportNotes);
  const uploader=root.querySelector('.bmn-import');root.querySelector('.bmn-import-btn').addEventListener('click',()=>uploader.click());
  uploader.addEventListener('change',async()=>{if(!uploader.files?.[0])return;try{let data=JSON.parse(await uploader.files[0].text());let amount=importNotes(data);window.alert(`Imported ${amount} family note${amount===1?'':'s'}.`)}catch(e){window.alert('Could not import this file. '+e.message)}finally{uploader.value=''}});
  document.addEventListener('click',handlePlacement,true);
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(modal){closeEditor();e.stopPropagation()}else if(active){setActive(false);e.stopPropagation()}});
  window.addEventListener('resize',()=>{if(active)render()});
  window.addEventListener('hashchange',checkPage);window.addEventListener('popstate',checkPage);
  function checkPage(){const next=pageKey();if(next!==currentPage){currentPage=next;render()}}
  window.BergetPostit={enable:()=>setActive(true),disable:()=>setActive(false),toggle:()=>setActive(!active),exportNotes,importNotes,getNotes:()=>notes.map(n=>({...n})),refresh:checkPage};
  setActive(false);
})();
