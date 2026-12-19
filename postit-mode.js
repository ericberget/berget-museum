/*
 * BERGET MUSEUM — EDIT SUGGESTIONS / RECORDED MEMORIES / CURATOR REVIEW
 * Written drafts use localStorage and recorded audio uses IndexedDB.
 * Sending uses Netlify Forms, which receives written notes and short voice files
 * privately in the site's authenticated Forms inbox. Email alerts are configured
 * in Netlify by the site owner. A verified server response marks a note submitted;
 * failed sends retain the draft on this device, ready for a retry.
 * Curator's Desk here is local draft review only. Published museum content is never changed.
 */
(function () {
  'use strict';
  if (window.BergetPostit) return;

  const KEY = 'berget.museum.postit.notes.v1';
  const DB_NAME = 'berget-museum-audio-v1';
  const DB_STORE = 'recordings';
  const MAX_AUDIO_BYTES = 24 * 1024 * 1024;
  const MAX_AUDIO_MS = 3 * 60 * 1000;
  const MAX_SEND_BYTES = 7 * 1024 * 1024; // Netlify Forms caps entire request at 8 MB.
  const KINDS = { memory: 'Memory', question: 'Question', detail: 'Detail' };
  const STATUSES = { pending: 'Needs review', approved: 'Approved', archived: 'Archived' };
  const glyph = {
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 3h14v13l-5 5H5zM14 21v-5h5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>',
    microphone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-5 0h10"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m16 4 4 4L9 19l-5 1 1-5L16 4zm-2 2 4 4"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m16 3 5 5-3 1-3 5-5 1-1 6-3-3 1-6 5-1 1-5z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M7 4.6c0-.7.8-1.1 1.4-.7l11 7.1a1.1 1.1 0 0 1 0 1.8l-11 7.1c-.6.4-1.4 0-1.4-.7z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 17V5m-5 5 5-5 5 5M4 17v4h16v-4"/></svg>',
  };

  const style = document.createElement('style');
  style.id = 'bmn-v2-styles';
  style.textContent = `
#bmn-root{--bm-ink:#263536;--bm-muted:#71776f;--bm-gold:#d8b451;--bm-cream:#f4efe5;--bm-navy:#162f35;position:absolute;top:0;left:0;width:100%;height:0;z-index:2147483000;pointer-events:none;font-family:system-ui,-apple-system,Arial,sans-serif;line-height:1.45;color:var(--bm-ink)}
#bmn-root *{box-sizing:border-box}
#bmn-root button,#bmn-root input,#bmn-root textarea,#bmn-root select{font:inherit}
#bmn-root button{cursor:pointer}
#bmn-root [hidden]{display:none!important}
.bmn-note-layer{position:absolute;top:0;left:0;width:100%;pointer-events:none;display:none}
.bmn-enabled .bmn-note-layer{display:block}
.bmn-note{position:absolute;pointer-events:auto;width:218px;min-height:130px;max-width:260px;padding:21px 17px 13px;background:#f3df9f;border:1px solid #73613b25;color:#443b2d;box-shadow:2px 7px 12px #10150f26,4px 17px 31px #17191823;transform:rotate(var(--twist,-.6deg));overflow-wrap:anywhere;isolation:isolate}
.bmn-note:before{content:"";position:absolute;inset:0;z-index:-1;background-image:repeating-linear-gradient(0deg,#fff2cf18 0 1px,transparent 1px 5px);pointer-events:none}
.bmn-note[data-kind="question"]{background:#d6e0df;color:#273e44}
.bmn-note[data-kind="detail"]{background:#e7c7b1;color:#5b4033}
.bmn-note:focus-within,.bmn-note:hover{box-shadow:3px 8px 14px #10150f44,5px 19px 37px #17191830;z-index:4}
.bmn-note.touched{transform:rotate(0)!important;z-index:5}
.bmn-tape{position:absolute;width:72px;height:17px;left:calc(50% - 36px);top:-7px;background:#fffbedbc;transform:rotate(-3deg);box-shadow:0 1px 3px #0002;pointer-events:none}
.bmn-note-top{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4b4a3a33;padding-bottom:9px;margin-bottom:10px;touch-action:none;cursor:grab;user-select:none}
.bmn-note-top:active{cursor:grabbing}
.bmn-kind{font-size:9px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
.bmn-note-top svg{width:15px;height:15px;opacity:.58}
.bmn-note-text{font-family:'Bradley Hand','Segoe Print','Marker Felt',cursive;font-size:17px;line-height:1.4;white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden;min-height:36px}
.bmn-note-audio-title{font-family:Georgia,serif;font-size:18px;line-height:1.25;margin-bottom:9px}
.bmn-note audio{display:block;width:100%;height:32px;max-width:100%;margin:9px 0 3px}
.bmn-note-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid #4b4a3a22;margin-top:14px;padding-top:10px;font-size:10px;opacity:.8}
.bmn-note-foot button{border:0;background:transparent;color:inherit;text-decoration:underline;text-underline-offset:2px;padding:0;font-weight:650}
.bmn-tip{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);max-width:calc(100vw - 24px);display:none;align-items:center;gap:9px;padding:10px 13px;background:#fbf7ed;color:#30403d;border:1px solid #e3d1a6;border-radius:5px;box-shadow:0 10px 24px #071a1e30;pointer-events:auto;font-size:11px;z-index:11;white-space:normal;text-align:center}
.bmn-enabled .bmn-tip{display:flex}
.bmn-tip svg{width:16px;height:16px}
.bmn-tip button{border:0;background:transparent;display:grid;place-items:center;color:#586a62;padding:2px}
.bmn-dock{position:fixed;right:24px;bottom:24px;pointer-events:auto;display:flex;gap:7px;z-index:10}
.bmn-dock>button{border:1px solid #d9ba6b;background:#d9ba6b;color:#183438;padding:11px 13px;border-radius:4px;font-size:12px;font-weight:700}
.bmn-dock svg{width:14px;height:14px;vertical-align:middle}
.bmn-uses-menu .bmn-dock{display:none}
.bmn-import{display:none}
.bmn-toast{position:fixed;bottom:24px;left:24px;background:#1b373e;border:1px solid #3f5c5c;color:#fff9e8;box-shadow:0 11px 27px #101e213a;border-radius:5px;padding:12px 14px;display:flex;gap:12px;align-items:center;z-index:80;max-width:calc(100vw - 30px);pointer-events:auto;font-size:12px}
.bmn-toast button{color:#f6d478;background:none;border:0;text-decoration:underline;white-space:nowrap;font-weight:700}
.bmn-backdrop,.bmn-admin-backdrop{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(10,19,21,.72);backdrop-filter:blur(6px);padding:18px;pointer-events:auto}
.bmn-dialog{width:min(515px,100%);max-height:min(91dvh,950px);overflow:auto;background:var(--bm-cream);border:1px solid #fdf5e9;border-radius:6px;color:var(--bm-ink);box-shadow:0 20px 70px #06111465}
.bmn-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;padding:24px 27px 17px;border-bottom:1px solid #dcd5c6}
.bmn-eyebrow{font-size:10px;letter-spacing:.17em;text-transform:uppercase;color:#a18448;font-weight:800}
.bmn-dialog h2{font:normal 30px/1.1 Georgia,serif;letter-spacing:-.025em;margin:7px 0 0;color:#233a3e}
.bmn-x{border:1px solid #d0c8b8;color:#2f4547;background:none;border-radius:50%;width:34px;height:34px;flex-shrink:0;display:grid;place-items:center}
.bmn-x svg{width:16px;height:16px}
.bmn-context{background:#ebe4d7;padding:12px 27px;color:#5b655f;font-size:11px;display:flex;gap:8px;align-items:center}
.bmn-context strong{color:#284147}
.bmn-body{padding:22px 27px 12px}
.bmn-mode-choices{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:23px}
.bmn-mode-choices button{display:flex;justify-content:center;align-items:center;gap:9px;border:1px solid #d4cbb8;background:#fcfaf4;color:#53615c;padding:12px 9px;border-radius:3px;font-size:12px;font-weight:740}
.bmn-mode-choices button[aria-pressed="true"]{border-color:#a98c49;background:#efe1bf;color:#283d3f;box-shadow:inset 0 0 0 1px #a98c4944}
.bmn-mode-choices svg{width:17px;height:17px}
.bmn-field{margin-bottom:17px}
.bmn-field label{display:block;color:#5c6c64;font-size:10px;font-weight:800;letter-spacing:.105em;text-transform:uppercase;margin-bottom:7px}
.bmn-field textarea,.bmn-field input,.bmn-field select,.bmn-search,.bmn-filter{display:block;width:100%;outline:none;background:#fffdfa;border:1px solid #d7ccbb;color:#293c3d;padding:11px 12px;border-radius:3px;font-size:13px}
.bmn-field textarea:focus,.bmn-field input:focus,.bmn-field select:focus,.bmn-search:focus,.bmn-filter:focus{border-color:#b79a52;box-shadow:0 0 0 3px #e5c87444}
.bmn-field textarea{height:116px;resize:vertical;line-height:1.5;font:17px/1.55 'Bradley Hand','Segoe Print',system-ui,sans-serif}
.bmn-field-row{display:grid;grid-template-columns:1fr 1fr;gap:15px}
.bmn-record-box{border:1px dashed #baae92;background:#faf7ee;padding:15px;border-radius:4px;margin-bottom:17px}
.bmn-record-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.bmn-record-actions button{border:1px solid #b6a77c;border-radius:3px;background:#263f45;color:white;padding:10px 13px;font-size:12px;font-weight:700}
.bmn-record-actions .bmn-stop{background:#8d493b;border-color:#8d493b}
.bmn-live{display:inline-flex;align-items:center;gap:6px;color:#8d493b;font-size:12px;font-weight:730}
.bmn-live:before{content:"";height:8px;width:8px;border-radius:50%;background:#b83d36;box-shadow:0 0 0 4px #b83d361f}
.bmn-record-help{color:#71796f;font-size:11px;margin:12px 0 0}
.bmn-send-help{padding:0 27px 12px;font-size:11px;line-height:1.5;color:#655d4a}.bmn-send-help[data-error="true"]{color:#9c4936;font-weight:650}.bmn-dialog-foot .bmn-primary:disabled{opacity:.65;cursor:wait}
.bmn-confirm{padding:30px 28px 28px;text-align:center}.bmn-confirm-mark{display:grid;place-items:center;width:54px;height:54px;border-radius:100px;background:#dfebda;color:#356749;font-size:29px;margin:0 auto 15px}.bmn-confirm p{font-size:13px;line-height:1.65;color:#5a6e67;margin:12px auto 24px;max-width:370px}
.bmn-netlify-link{display:inline-flex;align-items:center;border:1px solid #a58a4d;border-radius:4px;color:#364c51;background:#eee4ce;text-decoration:none;padding:9px 12px;font-size:12px;font-weight:700}.bmn-netlify-link:hover{background:#e5d4b0}
.bmn-audio-file{font-size:11px;color:#425c5c;margin-top:10px}
.bmn-audio-file input{display:block;margin-top:5px;width:100%}
.bmn-record-status{color:#5b6b63;font-size:11px;margin-top:9px;min-height:18px}
.bmn-preview audio{width:100%;margin-top:12px;accent-color:#c7a14a}
.bmn-privacy{font-size:11px;line-height:1.5;color:#73776b;padding:0 27px 16px}
.bmn-dialog-foot{padding:15px 27px 20px;border-top:1px solid #dcd5c6;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bmn-primary{border:0;background:#23424b;color:#fff;font-size:12px;font-weight:750;padding:11px 16px;border-radius:3px}
.bmn-primary:hover{background:#375a61}
.bmn-secondary{border:1px solid #d0c8b8;background:transparent;color:#3c5553;font-size:12px;padding:10px 13px;border-radius:3px}
.bmn-danger{color:#9c4e40;background:transparent;border:0;font-size:11px;padding:8px 2px;text-decoration:underline}
.bmn-spacer{flex:1}
.bmn-admin-backdrop{z-index:35;padding:14px;align-items:center}
.bmn-admin{background:#f2eee5;color:#263a3b;width:min(1140px,100%);height:min(91dvh,900px);display:flex;flex-direction:column;border:1px solid #ded4c2;border-radius:5px;box-shadow:0 20px 75px #0007;overflow:hidden}
.bmn-admin-head{padding:22px 29px 17px;display:flex;align-items:flex-start;justify-content:space-between;gap:20px;background:#20393e;color:#f1ece0}
.bmn-admin-head .bmn-eyebrow{color:#e0bf73}
.bmn-admin h2{font:normal 35px/1.12 Georgia,serif;letter-spacing:-.03em;margin:6px 0 6px;color:#f8f0df}
.bmn-admin-head p{font-size:12px;color:#c7d0c9;margin:5px 0 0;max-width:680px}
.bmn-admin-head .bmn-x{border-color:#52696a;color:#f4f0e3}
.bmn-admin-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:#eae4d7;border-bottom:1px solid #d3cab9}
.bmn-stat{padding:15px 25px;border-right:1px solid #d3cab9}
.bmn-stat:last-child{border-right:0}
.bmn-stat b{font:normal 28px/1 Georgia,serif;display:block;color:#203b3f}
.bmn-stat span{display:block;margin-top:6px;color:#7d7b6e;font-size:9px;letter-spacing:.105em;font-weight:800;text-transform:uppercase}
.bmn-toolbar{padding:14px 23px;display:flex;gap:9px;align-items:center;flex-wrap:wrap;border-bottom:1px solid #d9d1c5;background:#f2eee5}
.bmn-toolbar .bmn-search{flex:1 1 160px;min-width:135px;max-width:380px}
.bmn-filter{width:auto;min-width:135px;background:#fffdfa}
.bmn-toolbar .bmn-secondary{white-space:nowrap}
.bmn-results{padding:20px 23px;overflow:auto;flex:1;background:#faf8f3}
.bmn-review-note{background:#f2e5c3;border-left:3px solid #c0a36b;padding:10px 13px;font-size:11px;color:#635b43;margin:0 0 18px;line-height:1.55}
.bmn-card{display:grid;grid-template-columns:105px minmax(0,1fr);gap:18px;border:1px solid #e3dfd5;padding:17px;background:white;margin-bottom:12px;border-radius:4px}
.bmn-card-img{width:105px;height:115px;object-fit:cover;background:#d7d6c8;border-radius:2px}
.bmn-card-placeholder{height:115px;width:105px;display:grid;place-items:center;background:#e8e1d4;color:#8e8a7b}
.bmn-card-placeholder svg{width:24px;height:24px}
.bmn-card-content{min-width:0}
.bmn-card-meta{font-size:10px;letter-spacing:.06em;color:#798077;display:flex;gap:8px 15px;align-items:center;flex-wrap:wrap}
.bmn-pill{font:700 9px/1.4 system-ui,sans-serif;letter-spacing:.085em;text-transform:uppercase;padding:4px 8px;border:1px solid #e4d7ae;border-radius:2px;color:#826a2c;background:#fcf5df}
.bmn-pill[data-status="approved"]{color:#36634c;border-color:#cadcc9;background:#e9f1e8}
.bmn-pill[data-status="archived"]{color:#6f7775;border-color:#d7dbd7;background:#edf0ef}
.bmn-card h3{font:normal 21px/1.25 Georgia,serif;color:#294247;margin:8px 0 5px}
.bmn-card p{font-size:12px;line-height:1.55;color:#465955;white-space:pre-wrap;margin:7px 0 12px}
.bmn-card audio{width:min(480px,100%);height:40px;margin:6px 0 9px}
.bmn-card-actions{display:flex;gap:8px 17px;flex-wrap:wrap;align-items:center;margin-top:13px}
.bmn-card-actions button{background:transparent;border:0;padding:0;color:#395c62;text-decoration:underline;text-underline-offset:2px;font-size:11px;font-weight:720}
.bmn-card-actions button:hover{color:#b68b39}
.bmn-empty{text-align:center;padding:65px 20px;color:#677a75}
.bmn-empty b{font:normal 25px Georgia,serif;color:#3a5354;display:block;margin-bottom:9px}
.bmn-admin-foot{padding:12px 25px;background:#eae4d7;border-top:1px solid #d3cab9;font-size:10px;color:#6d766f;display:flex;align-items:center;justify-content:space-between;gap:20px}
.bmn-mode-indicator{position:fixed;right:18px;bottom:18px;display:flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid #b99345;border-radius:999px;background:#1b373e;color:#f2d16f;box-shadow:0 8px 22px #0003;font-size:11px;font-weight:700;letter-spacing:.01em;pointer-events:auto;z-index:12;cursor:pointer;transition:background .15s,border-color .15s}
.bmn-mode-indicator:hover{background:#25464c;border-color:#e5bd56}
.bmn-mode-dot{width:7px;height:7px;flex:none;border-radius:50%;background:#e5bd56;box-shadow:0 0 0 3px #e5bd5626}
.bmn-mode-exit{font-size:15px;line-height:1;color:#e8d8ad;margin-left:2px}
body.bmn-placement-on main,body.bmn-placement-on main *{cursor:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M4 3h24v20l-8 7H4z' fill='%23f2d16f' stroke='%23a27c2b' stroke-width='1.4'/%3E%3Cpath d='M20 23h8l-8 7z' fill='%23d7b45c'/%3E%3Cpath d='M9 10h14M9 15h12M9 20h9' stroke='%238b713c' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E") 4 4,crosshair!important}
@media(max-width:650px){.bmn-note{width:176px;padding:20px 13px 13px}.bmn-note-text{font-size:15px}.bmn-dialog-head,.bmn-body,.bmn-dialog-foot,.bmn-context{padding-left:18px;padding-right:18px}.bmn-privacy{padding-left:18px;padding-right:18px}.bmn-field-row{grid-template-columns:1fr;gap:0}.bmn-tip{bottom:62px;left:12px;right:12px;transform:none;max-width:none;font-size:10px}.bmn-mode-indicator{right:12px;bottom:12px}.bmn-admin-head{padding:17px 16px}.bmn-admin h2{font-size:27px}.bmn-admin-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.bmn-stat{padding:11px 15px}.bmn-toolbar,.bmn-results{padding:12px}.bmn-card{grid-template-columns:66px minmax(0,1fr);gap:11px;padding:11px}.bmn-card-img,.bmn-card-placeholder{width:66px;height:78px}.bmn-card h3{font-size:18px}.bmn-admin-foot{padding:10px 15px}.bmn-toolbar .bmn-search{flex-basis:100%;max-width:none}}
@media(prefers-reduced-motion:reduce){#bmn-root *{transition:none!important;animation:none!important}}

/* FAMILY CONTRIBUTION DIALOG — consistent Berget typography, neutral paper, real notebook binding. */
.bmn-dialog{position:relative;isolation:isolate;width:min(560px,100%);max-height:min(91dvh,950px);overflow:auto;background-color:#f5f3ed;background-image:linear-gradient(135deg,rgba(250,249,245,.94),rgba(243,242,236,.92)),url("img/notebook-paper.webp");background-size:cover,256px 256px;background-repeat:no-repeat,repeat;background-blend-mode:normal,soft-light;border:1px solid #d8d5ca;border-radius:9px;color:#293c3d;font-family:var(--sans);box-shadow:0 24px 78px rgba(4,14,16,.42),0 7px 0 -3px #e2ded3,0 11px 0 -5px #c9c5b9,inset 0 0 0 1px rgba(255,255,255,.65)}
.bmn-dialog:before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.055;border-radius:inherit;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='papergrain'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.78' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23papergrain)' opacity='.25'/%3E%3C/svg%3E");background-size:180px 180px;mix-blend-mode:multiply}
.bmn-dialog>*{position:relative;z-index:1}
.bmn-notebook-binding{position:absolute!important;left:0;top:0;bottom:0;width:60px;height:auto;z-index:5!important;pointer-events:none;overflow:hidden;border-radius:9px 0 0 9px}
.bmn-notebook-binding svg{display:block;width:100%;height:100%;overflow:visible}
.bmn-notebook-postit{position:absolute;right:82px;top:8px;width:62px;height:auto;z-index:4;transform:rotate(4deg);filter:drop-shadow(0 4px 4px rgba(65,45,20,.18));pointer-events:none}
.bmn-dialog-head{position:relative;min-height:112px;padding:26px 168px 18px 70px;border-bottom:1px solid #d9d7ce;background:linear-gradient(180deg,rgba(255,255,255,.26),rgba(255,255,255,0))}
.bmn-dialog-head>div:first-child{min-width:0;padding-left:0}
.bmn-dialog-head .bmn-x{position:absolute;right:20px;top:19px;z-index:6;width:36px;height:36px;background:rgba(250,249,245,.62)}
.bmn-dialog h2{font-family:"Newsreader",Georgia,serif;font-size:32px;font-weight:500;line-height:1.08;letter-spacing:-.035em;color:#203a3d}
.bmn-eyebrow{font-family:var(--mono);font-size:10px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:#9b824c}
.bmn-context{background:rgba(232,232,224,.56);border-bottom:1px solid #d9d7ce;padding:13px 24px 13px 70px;color:#626e68}
.bmn-context strong{color:#284147}
.bmn-body{padding:24px 24px 14px 70px}
.bmn-mode-choices{gap:10px;margin-bottom:22px}
.bmn-mode-choices button{min-height:64px;padding:12px 13px;border-radius:6px;background:rgba(255,255,252,.86);border-color:#d7d4c9;box-shadow:0 1px 1px rgba(40,49,42,.04);transition:background .16s,border-color .16s,box-shadow .16s,transform .16s;font-family:var(--sans)}
.bmn-mode-choices button[aria-pressed="true"]:not([data-mode="audio"]){background:linear-gradient(135deg,#f2eedf,#ece9db);border-color:#b59a5a;box-shadow:inset 0 0 0 1px rgba(169,140,73,.14),0 2px 5px rgba(71,57,31,.06)}
.bmn-mode-choices button[data-mode="text"]{justify-content:flex-start;text-align:left}
.bmn-mode-choices button[data-mode="audio"]{position:relative;overflow:hidden;justify-content:flex-start;text-align:left;gap:11px;border:1px solid #d5a66b;background:linear-gradient(115deg,#985033 0%,#783d2a 58%,#563027 100%);color:#fff4e4;box-shadow:0 4px 13px rgba(113,51,30,.16),inset 0 1px 0 rgba(255,255,255,.18)}
.bmn-mode-choices button[data-mode="audio"]:before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 15% 50%,rgba(255,207,117,.20),transparent 55%);opacity:.9}
.bmn-mode-choices button[data-mode="audio"]:hover,.bmn-mode-choices button[data-mode="audio"][aria-pressed="true"]{background:linear-gradient(115deg,#ad5c38 0%,#88482f 58%,#653728 100%);border-color:#e7c17d;box-shadow:0 0 0 2px rgba(232,177,82,.18),0 6px 19px rgba(113,51,30,.22),inset 0 1px 0 rgba(255,255,255,.2);transform:translateY(-1px)}
.bmn-choice-icon{display:grid;place-items:center;width:28px;height:28px;flex:none;color:#314b4b}
.bmn-choice-icon svg{width:23px;height:23px}
.bmn-choice-copy{display:grid;gap:3px;min-width:0}
.bmn-choice-copy strong{font-family:var(--sans);font-size:13px;line-height:1.15;font-weight:650}
.bmn-choice-copy small{font-family:var(--mono);font-size:8px;line-height:1.2;letter-spacing:.11em;font-weight:500;opacity:.78}
.bmn-audio-mic{position:relative;z-index:1;display:grid;place-items:center;width:37px;height:37px;flex:none;border:1px solid rgba(255,226,175,.48);border-radius:50%;background:rgba(255,226,175,.12);color:#ffe7b9;box-shadow:0 0 0 4px rgba(255,221,161,.055)}
.bmn-audio-mic svg{width:22px;height:22px}
.bmn-audio-wave{position:relative;z-index:1;display:flex;align-items:center;gap:2px;height:24px;margin-left:auto;opacity:.75}
.bmn-audio-wave i{display:block;width:2px;border-radius:2px;background:#f5d69c}
.bmn-audio-wave i:nth-child(1),.bmn-audio-wave i:nth-child(7){height:6px}
.bmn-audio-wave i:nth-child(2),.bmn-audio-wave i:nth-child(6){height:12px}
.bmn-audio-wave i:nth-child(3),.bmn-audio-wave i:nth-child(5){height:17px}
.bmn-audio-wave i:nth-child(4){height:23px}
.bmn-field label{font-family:var(--mono);font-size:10px;font-weight:500;color:#69746d;letter-spacing:.11em}
.bmn-field textarea,.bmn-field input,.bmn-field select,.bmn-search,.bmn-filter{background-color:rgba(255,255,252,.94);border-color:#d8d6cc;border-radius:5px;color:#293c3d;font-family:var(--sans);box-shadow:inset 0 1px 2px rgba(40,49,42,.025)}
.bmn-field textarea{background-image:linear-gradient(to right,transparent 0 29px,rgba(183,103,84,.24) 29px 30px,transparent 30px),repeating-linear-gradient(to bottom,transparent 0 27px,rgba(142,155,153,.15) 27px 28px);background-position:0 0,0 8px;background-size:100% 100%,100% 28px;padding:12px 12px 11px 40px}
.bmn-record-box{background:linear-gradient(145deg,#f8f5ed,#efeee7);border:1px solid #d6cbb7;border-radius:8px;box-shadow:0 3px 12px rgba(45,55,48,.07),inset 0 1px 0 rgba(255,255,255,.85);padding:18px}
.bmn-record-actions .bmn-start{border:1px solid #d8ae78;border-radius:999px;background:linear-gradient(115deg,#985033,#693b2c);color:#fff6e7;padding:12px 18px;font-family:var(--sans);font-size:13px;font-weight:650;box-shadow:0 4px 12px rgba(130,58,30,.16),inset 0 1px 0 rgba(255,255,255,.16);transition:transform .16s,box-shadow .16s,background .16s}
.bmn-record-actions .bmn-start:hover{transform:translateY(-1px);background:linear-gradient(115deg,#ad5c38,#7b4430);box-shadow:0 6px 17px rgba(130,58,30,.22)}
.bmn-record-actions .bmn-start svg{width:18px;height:18px;vertical-align:-4px;margin-right:5px}
.bmn-record-actions .bmn-stop{border-radius:999px;padding:11px 16px}
.bmn-record-help{color:#716e64;line-height:1.5}
.bmn-privacy{color:#73776e;padding-left:70px}
.bmn-send-help{padding-left:70px}
.bmn-dialog-foot{background:rgba(232,232,224,.40);border-top-color:#d9d7ce;padding:16px 24px 19px 70px}
.bmn-primary{border-radius:5px;box-shadow:0 2px 5px rgba(20,45,49,.12);transition:background .15s,transform .15s,box-shadow .15s;font-family:var(--sans)}
.bmn-primary:hover{box-shadow:0 4px 10px rgba(20,45,49,.16);transform:translateY(-1px)}
.bmn-secondary{border-radius:5px;background:rgba(255,255,252,.58);font-family:var(--sans)}
@media(max-width:650px){.bmn-notebook-binding{width:48px}.bmn-notebook-postit{right:60px;top:7px;width:48px}.bmn-dialog-head{min-height:94px;padding:20px 122px 15px 54px}.bmn-dialog-head .bmn-x{right:13px;top:13px;width:32px;height:32px}.bmn-dialog h2{font-size:27px}.bmn-context{padding-left:54px;padding-right:16px}.bmn-body{padding:20px 16px 12px 54px}.bmn-dialog-foot{padding:14px 16px 17px 54px}.bmn-privacy,.bmn-send-help{padding-left:54px;padding-right:16px}.bmn-mode-choices{gap:7px}.bmn-mode-choices button{min-height:56px;padding:10px 7px;font-size:11px}.bmn-audio-wave{display:none}.bmn-choice-copy small{font-size:7px}.bmn-audio-mic{width:31px;height:31px}.bmn-dialog-foot{gap:8px}}


`;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'bmn-root';
  root.innerHTML = `
    <div class="bmn-note-layer" aria-label="Museum suggestions"></div>
    <div class="bmn-tip"><span>${glyph.note}</span><span>Choose a photograph or exhibit to write a note or record a story.</span><button type="button" aria-label="Dismiss hint">${glyph.close}</button></div>
    <button type="button" class="bmn-mode-indicator" aria-label="Turn off POST-IT Mode" aria-live="polite" hidden><span class="bmn-mode-dot" aria-hidden="true"></span><span>POST-IT Mode On</span><span class="bmn-mode-exit" aria-hidden="true">×</span></button>
    <div class="bmn-dock"><button type="button" class="bmn-float-toggle">Edit Suggestions</button><button type="button" class="bmn-float-review">Review</button></div>
    <input type="file" class="bmn-import" accept=".json,application/json" aria-label="Import museum contributions" hidden />
    <div class="bmn-toast" role="status" hidden></div>`;
  document.body.appendChild(root);

  const layer = root.querySelector('.bmn-note-layer');
  const tip = root.querySelector('.bmn-tip');
  const modeIndicator = root.querySelector('.bmn-mode-indicator');
  const uploader = root.querySelector('.bmn-import');
  const menuToggles = Array.from(document.querySelectorAll('[data-berget-postit-toggle]'));
  if (menuToggles.length) root.classList.add('bmn-uses-menu');
  const toggleButtons = menuToggles.length ? menuToggles : [root.querySelector('.bmn-float-toggle')];
  modeIndicator.addEventListener('click',()=>setActive(false));
  let active = false;
  let modal = null;
  let admin = null;
  let notes = loadNotes();
  let currentPage = pageKey();
  let adminFilter = { search: '', status: 'all', type: 'all' };
  const noteAudioURLs = new Set();
  const adminAudioURLs = new Set();
  let toastTimer = null;
  let dbPromise;

  function pageKey() {
    let slug = location.hash.replace(/^#/, '') || 'home';
    try { slug = decodeURIComponent(slug); } catch (_) { /* use original */ }
    if (slug === 'ship') slug = 'crossing';
    return 'bergetmuseum#' + (/^[a-z0-9-]{1,120}$/i.test(slug) ? slug : 'home');
  }
  function pageName(key) {
    let slug = (key || 'bergetmuseum#home').split('#').pop();
    if (slug.startsWith('story-')) return 'Short stories / ' + slug.slice(6).replace(/-/g, ' ');
    const names = {home:'The wall',faces:'Faces',farm:'The farm',stories:'Short stories',line:'The line',crossing:'The crossing',ledger:'The ledger',church:'The church',rock:'The hill',unsolved:'Unsolved',timeline:'The timeline',who:"Who's who",'more-faces':'More faces',fylling:'The Fylling line',nes:'Nes in Ole’s time',art:'Nes and Hallingdal in art',places:'The places',remember:'Tell us what you remember',name:'The name'};
    return names[slug] || slug.replace(/-/g, ' ');
  }
  function canonicalPage(value) {
    if (typeof value !== 'string') return 'bergetmuseum#home';
    const slug = (value.includes('#') ? value.split('#').pop() : value).trim();
    return 'bergetmuseum#' + (/^[a-z0-9-]{1,120}$/i.test(slug) ? slug : 'home');
  }
  function validImageSrc(value) {
    if (typeof value !== 'string' || value.length > 400 || value.includes('..')) return '';
    const cleaned = value.replace(/^\.\//, '');
    return /^(img|assets|images)\/[a-z0-9/_().%+\-]+\.(?:jpg|jpeg|png|webp|gif|svg)(?:\?[^#]*)?$/i.test(cleaned) ? cleaned : '';
  }
  function asString(value, max) { return typeof value === 'string' ? value.slice(0, max) : ''; }
  function asNumber(value, fallback, min, max) { return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback; }
  function cleanRecord(r) {
    if (!r || typeof r !== 'object') return null;
    const type = r.type === 'audio' ? 'audio' : 'text';
    const text = asString(r.text, 750);
    if (type === 'text' && !text.trim()) return null;
    const id = typeof r.id === 'string' && /^[\w-]{1,110}$/.test(r.id) ? r.id : makeId();
    return {
      id, type, text, title: asString(r.title, 100), email: asString(r.email, 120), page: canonicalPage(r.page),
      kind: KINDS[r.kind] ? r.kind : 'memory', author: asString(r.author, 60),
      status: STATUSES[r.status] ? r.status : 'pending',
      delivery: r.delivery === 'sent' ? 'sent' : 'draft', sentAt: asString(r.sentAt, 40),
      xRatio: asNumber(r.xRatio, .4, 0, 1), y: asNumber(r.y, 200, 0, 100000),
      anchor: asString(r.anchor, 160), anchorX: asNumber(r.anchorX, 0, 0, 1), anchorY: asNumber(r.anchorY, 0, 0, 1),
      imageSrc: validImageSrc(r.imageSrc), imageLabel: asString(r.imageLabel, 180),
      durationSec: asNumber(r.durationSec, 0, 0, 7200),
      audioMime: asString(r.audioMime, 100),
      created: asString(r.created, 40) || new Date().toISOString(),
      updated: asString(r.updated, 40) || asString(r.created, 40) || new Date().toISOString(),
    };
  }
  function loadNotes() {
    try { const saved = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(saved) ? saved.slice(0, 3000).map(cleanRecord).filter(Boolean) : []; }
    catch (_) { return []; }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(notes)); return true; }
    catch (error) { window.alert('Could not save suggestion metadata in this browser. Check site storage settings.'); console.warn(error); return false; }
  }
  function makeId() { return 'note-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 11); }
  function currentNotes() { return notes.filter(n => n.page === currentPage); }
  function widthOfPage() { return Math.max(1, document.documentElement.scrollWidth, innerWidth); }

  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(Error('Browser audio storage unavailable.')); return; }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(DB_STORE)) request.result.createObjectStore(DB_STORE); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || Error('Browser audio storage unavailable.'));
    });
    return dbPromise;
  }
  async function audioOp(mode, operation, id, blob) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(DB_STORE, mode);
      const store = tx.objectStore(DB_STORE);
      const request = operation === 'get' ? store.get(id) : operation === 'put' ? store.put(blob, id) : store.delete(id);
      let result;
      request.onsuccess = () => { result = request.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || Error('Audio storage operation failed.'));
      tx.onabort = () => reject(tx.error || Error('Audio storage was interrupted.'));
    });
  }
  function getAudio(id) { return audioOp('readonly', 'get', id); }
  function putAudio(id, blob) { return audioOp('readwrite', 'put', id, blob); }
  function deleteAudio(id) { return audioOp('readwrite', 'delete', id).catch(e => console.warn('Could not clear audio',e)); }
  function trackURL(blob, set) { const url = URL.createObjectURL(blob); set.add(url); return url; }
  function revokeURLs(set) { for (const url of set) URL.revokeObjectURL(url); set.clear(); }
  function formatTime(sec) { const whole = Math.round(Math.max(0, sec)); return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0'); }
  function readableDate(date) { const d = new Date(date); return Number.isNaN(+d) ? 'Unknown date' : d.toLocaleDateString(undefined, {year:'numeric',month:'short',day:'numeric'}); }
  function el(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; }
  function showToast(message, label, handler) {
    if (toastTimer) clearTimeout(toastTimer);
    const toast = root.querySelector('.bmn-toast'); toast.replaceChildren();
    toast.appendChild(el('span','',message));
    if (handler) { const button=el('button','',label || 'Download'); button.type='button'; button.addEventListener('click',()=>{toast.hidden=true;handler();}); toast.appendChild(button); }
    toast.hidden=false; toastTimer=setTimeout(()=>{toast.hidden=true},8500);
  }
  function download(blob, filename) {
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),12000);
  }
  function dataUrl(blob) {
    return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Unable to read audio for export.'));reader.readAsDataURL(blob);});
  }
  function blobFromDataUrl(input) {
    const match=typeof input === 'string' && input.match(/^data:(audio\/[a-z0-9.+-]+)(?:;codecs=[a-z0-9._-]+)?;base64,([a-z0-9+/=]+)$/i);
    if(!match) throw Error('Recording data was not recognized.');
    const encoded=match[2]; if(encoded.length > Math.ceil(MAX_AUDIO_BYTES*4/3)+8) throw Error('A recording is larger than the 24 MB limit.');
    const binary=atob(encoded); if(binary.length>MAX_AUDIO_BYTES) throw Error('Recording exceeds the limit.');
    const bytes=new Uint8Array(binary.length); for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
    return new Blob([bytes],{type:match[1]});
  }
  async function exportNotes(ids) {
    const chosen=Array.isArray(ids) ? notes.filter(n => ids.includes(n.id)) : notes.slice();
    if(!chosen.length){showToast('There are no suggestions to export yet.');return;}
    const media=[];
    try {
      for(const note of chosen){
        if(note.type!=='audio')continue;
        const blob=await getAudio(note.id);
        if(!blob)throw Error('Recording missing for “'+(note.title||note.id)+'”.');
        media.push({id:note.id,mime:blob.type||note.audioMime||'audio/webm',dataUrl:await dataUrl(blob)});
      }
      const payload={format:'BergetMuseumPostit',version:2,exported:new Date().toISOString(),description:'Family contributions for manual curator review; does not publish or sync.',notes:chosen,media};
      download(new Blob([JSON.stringify(payload)],{type:'application/json'}), 'berget-museum-contributions-'+new Date().toISOString().slice(0,10)+'.json');
      showToast('Download complete. Share this file with the museum curator.');
    } catch(e){window.alert('Export not completed. '+e.message);}
  }
  async function importNotes(data) {
    if(!data || data.format!=='BergetMuseumPostit' || !Array.isArray(data.notes)) throw Error('Not a Berget Museum contributions export.');
    const media = new Map();
    if(Array.isArray(data.media)){
      for(const item of data.media.slice(0,3000)){if(item && typeof item.id==='string' && typeof item.dataUrl==='string')media.set(item.id,item.dataUrl);}
    }
    const ids=new Set(notes.map(n=>n.id));let added=0;let audioAdded=0;let skipped=0;
    for(const raw of data.notes.slice(0,3000)){
      const n=cleanRecord(raw);if(!n || ids.has(n.id)){skipped++;continue;}
      if(n.type==='audio'){
        const encoded=media.get(n.id);
        if(!encoded){skipped++;continue;}
        const blob=blobFromDataUrl(encoded);
        await putAudio(n.id,blob);n.audioMime=blob.type||n.audioMime;audioAdded++;
      }
      notes.push(n);ids.add(n.id);added++;
    }
    persist();render();if(admin)renderAdmin();
    return {added,audioAdded,skipped};
  }
  function closeMenus() {
    const dropdown=document.getElementById('xmenu');const dropdownButton=document.getElementById('xbtn');
    if(dropdown && !dropdown.hidden){dropdown.hidden=true;dropdownButton?.setAttribute('aria-expanded','false');}
    const mobileMenu=document.getElementById('mnav');const burger=document.getElementById('burger');
    if(mobileMenu && !mobileMenu.hidden && burger?.getAttribute('aria-expanded')==='true')burger.click();
  }
  function setActive(on) {
    active=!!on;root.classList.toggle('bmn-enabled',active);document.body.classList.toggle('bmn-placement-on',active);
    modeIndicator.hidden=!active;
    for(const button of toggleButtons){
      button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',active?'Turn off POST-IT Mode':'Turn on POST-IT Mode');
      const label=button.querySelector('[data-berget-postit-label]');
      if(label)label.textContent='POST-IT Mode';
      const status=button.querySelector('[data-berget-postit-status]');if(status)status.textContent=active?'On':'Off';
    }
    render();closeMenus();
  }
  function anchorByName(value) {
    if(!value)return null;
    return Array.from(document.querySelectorAll('[data-berget-note-anchor]')).find(node=>node.getAttribute('data-berget-note-anchor')===value)||null;
  }
  function imageElement(src) {
    if(!src)return null;
    const visible=document.querySelector('.view:not([hidden])');const container=visible||document;
    return Array.from(container.querySelectorAll('img')).find(node=>validImageSrc(node.getAttribute('src'))===src)||null;
  }
  function position(n) {
    let left=n.xRatio*widthOfPage();let top=n.y;
    const anchor=imageElement(n.imageSrc)||anchorByName(n.anchor);
    if(anchor){const r=anchor.getBoundingClientRect();left=window.scrollX+r.left+n.anchorX*r.width;top=window.scrollY+r.top+n.anchorY*r.height;}
    return {x:Math.min(Math.max(5,left),Math.max(5,widthOfPage()-Math.min(222,innerWidth*.47)-5)),y:Math.max(5,top)};
  }
  function render() {
    revokeURLs(noteAudioURLs);layer.replaceChildren();if(!active)return;
    const fragment=document.createDocumentFragment();
    for(const n of currentNotes()){
      const article=el('article','bmn-note');article.dataset.kind=n.kind;article.dataset.id=n.id;article.style.setProperty('--twist',((n.id.length%5)-2)*.7+'deg');
      const p=position(n);article.style.left=p.x+'px';article.style.top=p.y+'px';
      article.setAttribute('aria-label',(n.type==='audio'?'Audio story':'Suggestion')+' by '+(n.author||'Anonymous'));
      article.innerHTML=`<div class="bmn-tape"></div><div class="bmn-note-top" title="Drag to move"><span class="bmn-kind"></span><span>${glyph.pin}</span></div><div class="bmn-note-content"></div><div class="bmn-note-foot"><span class="bmn-author"></span><button type="button">Edit</button></div>`;
      article.querySelector('.bmn-kind').textContent=n.type==='audio'?'RECORDED STORY':KINDS[n.kind];
      const content=article.querySelector('.bmn-note-content');
      if(n.type==='audio'){
        content.appendChild(el('div','bmn-note-audio-title',n.title||'A family story'));
        const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.setAttribute('aria-label','Audio story by '+(n.author||'family member'));content.appendChild(audio);
        getAudio(n.id).then(blob=>{if(blob&&article.isConnected)audio.src=trackURL(blob,noteAudioURLs);else if(!blob&&article.isConnected)content.appendChild(el('small','','Audio unavailable on this device'));}).catch(()=>{if(article.isConnected)content.appendChild(el('small','','Audio unavailable on this device'));});
      }else{content.appendChild(el('div','bmn-note-text',n.text));}
      article.querySelector('.bmn-author').textContent=(n.author||'Family contribution')+(n.delivery==='sent'?' · Sent':' · Draft');
      article.querySelector('.bmn-note-foot button').addEventListener('click',e=>{e.stopPropagation();openEditor(n,false);});
      if(n.type==='text')content.addEventListener('click',e=>{e.stopPropagation();openEditor(n,false);});
      installDrag(article,n);fragment.appendChild(article);
    }
    layer.appendChild(fragment);
  }
  function installDrag(article,n) {
    const handle=article.querySelector('.bmn-note-top');let drag=null;
    handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.stopPropagation();drag={x:e.clientX,y:e.clientY,left:parseFloat(article.style.left),top:parseFloat(article.style.top),moved:false};handle.setPointerCapture(e.pointerId);article.classList.add('touched');});
    handle.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;article.style.left=Math.min(Math.max(5,drag.left+dx),widthOfPage()-article.offsetWidth-5)+'px';article.style.top=Math.max(5,drag.top+dy)+'px';});
    handle.addEventListener('pointerup',()=>{if(!drag)return;if(drag.moved){n.anchor='';n.imageSrc='';n.xRatio=parseFloat(article.style.left)/widthOfPage();n.y=parseFloat(article.style.top);n.updated=new Date().toISOString();persist();}else openEditor(n,false);drag=null;article.classList.remove('touched');});
    handle.addEventListener('pointercancel',()=>{drag=null;article.classList.remove('touched');});
  }
  function nearestImage(target) {
    const img=target.closest('img')||(target.closest('figure')?.querySelector('img'));
    if(img && validImageSrc(img.getAttribute('src'))){
      const caption=img.closest('figure')?.querySelector('figcaption');return {src:validImageSrc(img.getAttribute('src')),label:((img.getAttribute('alt')||caption?.textContent||'').trim().slice(0,180)),el:img};
    }
    return null;
  }
  function makePlacement(event) {
    const source=event.target instanceof Element?event.target:null;const img=source?nearestImage(source):null;
    const anchor=img?.el||source?.closest('[data-berget-note-anchor]');const r=anchor?.getBoundingClientRect();
    const n={id:makeId(),type:'text',text:'',title:'',page:currentPage,kind:'memory',author:'',status:'pending',xRatio:asNumber((event.pageX-25)/widthOfPage(),.4,0,1),y:Math.max(5,event.pageY-20),anchor:'',anchorX:0,anchorY:0,imageSrc:img?.src||'',imageLabel:img?.label||'',durationSec:0,audioMime:'',email:'',delivery:'draft',sentAt:'',created:new Date().toISOString(),updated:new Date().toISOString()};
    if(anchor&&r){n.anchor=anchor.getAttribute('data-berget-note-anchor')||'';n.anchorX=asNumber((event.clientX-r.left)/Math.max(r.width,1),0,0,1);n.anchorY=asNumber((event.clientY-r.top)/Math.max(r.height,1),0,0,1);}
    return n;
  }
  function onPlacement(e) {
    if(!active||modal||admin||!e.isTrusted||e.button!==0)return;
    const target=e.target;if(!(target instanceof Element)||root.contains(target)||target.closest('[data-berget-postit-ignore],header,nav,button,input,textarea,select,label,[contenteditable],audio,video'))return;
    e.preventDefault();e.stopImmediatePropagation();e.stopPropagation();openEditor(makePlacement(e),true);
  }
  function preferredRecorderType() {
    if(!window.MediaRecorder)return '';
    for(const mime of ['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus']){if(MediaRecorder.isTypeSupported?.(mime))return mime;}
    return '';
  }
  async function submitToMuseum(note, audioBlob) {
    // File preview and localhost do not have a Netlify Forms backend.
    if(!/^https:$/.test(location.protocol) || /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname)){
      throw Error('This local preview cannot send submissions. Publish the updated site on Netlify and enable Forms first.');
    }
    const form=new FormData();
    const fields={
      'form-name':'berget-contributions',
      'contribution_id':note.id,
      'name':note.author,
      'email':note.email||'',
      'type':note.type,
      'category':KINDS[note.kind]||'Memory',
      'title':note.title||'',
      'message':note.text||'',
      'page':pageName(note.page)+' ('+note.page+')',
      'image_src':note.imageSrc||'',
      'image_label':note.imageLabel||'',
      'anchor':note.anchor||'',
      'sent_at':new Date().toISOString(),
      'bot-field':''
    };
    for(const [name,value] of Object.entries(fields))form.set(name,value);
    if(note.type==='audio'){
      if(!audioBlob)throw Error('No recording was available to upload.');
      if(audioBlob.size>MAX_SEND_BYTES)throw Error('Audio is larger than the upload limit.');
      const subtype=(audioBlob.type||'').toLowerCase();
      const extension=subtype.includes('mp4')?'m4a':subtype.includes('ogg')?'ogg':subtype.includes('wav')?'wav':'webm';
      const file=new File([audioBlob],`berget-story-${note.id}.${extension}`,{type:audioBlob.type||'audio/webm'});
      form.append('audio',file);
    }
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),29000);
    try{
      const response=await fetch('/',{method:'POST',body:form,signal:controller.signal,credentials:'same-origin'});
      if(!response.ok)throw Error('The museum server could not receive this contribution (HTTP '+response.status+').');
    }catch(error){
      if(error?.name==='AbortError')throw Error('The upload took too long. Try again on a stronger connection.');
      if(error instanceof TypeError)throw Error('Could not reach the museum. Check your connection.');
      throw error;
    }finally{clearTimeout(timeout);}
  }
  function showSubmittedConfirmation(note) {
    const wrap=el('div','bmn-backdrop');
    const dialog=el('section','bmn-dialog bmn-confirm');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
    const mark=el('div','bmn-confirm-mark','✓');mark.setAttribute('aria-hidden','true');dialog.appendChild(mark);
    dialog.appendChild(el('div','bmn-eyebrow','BERGET MUSEUM / FAMILY COLLECTION'));
    dialog.appendChild(el('h2','','Submitted for review'));
    dialog.appendChild(el('p','','Thank you, '+(note.author||'friend')+'. Your '+(note.type==='audio'?'recorded story':'note')+' has been sent to Eric’s private review inbox. It won’t appear in the museum until Eric chooses to publish it.'));
    const done=el('button','bmn-primary','Back to the museum');done.type='button';
    done.addEventListener('click',()=>{wrap.remove();if(modal===wrap)modal=null;});dialog.appendChild(done);wrap.appendChild(dialog);root.appendChild(wrap);modal=wrap;
    wrap.addEventListener('pointerdown',e=>{if(e.target===wrap){wrap.remove();if(modal===wrap)modal=null;}});
    requestAnimationFrame(()=>done.focus());
  }
  function openEditor(note,isNew) {
    closeEditor();let currentMode=note.type==='audio'?'audio':'text';
    let recorder=null,stream=null,recordedBlob=null,recordedDuration=note.durationSec||0,clock=null,recordStarted=0,previewURL=null;
    let closed=false,saving=false;
    const wrap=document.createElement('div');wrap.className='bmn-backdrop';wrap.setAttribute('role','presentation');
    wrap.innerHTML=`
      <section class="bmn-dialog" role="dialog" aria-modal="true" aria-labelledby="bmn-dialog-title">
        <div class="bmn-notebook-binding" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 720" preserveAspectRatio="none">
<defs>
 <linearGradient id="spine" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#3c2816"/><stop offset=".18" stop-color="#8b6330"/><stop offset=".48" stop-color="#4a3019"/><stop offset=".72" stop-color="#b68b48"/><stop offset="1" stop-color="#392412"/></linearGradient>
 <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f8dfa0"/><stop offset=".18" stop-color="#bd9146"/><stop offset=".42" stop-color="#65421f"/><stop offset=".62" stop-color="#e3bd70"/><stop offset=".82" stop-color="#9b6d32"/><stop offset="1" stop-color="#3b2818"/></linearGradient>
 <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff0bd"/><stop offset=".45" stop-color="#c99b4e"/><stop offset="1" stop-color="#68451f"/></linearGradient>
 <filter id="shadow" x="-30%" y="-20%" width="160%" height="150%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.5"/><feOffset dy="2"/><feComponentTransfer><feFuncA type="linear" slope=".34"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect x="17" y="0" width="19" height="720" rx="5" fill="url(#spine)" stroke="#6d4b25" stroke-width="1"/>
<path d="M20 0V720" stroke="#e7c47b" stroke-opacity=".45" stroke-width="1.4"/>
<g filter="url(#shadow)" fill="none" stroke-linecap="round">
<ellipse cx="27" cy="34" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 29C9 17 44 17 55 29" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 39C10 51 45 51 55 39" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="99" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 94C9 82 44 82 55 94" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 104C10 116 45 116 55 104" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="164" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 159C9 147 44 147 55 159" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 169C10 181 45 181 55 169" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="229" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 224C9 212 44 212 55 224" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 234C10 246 45 246 55 234" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="294" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 289C9 277 44 277 55 289" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 299C10 311 45 311 55 299" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="359" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 354C9 342 44 342 55 354" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 364C10 376 45 376 55 364" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="424" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 419C9 407 44 407 55 419" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 429C10 441 45 441 55 429" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="489" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 484C9 472 44 472 55 484" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 494C10 506 45 506 55 494" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="554" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 549C9 537 44 537 55 549" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 559C10 571 45 571 55 559" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="619" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 614C9 602 44 602 55 614" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 624C10 636 45 636 55 624" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
<ellipse cx="27" cy="684" rx="31" ry="14" stroke="url(#brass)" stroke-width="8"/><path d="M3 679C9 667 44 667 55 679" stroke="url(#shine)" stroke-width="1.5" opacity=".85"/><path d="M3 689C10 701 45 701 55 689" stroke="#3d2817" stroke-width="1.2" opacity=".65"/>
</g>
<g fill="#2e1e12" stroke="#d3a85b" stroke-width="1.2">
<ellipse cx="27" cy="34" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="99" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="164" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="229" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="294" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="359" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="424" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="489" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="554" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="619" rx="4.2" ry="7.2"/>
<ellipse cx="27" cy="684" rx="4.2" ry="7.2"/>
</g>
</svg></div>
        <div class="bmn-dialog-head"><img class="bmn-notebook-postit" src="img/notebook-postit.webp" alt="" aria-hidden="true" /><div><div class="bmn-eyebrow">BERGET MUSEUM / FAMILY COLLECTION</div><h2 id="bmn-dialog-title">${isNew?'Add to the story':'Edit this contribution'}</h2></div><button class="bmn-x" type="button" aria-label="Close">${glyph.close}</button></div>
        <div class="bmn-context"><span>Attached to</span><strong class="bmn-context-target"></strong></div>
        <form><div class="bmn-body">
          <div class="bmn-mode-choices" role="group" aria-label="Contribution type"><button type="button" data-mode="text" aria-pressed="true"><span class="bmn-choice-icon">${glyph.pen}</span><span class="bmn-choice-copy"><strong>Write a note</strong><small>LEAVE A WRITTEN MEMORY</small></span></button><button type="button" data-mode="audio" aria-pressed="false"><span class="bmn-audio-mic">${glyph.microphone}</span><span class="bmn-choice-copy"><strong>Record a story</strong><small>SHARE YOUR VOICE</small></span><span class="bmn-audio-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></button></div>
          <div data-panel="text"><div class="bmn-field"><label for="bmn-body-text">Your note</label><textarea id="bmn-body-text" maxlength="750" placeholder="I remember… / Who was… / This may have been…"></textarea></div>
            <div class="bmn-field"><label for="bmn-note-kind">Type of suggestion</label><select id="bmn-note-kind"><option value="memory">Family memory</option><option value="question">Question</option><option value="detail">Correction or detail</option></select></div></div>
          <div data-panel="audio" hidden><div class="bmn-field"><label for="bmn-audio-title">Story title (optional)</label><input id="bmn-audio-title" maxlength="100" placeholder="What I remember about this picture" /></div>
            <div class="bmn-record-box"><div class="bmn-record-actions"><button type="button" class="bmn-start">${glyph.microphone} Start recording</button><button type="button" class="bmn-stop" hidden>Stop recording</button><span class="bmn-live" hidden>Recording <span class="bmn-clock">0:00</span></span></div>
              <div class="bmn-record-status" aria-live="polite">Record up to three minutes, or upload an existing voice memo.</div><div class="bmn-preview"></div>
              <div class="bmn-audio-file"><label for="bmn-audio-upload">Or choose an audio file</label><input id="bmn-audio-upload" type="file" accept="audio/*" /></div></div>
            <p class="bmn-record-help">No need to write it all down. Just tell the story as you remember it.</p>
          </div>
          <div class="bmn-field-row"><div class="bmn-field"><label for="bmn-author">Your name</label><input id="bmn-author" maxlength="60" placeholder="e.g. Uncle Ron" autocomplete="name" /></div><div class="bmn-field"><label for="bmn-email">Email (optional)</label><input id="bmn-email" maxlength="120" type="email" placeholder="So the museum can reply" autocomplete="email" /></div></div>
        </div><p class="bmn-privacy">Only contributions you choose to send will go to Eric’s private review inbox. They will not appear publicly unless Eric reviews them.</p>
        <p class="bmn-send-help" role="status" aria-live="polite"></p>
        <div class="bmn-dialog-foot">${!isNew?'<button type="button" class="bmn-danger">Delete local copy</button>':''}<span class="bmn-spacer"></span><button type="button" class="bmn-secondary bmn-draft">Save for later</button><button type="submit" class="bmn-primary">Send to Eric</button></div></form>
      </section>`;
    root.appendChild(wrap);modal=wrap;
    wrap.querySelector('.bmn-context-target').textContent=note.imageLabel|| (note.imageSrc?'Photograph in '+pageName(note.page):pageName(note.page));
    const textarea=wrap.querySelector('#bmn-body-text'),kind=wrap.querySelector('#bmn-note-kind'),title=wrap.querySelector('#bmn-audio-title'),author=wrap.querySelector('#bmn-author'),email=wrap.querySelector('#bmn-email'),sendHelp=wrap.querySelector('.bmn-send-help'),status=wrap.querySelector('.bmn-record-status'),preview=wrap.querySelector('.bmn-preview'),start=wrap.querySelector('.bmn-start'),stop=wrap.querySelector('.bmn-stop'),live=wrap.querySelector('.bmn-live'),clockText=wrap.querySelector('.bmn-clock'),upload=wrap.querySelector('#bmn-audio-upload'),saveButton=wrap.querySelector('.bmn-primary');
    textarea.value=note.text||'';kind.value=KINDS[note.kind]?note.kind:'memory';title.value=note.title||'';author.value=note.author||'';email.value=note.email||'';
    function clearPreview(){if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}preview.replaceChildren();}
    function previewBlob(blob){clearPreview();if(!blob)return;previewURL=URL.createObjectURL(blob);const player=document.createElement('audio');player.controls=true;player.src=previewURL;player.preload='metadata';player.setAttribute('aria-label','Preview your recorded story');preview.appendChild(player);}
    function stopTracks(){if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}}
    function clearClock(){if(clock){clearInterval(clock);clock=null;}}
    function cancelRecorder(){clearClock();if(recorder&&recorder.state==='recording'){recorder.onstop=null;recorder.ondataavailable=null;try{recorder.stop();}catch(_){}}recorder=null;stopTracks();}
    function switchMode(mode){currentMode=mode;
      for(const button of wrap.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
      for(const panel of wrap.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==mode;
      saveButton.textContent=mode==='audio'?'Send to Eric':'Send to Eric';
    }
    wrap.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{if(recorder?.state==='recording')return;switchMode(button.dataset.mode);}));
    switchMode(currentMode);
    wrap.querySelector('.bmn-x').addEventListener('click',closeEditor);
    wrap.addEventListener('pointerdown',e=>{if(e.target===wrap)closeEditor();});
    wrap.querySelector('.bmn-audio-file input').addEventListener('change',()=>{
      const file=upload.files?.[0];if(!file)return;
      if(file.size>MAX_AUDIO_BYTES){status.textContent='This file is too large. Maximum 24 MB.';upload.value='';return;}
      if(!file.type.startsWith('audio/')){status.textContent='Please select an audio recording.';upload.value='';return;}
      recordedBlob=file;recordedDuration=0;previewBlob(file);status.textContent='Audio file ready ('+Math.max(1,Math.round(file.size/1024))+' KB).';
    });
    start.addEventListener('click',async()=>{
      if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status.textContent='Microphone recording is unavailable here. Use “choose an audio file” below, or open the museum over HTTPS.';return;}
      status.textContent='Requesting microphone access…';start.disabled=true;
      try{
        const mic=await navigator.mediaDevices.getUserMedia({audio:true});
        if(closed||modal!==wrap){mic.getTracks().forEach(track=>track.stop());return;}
        stream=mic;let options={};const mime=preferredRecorderType();if(mime)options.mimeType=mime;
        recorder=new MediaRecorder(stream,options);const chunks=[];
        recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
        recorder.onerror=()=>{status.textContent='Recording failed. Try again or upload an audio file.';cancelRecorder();start.disabled=false;stop.hidden=true;live.hidden=true;};
        recorder.onstop=()=>{
          clearClock();stopTracks();stop.hidden=true;live.hidden=true;start.disabled=false;start.hidden=false;stop.disabled=false;start.textContent='Record again';
          if(closed||modal!==wrap)return;
          const blob=new Blob(chunks,{type:recorder.mimeType||chunks[0]?.type||'audio/webm'});
          if(!blob.size){status.textContent='No audio was captured. Please try again.';return;}
          if(blob.size>MAX_AUDIO_BYTES){status.textContent='Recording exceeds 24 MB. Please try a shorter story.';return;}
          recordedBlob=blob;previewBlob(blob);status.textContent='Recording ready. Listen back before saving.';
        };
        clearPreview();recordedBlob=null;upload.value='';recordStarted=Date.now();recordedDuration=0;
        recorder.start(300);stop.disabled=false;stop.hidden=false;live.hidden=false;start.hidden=true;
        clockText.textContent='0:00';status.textContent='Recording… share what you remember.';
        clock=setInterval(()=>{
          if(!recorder||recorder.state!=='recording')return;
          recordedDuration=Math.floor((Date.now()-recordStarted)/1000);clockText.textContent=formatTime(recordedDuration);
          if(Date.now()-recordStarted>=MAX_AUDIO_MS)recorder.stop();
        },400);
      }catch(error){status.textContent=(error?.name==='NotAllowedError')?'Microphone access was denied. Allow access in your browser or upload a voice memo.':'Unable to use the microphone. Try uploading an audio file instead.';start.disabled=false;stopTracks();}
    });
    stop.addEventListener('click',()=>{if(recorder?.state==='recording')recorder.stop();stop.disabled=true;start.hidden=false;stop.hidden=true;});
    if(note.delivery==='sent'){sendHelp.textContent='This contribution was previously submitted. Sending it again will create a new submission for the curator.';}
    if(!isNew&&note.type==='audio')getAudio(note.id).then(blob=>{if(closed||modal!==wrap)return;if(blob){previewBlob(blob);status.textContent='Current recording. Record again to replace it.';}else status.textContent='Original recording is missing on this device. Upload or record a replacement.';}).catch(()=>{if(!closed)status.textContent='Recording unavailable. Upload or record a replacement.';});
    if(!isNew)wrap.querySelector('.bmn-danger').addEventListener('click',async()=>{if(!confirm('Delete the local copy? If this contribution was sent, it will still remain in the museum curator’s online inbox.'))return;notes=notes.filter(n=>n.id!==note.id);if(note.type==='audio')await deleteAudio(note.id);persist();closeEditor();render();if(admin)renderAdmin();showToast('Contribution deleted from this browser.');});
    async function validateAndSave({willSend}) {
      if(saving)return null;
      sendHelp.textContent='';sendHelp.dataset.error='false';
      const newText=textarea.value.trim();
      if(currentMode==='text'&&!newText){textarea.focus();sendHelp.textContent='Please write your note first.';sendHelp.dataset.error='true';return null;}
      if(currentMode==='audio'&&recorder?.state==='recording'){status.textContent='Stop the recording before continuing.';return null;}
      if(willSend&&!author.value.trim()){author.focus();sendHelp.textContent='Please add your name so the curator knows who shared the story.';sendHelp.dataset.error='true';return null;}
      if(email.value.trim()&&!email.checkValidity()){email.focus();sendHelp.textContent='Please check the email address.';sendHelp.dataset.error='true';return null;}
      let blob=null;
      if(currentMode==='audio'){
        blob=recordedBlob;
        if(!blob&&!isNew&&note.type==='audio')blob=await getAudio(note.id).catch(()=>null);
        if(!blob){status.textContent='Record or upload a story first.';return null;}
        if(blob.size>MAX_AUDIO_BYTES){status.textContent='This recording is too large to save.';return null;}
        if(willSend&&blob.size>MAX_SEND_BYTES){sendHelp.textContent='This recording is too large to send (7 MB limit). Try a shorter recording, or save a draft for now.';sendHelp.dataset.error='true';return null;}
      }
      saving=true;saveButton.disabled=true;wrap.querySelector('.bmn-draft').disabled=true;
      saveButton.textContent=willSend?'Sending…':'Saving…';
      try {
        const previousType=note.type;
        if(currentMode==='audio')await putAudio(note.id,blob);
        note.type=currentMode;note.text=currentMode==='text'?newText.slice(0,750):'';
        note.title=currentMode==='audio'?title.value.trim().slice(0,100):'';
        note.author=author.value.trim().slice(0,60);note.email=email.value.trim().slice(0,120);
        note.kind=currentMode==='text'&&KINDS[kind.value]?kind.value:'memory';
        note.audioMime=currentMode==='audio'?(blob.type||'audio/webm'):'';
        note.durationSec=currentMode==='audio'?recordedDuration:0;
        note.updated=new Date().toISOString();note.status='pending';
        note.delivery='draft';note.sentAt='';
        if(isNew){notes.push(note);isNew=false;}
        if(!persist())throw Error('Browser storage could not save the draft.');
        if(previousType==='audio'&&currentMode!=='audio')await deleteAudio(note.id);
        render();if(admin)renderAdmin();
        return {blob};
      }catch(error){sendHelp.textContent='Unable to save a backup: '+error.message;sendHelp.dataset.error='true';return null;}
      finally {saving=false;saveButton.disabled=false;wrap.querySelector('.bmn-draft').disabled=false;saveButton.textContent=currentMode==='audio'?'Send to Eric':'Send to Eric';}
    }
    wrap.querySelector('.bmn-draft').addEventListener('click',async()=>{
      const saved=await validateAndSave({willSend:false});
      if(!saved)return;
      closeEditor();render();showToast('Draft saved on this device only. Open it again and select “Send to Eric” to share.');
    });
    wrap.querySelector('form').addEventListener('submit',async e=>{
      e.preventDefault();
      if(saving)return;
      const saved=await validateAndSave({willSend:true});
      if(!saved)return;
      saving=true;saveButton.disabled=true;wrap.querySelector('.bmn-draft').disabled=true;
      saveButton.textContent='Sending…';sendHelp.textContent='Uploading your contribution securely to the museum…';
      try{
        await submitToMuseum(note,saved.blob);
        note.delivery='sent';note.sentAt=new Date().toISOString();persist();
        closeEditor();render();if(admin)renderAdmin();showSubmittedConfirmation(note);
      }catch(error){
        sendHelp.dataset.error='true';
        sendHelp.textContent=error.message+' Your draft is still saved on this device. Try “Send to Eric” again when ready.';
        saveButton.textContent=currentMode==='audio'?'Send to Eric':'Send to Eric';
      }finally{saving=false;if(wrap.isConnected){saveButton.disabled=false;wrap.querySelector('.bmn-draft').disabled=false;}}
    });
    wrap._cleanup=()=>{closed=true;cancelRecorder();clearPreview();};
    requestAnimationFrame(()=>{if(currentMode==='text')textarea.focus();else title.focus();});
  }
  function closeEditor(){if(!modal)return;modal._cleanup?.();modal.remove();modal=null;}
  function openAdmin() {
    closeEditor();if(admin)closeAdmin();closeMenus();
    const wrap=document.createElement('div');wrap.className='bmn-admin-backdrop';
    wrap.innerHTML=`<section class="bmn-admin" role="dialog" aria-modal="true" aria-labelledby="bmn-admin-title">
       <header class="bmn-admin-head"><div><div class="bmn-eyebrow">BERGET MUSEUM / CURATOR’S DESK</div><h2 id="bmn-admin-title">Review contributions</h2><p>Review drafts on this device and import contributions. Received online submissions are in your private Netlify Forms inbox.</p></div><button class="bmn-x" type="button" aria-label="Close admin review">${glyph.close}</button></header>
       <div class="bmn-admin-summary"><div class="bmn-stat"><b data-stat="all">0</b><span>Total contributions</span></div><div class="bmn-stat"><b data-stat="pending">0</b><span>Needs review</span></div><div class="bmn-stat"><b data-stat="approved">0</b><span>Approved</span></div><div class="bmn-stat"><b data-stat="audio">0</b><span>Audio stories</span></div></div>
       <div class="bmn-toolbar"><input type="search" class="bmn-search" placeholder="Search people, exhibits, or words…" aria-label="Search contributions" /><select class="bmn-filter" data-filter="status" aria-label="Review status"><option value="all">All statuses</option><option value="pending">Needs review</option><option value="approved">Approved</option><option value="archived">Archived</option></select><select class="bmn-filter" data-filter="type" aria-label="Contribution type"><option value="all">Notes &amp; audio</option><option value="text">Written notes</option><option value="audio">Audio stories</option></select><button type="button" class="bmn-secondary" data-admin-import>Import</button><button type="button" class="bmn-primary" data-admin-export>Export collection</button><a class="bmn-netlify-link" href="https://app.netlify.com/" target="_blank" rel="noopener noreferrer">Received from family ↗</a></div>
       <div class="bmn-results"><p class="bmn-review-note">This workspace shows drafts and recordings saved or imported on THIS device. To see everything your dad, uncle, and other relatives have submitted online, select ‘Received from family’ and open the museum site’s Forms → berget-contributions in Netlify. Approve here only marks a local copy; it does not publish a museum exhibit.</p><div class="bmn-results-list"></div></div>
       <footer class="bmn-admin-foot"><span>Online submissions arrive in Netlify Forms after deployment and form detection are enabled; this panel does not automatically sync them.</span><span>Local workspace</span></footer>
     </section>`;
    root.appendChild(wrap);admin=wrap;
    const search=wrap.querySelector('.bmn-search');search.value=adminFilter.search;
    search.addEventListener('input',()=>{adminFilter.search=search.value.trim().toLocaleLowerCase();renderAdmin();});
    for(const select of wrap.querySelectorAll('[data-filter]')){select.value=adminFilter[select.dataset.filter];select.addEventListener('change',()=>{adminFilter[select.dataset.filter]=select.value;renderAdmin();});}
    wrap.querySelector('.bmn-x').addEventListener('click',closeAdmin);
    wrap.querySelector('[data-admin-import]').addEventListener('click',()=>uploader.click());
    wrap.querySelector('[data-admin-export]').addEventListener('click',()=>exportNotes());
    wrap.addEventListener('pointerdown',e=>{if(e.target===wrap)closeAdmin();});
    renderAdmin();requestAnimationFrame(()=>search.focus());
  }
  function closeAdmin(){if(!admin)return;revokeURLs(adminAudioURLs);admin.remove();admin=null;}
  function renderAdmin() {
    if(!admin)return;
    revokeURLs(adminAudioURLs);
    const stat={all:notes.length,pending:notes.filter(n=>n.status==='pending').length,approved:notes.filter(n=>n.status==='approved').length,audio:notes.filter(n=>n.type==='audio').length};
    for(const [name,value] of Object.entries(stat))admin.querySelector('[data-stat="'+name+'"]').textContent=value;
    const panel=admin.querySelector('.bmn-results-list');panel.replaceChildren();
    const q=adminFilter.search;const selected=notes.filter(n=>{
      if(adminFilter.status!=='all'&&n.status!==adminFilter.status)return false;
      if(adminFilter.type!=='all'&&n.type!==adminFilter.type)return false;
      return !q||[n.text,n.title,n.author,n.imageLabel,n.page,pageName(n.page)].join(' ').toLocaleLowerCase().includes(q);
    }).sort((a,b)=>(b.created||'').localeCompare(a.created||''));
    if(!selected.length){const empty=el('div','bmn-empty');empty.appendChild(el('b','','No contributions found'));empty.appendChild(el('div','','Try another filter, or import a family member’s submissions.'));panel.appendChild(empty);return;}
    const frag=document.createDocumentFragment();
    for(const n of selected){
      const card=el('article','bmn-card');card.dataset.id=n.id;
      if(n.imageSrc){const image=el('img','bmn-card-img');image.src=n.imageSrc;image.alt=n.imageLabel||'Museum photograph';card.appendChild(image);}else{
        const placeholder=el('div','bmn-card-placeholder');placeholder.innerHTML=n.type==='audio'?glyph.microphone:glyph.note;card.appendChild(placeholder);
      }
      const content=el('div','bmn-card-content');const meta=el('div','bmn-card-meta');const statusTag=el('span','bmn-pill',STATUSES[n.status]);statusTag.dataset.status=n.status;meta.appendChild(statusTag);
      meta.appendChild(el('span','',n.type==='audio'?'AUDIO MEMORY':KINDS[n.kind].toUpperCase()));
      meta.appendChild(el('span','',readableDate(n.created)));meta.appendChild(el('span','',n.delivery==='sent'?'✓ Sent to museum':'Saved on this device'));
      content.appendChild(meta);
      content.appendChild(el('h3','',n.type==='audio'?(n.title||'A recorded family memory'):(n.text.slice(0,90)||'Family note')));
      content.appendChild(el('div','bmn-card-meta','By '+(n.author||'Anonymous')+' · '+pageName(n.page)+(n.imageLabel?' · '+n.imageLabel:'')));
      if(n.type==='text')content.appendChild(el('p','',n.text));
      else{
        const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.setAttribute('aria-label','Play family story');content.appendChild(audio);
        const noteMissing=el('div','bmn-card-meta','');content.appendChild(noteMissing);
        getAudio(n.id).then(blob=>{if(!card.isConnected)return;if(blob){audio.src=trackURL(blob,adminAudioURLs);}else noteMissing.textContent='Audio file unavailable in this browser.';}).catch(()=>{if(card.isConnected)noteMissing.textContent='Audio file unavailable in this browser.';});
      }
      const actions=el('div','bmn-card-actions');
      const approve=el('button','',n.status==='approved'?'Return to review':'Approve');approve.type='button';approve.addEventListener('click',()=>{n.status=n.status==='approved'?'pending':'approved';n.updated=new Date().toISOString();persist();renderAdmin();render();});actions.appendChild(approve);
      const archive=el('button','',n.status==='archived'?'Restore to review':'Archive');archive.type='button';archive.addEventListener('click',()=>{n.status=n.status==='archived'?'pending':'archived';n.updated=new Date().toISOString();persist();renderAdmin();render();});actions.appendChild(archive);
      const jump=el('button','','View in museum');jump.type='button';jump.addEventListener('click',()=>{closeAdmin();const slug=n.page.split('#').pop();location.hash='#'+slug;setActive(true);setTimeout(()=>{const positionElement=imageElement(n.imageSrc)||anchorByName(n.anchor);if(positionElement)positionElement.scrollIntoView({block:'center',behavior:'smooth'});},130);});actions.appendChild(jump);
      const send=el('button','','Download item');send.type='button';send.addEventListener('click',()=>exportNotes([n.id]));actions.appendChild(send);
      const edit=el('button','','Edit');edit.type='button';edit.addEventListener('click',()=>{closeAdmin();openEditor(n,false);});actions.appendChild(edit);
      content.appendChild(actions);card.appendChild(content);frag.appendChild(card);
    }
    panel.appendChild(frag);
  }

  for(const button of toggleButtons)button.addEventListener('click',()=>setActive(!active));
  for(const button of document.querySelectorAll('[data-berget-admin-open]'))button.addEventListener('click',openAdmin);
  for(const button of document.querySelectorAll('[data-berget-postit-export]'))button.addEventListener('click',()=>exportNotes());
  for(const button of document.querySelectorAll('[data-berget-postit-import]'))button.addEventListener('click',()=>uploader.click());
  root.querySelector('.bmn-float-review').addEventListener('click',openAdmin);
  tip.querySelector('button').addEventListener('click',()=>{tip.style.display='none';});
  uploader.addEventListener('change',async()=>{
    const file=uploader.files?.[0];if(!file)return;
    try{
      if(file.size>150*1024*1024)throw Error('File is too large to import.');
      const value=JSON.parse(await file.text());const r=await importNotes(value);
      window.alert('Imported '+r.added+' contribution'+(r.added===1?'':'s')+' ('+r.audioAdded+' audio). '+(r.skipped?'Skipped '+r.skipped+' duplicates or incomplete items.':''));
    }catch(error){window.alert('Could not import contributions. '+error.message);}finally{uploader.value='';}
  });
  document.addEventListener('click',onPlacement,true);
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(modal){closeEditor();e.stopPropagation();}else if(admin){closeAdmin();e.stopPropagation();}else if(active){setActive(false);e.stopPropagation();}});
  window.addEventListener('resize',()=>{if(active)render();});
  function routeChange(){const next=pageKey();if(next!==currentPage){currentPage=next;render();}}
  window.addEventListener('hashchange',routeChange);window.addEventListener('popstate',routeChange);
  window.BergetPostit={enable:()=>setActive(true),disable:()=>setActive(false),toggle:()=>setActive(!active),openAdmin,exportNotes,importNotes,getNotes:()=>notes.map(n=>({...n})),refresh:routeChange};
  setActive(false);
})();
