// 플래너로 보기: the whole year on one sheet (12 months x 31 days), like a paper year-at-a-glance planner.
// Records fill the days in each goal's colour; periods are masking-tape bands, milestones are flagged days.
// Data lives in S.plan { theme, hide[], dow{gid:[0-6]}, spans[{id,g,from,to,label}], ev[{id,d,g,label}] }.
const A = window.APP;
const Y = +A.Y0.slice(0, 4);
const MON = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
const DOWK = '일월화수목금토';
// 2027 Korean public holidays (incl. substitute holidays)
const HOL = { '2027-01-01': '신정', '2027-02-06': '설날', '2027-02-07': '설날', '2027-02-08': '설날', '2027-02-09': '대체공휴일', '2027-03-01': '삼일절', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날', '2027-06-06': '현충일', '2027-08-15': '광복절', '2027-08-16': '대체공휴일', '2027-09-14': '추석', '2027-09-15': '추석', '2027-09-16': '추석', '2027-10-03': '개천절', '2027-10-04': '대체공휴일', '2027-10-09': '한글날', '2027-10-11': '대체공휴일', '2027-12-25': '성탄절', '2027-12-27': '대체공휴일' };
const pad = n => String(n).padStart(2, '0');
const key = (m, d) => `${Y}-${pad(m + 1)}-${pad(d)}`;
const dim = m => new Date(Y, m + 1, 0).getDate();
const dowOf = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c).getDay(); };
const addD = (s, n) => { const [a, b, c] = s.split('-').map(Number); const d = new Date(a, b - 1, c + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const clampY = s => s < A.Y0 ? A.Y0 : s > A.Y1 ? A.Y1 : s;
const esc = A.esc;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function plan() {
  const S = A.S; if (!S.plan || typeof S.plan !== 'object' || Array.isArray(S.plan)) S.plan = {};
  const p = S.plan; if (!Array.isArray(p.hide)) p.hide = []; if (!p.dow || typeof p.dow !== 'object') p.dow = {}; if (!Array.isArray(p.ev)) p.ev = [];
  // two periods the goals already imply; editable and removable (an empty list stays empty)
  if (!Array.isArray(p.spans)) p.spans = [{ id: 'jp-h1', g: 'jp', from: Y + '-01-01', to: Y + '-06-30', label: 'JPT 900 준비' }, { id: 'cn-trip', g: 'cn', from: Y + '-06-01', to: Y + '-08-31', label: '선전 여행 준비' }];
  return p;
}

const CSS = `
.pl{position:fixed;inset:0;z-index:62;background:#efe2c4;color:#3b2a14;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;font-family:Pretendard,-apple-system,system-ui,sans-serif;
 padding:calc(env(safe-area-inset-top) + 12px) 10px calc(env(safe-area-inset-bottom) + 24px);opacity:0;transform:scale(.97) translateY(10px);transition:opacity .28s,transform .34s cubic-bezier(.2,.8,.2,1)}
.pl.on{opacity:1;transform:none}
.pl *{box-sizing:border-box}
.pl button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:0;touch-action:manipulation}
.pl .in{max-width:1180px;margin:0 auto}
.pl .hd{display:flex;align-items:flex-start;gap:10px}
.pl h2{margin:0;font-size:22px;letter-spacing:-.6px;font-weight:850}
.pl .th{display:block;margin-top:3px;font:650 14.5px/1.4 inherit;font-family:inherit;color:#7c4a12;text-align:left;border-bottom:1px dashed rgba(124,74,18,.35)}
.pl .th input{font:inherit;color:inherit;background:#fff8e8;border:1px solid #c9a25a;border-radius:6px;padding:2px 6px;width:min(320px,70vw)}
.pl .x{margin-left:auto;flex:none;width:40px;height:40px;border-radius:50%;background:rgba(90,61,18,.1);font-size:17px}
.pl .yb{margin:10px 0 4px;font-size:12.5px;font-weight:650;color:#6b5230;display:flex;justify-content:space-between;gap:8px}
.pl .yr{height:6px;border-radius:3px;background:rgba(90,61,18,.12);overflow:hidden}.pl .yr i{display:block;height:100%;background:linear-gradient(90deg,#c9a25a,#b45309)}
.pl .lg{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 8px}
.pl .lg button{display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:99px;font-size:13px;font-weight:700;background:#fff8e8;border:1.5px solid var(--c);min-height:32px}
.pl .lg button i{width:10px;height:10px;border-radius:50%;background:var(--c)}
.pl .lg button.off{opacity:.38;border-style:dashed;text-decoration:line-through}
.pl .lg button.all{border-color:#8a6a3a}
.pl .tb{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 10px}
.pl .seg{display:inline-flex;background:rgba(90,61,18,.1);border-radius:10px;padding:3px}
.pl .seg button{padding:7px 11px;border-radius:8px;font-size:13px;font-weight:700;color:#6b5230;min-height:34px}
.pl .seg button.on{background:#fff8e8;color:#3b2a14;box-shadow:0 1px 3px rgba(60,30,0,.2)}
.pl .tbtn{padding:8px 12px;border-radius:10px;background:rgba(90,61,18,.1);font-size:13px;font-weight:700;min-height:34px}
.pl .gr{display:grid;grid-template-columns:22px repeat(var(--n),minmax(0,1fr));background:#fffaf0;border:1.5px solid #8a6a3a;border-radius:10px;overflow:hidden;user-select:none;-webkit-user-select:none}
.pl .gr>*{border-right:1px solid rgba(90,61,18,.13);border-bottom:1px solid rgba(90,61,18,.13)}
.pl .mh{font-size:11.5px;font-weight:800;text-align:center;padding:5px 0;background:#f4e6c6;position:sticky;top:0;z-index:2}
.pl .rn{font-size:10px;font-weight:700;color:#8a6a3a;display:grid;place-items:center;background:#f8edd3}
.pl .qe{border-right:2.5px solid #8a6a3a!important}
.pl .c{position:relative;height:21px;padding:0;display:block;width:100%;overflow:hidden;background:#fffaf0}
.pl.zq .c{height:auto;min-height:52px;text-align:left;padding:3px 4px 3px 7px}
.pl .c.sat{background:#eaf1fb}.pl .c.sun{background:#fbeaea}
.pl .c.past:not(.has){background-image:linear-gradient(rgba(120,95,60,.07),rgba(120,95,60,.07))}
.pl .c.nx{background:repeating-linear-gradient(135deg,#e6d8b8 0 3px,#d9c8a2 3px 5px);cursor:default}
.pl .c.hit{box-shadow:inset 0 0 0 1.5px rgba(180,83,9,.35)}
.pl .c.tdy{outline:2.5px solid #dc2626;outline-offset:-2.5px;z-index:1}
.pl .c.tdy::after{content:'';position:absolute;left:0;top:50%;transform:translateY(-50%);border:5px solid transparent;border-left-color:#dc2626}
.pl .c.ms{box-shadow:inset 0 0 0 2px var(--mc)}
.pl .c .dt{position:absolute;right:2px;top:1px;font-size:8px;color:#9a8060}
.pl.zq .c .dt{position:static;display:block;font-size:11px;font-weight:700;color:#6b5230}
.pl.zq .c.sun .dt,.pl.zq .c.hol .dt{color:#b91c1c}.pl.zq .c.sat .dt{color:#1d4ed8}
/* each day: one thick horizontal line, a colour segment per goal done that day (pale segment = a planned routine day) */
.pl .c .ds{position:absolute;left:6px;right:4px;top:50%;height:6px;margin-top:-3px;display:flex;gap:1px;border-radius:3px;overflow:hidden}
.pl .c .ds:empty{display:none}
.pl.zq .c .ds{position:static;margin-top:3px;gap:3px;height:auto;flex-wrap:wrap;overflow:visible;border-radius:0}
.pl .c .ds b{flex:1 1 0;min-width:2px;height:100%;background:var(--c)}
.pl .c .ds b.pl0{opacity:.28}
.pl .c .ds b.fu{opacity:.2}
.pl.zq .c .ds b{flex:none;min-width:0;width:auto;height:auto;opacity:1;border-radius:6px;padding:1px 4px;font-size:11px;font-weight:700;color:#2a1a06;background:color-mix(in srgb,var(--c) 45%,#fff)}
.pl.zq .c .ds b.pl0{background:none;box-shadow:inset 0 0 0 1px var(--c);color:#8a6a3a;opacity:.8}
.pl .c .bd{position:absolute;top:0;bottom:0;width:3px;opacity:.85}
.pl .c .bd.s{top:2px;border-radius:2px 2px 0 0}.pl .c .bd.e{bottom:2px;border-radius:0 0 2px 2px}
.pl.zq .c .bd{width:4px}
.pl .c .bl{display:none}
.pl.zq .c .bl{display:block;font-size:10.5px;font-weight:750;color:#2a1a06;background:color-mix(in srgb,var(--c) 35%,#fff);border-radius:4px;padding:0 4px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl .c .fl{position:absolute;right:1px;bottom:0;font-size:9px;line-height:1}
.pl.zq .c .fl{position:static;display:block;font-size:11px;font-weight:700;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#7c2d12}
.pl .hdl{position:absolute;width:22px;height:16px;z-index:3;touch-action:none;cursor:ns-resize}
.pl .hdl::before{content:'';position:absolute;left:5px;right:5px;top:50%;margin-top:-2.5px;height:5px;border-radius:3px;background:var(--c);box-shadow:0 0 0 1.5px #fffaf0,0 1px 3px rgba(59,42,20,.35)}
.pl .hdl.s{top:-2px}.pl .hdl.e{bottom:-2px}
.pl .c{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.pl.dg .pbody{cursor:grabbing}.pl.dg .c .tp.dg{width:9px!important;background:var(--c);box-shadow:0 0 0 1px #fffaf0}
.pl .dtip{position:fixed;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);z-index:80;background:#3b2a14;color:#fffaf0;padding:7px 14px;border-radius:999px;font-size:13px;font-weight:750;white-space:nowrap;pointer-events:none;box-shadow:0 4px 14px rgba(59,42,20,.35)}
.pl .ft{font-size:10.5px;font-weight:800;text-align:center;padding:6px 0;background:#f4e6c6;color:#6b5230}
.pl .ft.rn{background:#f4e6c6}
.pl .ft small{display:none;font-size:9px;font-weight:600;color:#9a8060}
.pl.zq .ft small{display:block}
.pl em{font-style:normal}
.pl .nt{font-size:12px;color:#7a6040;margin:10px 2px 0;line-height:1.55}
.pl .pop{position:fixed;left:0;right:0;bottom:0;z-index:20;background:#fff8e8;border-top:2px solid #c9a25a;border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(60,30,0,.25);
 max-height:78vh;overflow:auto;padding:14px 16px calc(env(safe-area-inset-bottom) + 18px);transform:translateY(100%);transition:transform .28s cubic-bezier(.2,.8,.2,1);max-width:620px;margin:0 auto}
.pl .pop.on{transform:none}
.pl .pop h3{margin:0 0 2px;font-size:18px;letter-spacing:-.4px}
.pl .pop .sub{font-size:12.5px;color:#8a6a3a;margin-bottom:10px}
.pl .pr{display:flex;align-items:center;gap:8px;padding:9px 0;border-top:1px solid rgba(90,61,18,.12)}
.pl .pr .e{font-size:20px;width:26px;text-align:center}
.pl .pr .t{flex:1;min-width:0;font-size:14px;font-weight:650}
.pl .pr .t small{display:block;font-size:12px;font-weight:500;color:#8a6a3a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl .pb{flex:none;padding:8px 11px;border-radius:10px;font-size:13px;font-weight:750;background:var(--c,#c9a25a);color:#1f1405;min-height:36px}
.pl .pb.g{background:rgba(90,61,18,.1);color:#3b2a14}
.pl .pb.dn{background:none;box-shadow:inset 0 0 0 1.5px var(--c);color:#3b2a14}
.pl .pf{margin-top:10px;padding:10px;border-radius:12px;background:rgba(201,162,90,.15)}
.pl .pf .chips{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
.pl .pf .chips button{padding:6px 9px;border-radius:9px;font-size:13px;font-weight:650;background:#fffaf0;border:1.5px solid var(--c)}
.pl .pf .chips button.on{background:var(--c)}
.pl .pf input{width:100%;font:inherit;font-size:15px;padding:9px 10px;border-radius:9px;border:1.5px solid #c9a25a;background:#fffaf0;color:#3b2a14}
.pl .pf .row{display:flex;gap:6px;margin-top:8px}
.pl .sh{font-size:12.5px;font-weight:800;color:#7c4a12;margin:12px 0 2px}
.pl .sh.tg{display:block;width:100%;text-align:left;padding:8px 0 4px;min-height:32px}
.pl .prog{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:12.5px;font-weight:750;color:#6b4a1c}
.pl .prog i{flex:none;width:22px;height:22px;border-radius:50%;background:conic-gradient(#e0a526 calc(var(--p)*360deg),rgba(90,61,18,.14) 0);-webkit-mask:radial-gradient(circle,transparent 6px,#000 6.5px);mask:radial-gradient(circle,transparent 6px,#000 6.5px)}
.pl .prog.hit{color:#a05a00}
.pl .pr .why{display:inline-block;font-size:10.5px;font-weight:750;padding:1px 6px;border-radius:6px;margin-left:5px;vertical-align:1px;background:color-mix(in srgb,var(--c) 22%,#fff);color:#4a3210}
.pl .ck{flex:none;width:40px;height:40px;border-radius:50%;box-shadow:inset 0 0 0 2.5px var(--c);display:grid;place-items:center;font-size:17px;font-weight:900;color:transparent;transition:transform .15s}
.pl .ck:active{transform:scale(.9)}
.pl .ck.on{background:var(--c);box-shadow:none;color:#1f1405}
.pl .pr.just .ck{animation:plck .45s cubic-bezier(.3,1.6,.5,1)}
@keyframes plck{0%{transform:scale(.6)}100%{transform:none}}
.pl .pr.dn .t{color:#8a6a3a}
.pl .qall{width:100%;margin:2px 0 6px;min-height:44px;font-size:14px}
.pl .dw{display:flex;gap:4px;flex-wrap:wrap}
.pl .dw button{width:34px;height:34px;border-radius:9px;font-size:13px;font-weight:750;background:#fffaf0;border:1.5px solid var(--c)}
.pl .dw button.on{background:var(--c)}
@media (min-width:760px){.pl .ft small{display:block}.pl .c{height:24px}.pl .c .ds{height:7px;margin-top:-3.5px}.pl .gr{grid-template-columns:30px repeat(var(--n),minmax(0,1fr))}.pl .rn{font-size:11px}}
/* ===== v2 look: a paper year planner ===== */
.pl{background:#efe2c4 radial-gradient(120% 60% at 50% 0%,#f7ecd2 0%,#efe2c4 60%,#e6d4ad 100%)}
.pl h2{font-size:26px;letter-spacing:-1px}
.pl .th{font-size:16px;font-weight:750;color:#8a3f0c;border-bottom:2px solid rgba(180,83,9,.35);padding-bottom:1px;font-style:italic}
.pl .hero{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;margin:14px 0 6px;padding:12px 14px;border-radius:16px;background:#fffaf0;border:1.5px solid #c9a25a;box-shadow:0 2px 0 #c9a25a,0 8px 22px rgba(90,61,18,.12)}
.pl .hero .big{display:flex;flex-direction:column;align-items:flex-start;line-height:1}
.pl .hero .big b{font-size:42px;font-weight:900;letter-spacing:-2px;color:#b45309;font-variant-numeric:tabular-nums}
.pl .hero .big small{font-size:12px;font-weight:750;color:#8a6a3a;margin-top:3px}
.pl .hero .st{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.pl .hero .st span{display:flex;flex-direction:column;align-items:center;padding:6px 2px;border-radius:10px;background:#f6ead0;font-size:10.5px;font-weight:700;color:#8a6a3a;text-align:center}
.pl .hero .st b{font-size:17px;font-weight:850;color:#3b2a14;font-variant-numeric:tabular-nums;letter-spacing:-.5px}
.pl .rul{margin:8px 0 2px}
.pl .rul svg{display:block;width:100%;height:22px}
.pl .rul .mo{display:flex;justify-content:space-between;font-size:9.5px;font-weight:750;color:#9a8060;padding:0 1px}
.pl .tapes{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px}
.pl .tapes button{position:relative;padding:5px 12px;font-size:12.5px;font-weight:750;color:#2a1a06;background:color-mix(in srgb,var(--c) 42%,transparent);transform:rotate(-1.2deg);clip-path:polygon(0 8%,4% 0,8% 10%,12% 0,100% 0,96% 50%,100% 100%,88% 92%,84% 100%,0 100%,4% 50%)}
.pl .tapes button:nth-child(2n){transform:rotate(1deg)}
.pl .gr{border:2px solid #8a6a3a;border-radius:12px;box-shadow:0 3px 0 #b8955a,0 10px 30px rgba(90,61,18,.18)}
.pl .qh{font-size:10.5px;font-weight:850;text-align:center;padding:5px 2px;background:#8a6a3a;color:#fff3da;letter-spacing:-.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl .qh small{font-weight:700;opacity:.8;margin-left:3px}
.pl .qh.now{background:#b45309}
.pl .c{height:24px}
.pl .c.fut{background:#fffdf7}
.pl .c.sat.fut{background:#f1f5fc}.pl .c.sun.fut{background:#fcf1f1}
.pl .c .dt{font-size:7.5px;top:0;right:1px;color:#b59b74}
/* the day ring: arc = share of today's target, one colour per goal done; gold heart when it is a 1% day */
.pl .c .rg{position:absolute;left:50%;top:50%;width:15px;height:15px;margin:-7.5px 0 0 -7.5px;border-radius:50%;background:var(--g);-webkit-mask:radial-gradient(circle,transparent 3.3px,#000 3.8px);mask:radial-gradient(circle,transparent 3.3px,#000 3.8px);z-index:1}
.pl .c .hz{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#f59e0b;box-shadow:0 0 0 1px #fffaf0,0 0 6px rgba(245,158,11,.9);z-index:2}
.pl .c .pn{position:absolute;left:50%;top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;border:1.5px dotted var(--c);opacity:.55;z-index:1}
.pl .c .ms0{position:absolute;left:50%;top:50%;width:4px;height:2px;margin:-1px 0 0 -2px;border-radius:1px;background:rgba(120,95,60,.28)}
.pl .c .ds{display:none}
.pl.zq .c .ds{display:flex}
.pl.zq .c .rg,.pl.zq .c .hz{left:auto;right:4px;top:4px;margin:0}
.pl.zq .c .hz{right:8.5px;top:8.5px}
.pl.zq .c .pn{left:auto;right:6px;top:6px;margin:0}
.pl .c.tdy{outline:3px solid #dc2626;outline-offset:-3px;animation:tdy 1.6s ease-in-out infinite}
@keyframes tdy{50%{outline-color:rgba(220,38,38,.35)}}
/* washi tape: translucent, with torn ends */
.pl .c .bd{display:none}
.pl .c .tp{position:absolute;top:0;bottom:0;width:5px;background:color-mix(in srgb,var(--c) 70%,transparent);z-index:0}.pl.zq .c .tp{width:7px}.pl .c.has.hit{box-shadow:none}
.pl .c .tp::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.22) 0 2px,transparent 2px 5px)}
.pl .c .tp.s{top:2px;clip-path:polygon(0 30%,20% 0,40% 25%,60% 0,80% 30%,100% 5%,100% 100%,0 100%)}
.pl .c .tp.e{bottom:2px;clip-path:polygon(0 0,100% 0,100% 75%,80% 100%,60% 70%,40% 100%,20% 75%,0 95%)}
.pl .c .tp.s.e{clip-path:polygon(0 30%,20% 0,40% 25%,60% 0,80% 30%,100% 5%,100% 75%,80% 100%,60% 70%,40% 100%,20% 75%,0 95%)}
.pl .c .fl{right:0;bottom:auto;top:-1px;font-size:10px;z-index:3;filter:drop-shadow(0 1px 0 #fffaf0)}
.pl.zq .c .fl{top:auto}
.pl .c.ms{box-shadow:inset 0 0 0 2px var(--mc),inset 0 0 0 4px rgba(255,250,240,.7)}
/* ink-in when the planner opens */
.pl.ink .c.has .rg,.pl.ink .c.has .hz{animation:ink .42s cubic-bezier(.2,.9,.3,1.4) both;animation-delay:calc(var(--i,0) * 4ms)}
@keyframes ink{from{transform:scale(0);opacity:0}}
/* month footer: a little bar + stamp for strong months */
.pl .ft{padding:5px 1px 6px}
.pl .ft .fb{display:block;height:4px;margin:3px 3px 0;border-radius:2px;background:rgba(90,61,18,.15);overflow:hidden}
.pl .ft .fb i{display:block;height:100%;background:#b45309;border-radius:2px}
.pl .ft.gd{color:#92400e;background:#fbe7b5}
.pl .ft.gd::before{content:'🏅';display:block;font-size:11px;line-height:1.1}
@media (min-width:760px){.pl .c{height:26px}.pl .c .rg{width:17px;height:17px;margin:-8.5px 0 0 -8.5px}.pl .hero .big b{font-size:52px}.pl .qh{font-size:12px}}
@media (prefers-reduced-motion:reduce){.pl .pr.just .ck{animation:none}.pl,.pl .pop{transition:none}.pl.ink .c.has .rg,.pl.ink .c.has .hz,.pl .c.tdy{animation:none}}
/* ===== v3: month calendars like a phone calendar app (light paper cards, one thick bar per goal) ===== */
.pl{background:#f6f3ec;color:#2b2f36}
.pl h2{color:#1f2328}
.pl .th{color:#b45309;border-bottom-color:rgba(251,191,36,.35);font-style:normal}
.pl .th input{background:#ffffff;border-color:#d6d0c4;color:#1f2328}
.pl .x{background:#ebe6dc;color:#2b2f36}
.pl .hero{background:#ffffff;border:1px solid #e3ddd1;box-shadow:none}
.pl .hero .big b{color:#b45309}.pl .hero .big small{color:#6b7280}
.pl .hero .st span{background:#f1ede5;color:#6b7280}.pl .hero .st b{color:#1f2328}
.pl .rul .mo{color:#9a948a}
.pl .lg button{background:#ffffff;color:#2b2f36}
.pl .lg button.all{border-color:#b8b1a3}
.pl .seg{background:#ebe6dc}.pl .seg button{color:#6b7280}.pl .seg button.on{background:#ffffff;color:#1f2328;box-shadow:none}
.pl .tbtn{background:#ffffff;color:#2b2f36}
.pl .nt{color:#6b7280}
.pl .mg{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:18px 16px;margin-top:4px}
.pl .mg.zm{grid-template-columns:1fr}
.pl .qt{grid-column:1/-1;font-size:13px;font-weight:800;color:#6b7280;padding:10px 2px 0;border-top:1px solid #e7e2d8}
.pl .qt b{color:#1f2328;font-size:15px;margin-right:2px}.pl .qt.now b{color:#b45309}.pl .qt small{font-weight:650;color:#9a948a;margin-left:6px}
.pl .mo .mt{display:flex;align-items:center;gap:8px;margin:0 2px 6px}
.pl .mo .mt b{font-size:17px;font-weight:850;color:#1f2328}.pl .mo.now .mt b{color:#2563eb}
.pl .mo .mt small{font-size:12px;font-weight:750;color:#6b7280}
.pl .mo .mp{flex:1;max-width:120px;height:5px;border-radius:3px;background:#e7e2d8;overflow:hidden}.pl .mo .mp i{display:block;height:100%;background:#22c55e;border-radius:3px}.pl .mo .mp.gd i{background:#fbbf24}
.pl .wk{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;margin-bottom:3px}
.pl .wk span{text-align:center;font-size:11px;font-weight:700;color:#9a948a}.pl .wk .su{color:#dc2626}.pl .wk .sa{color:#2563eb}
.pl .d7{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.pl .mg .c{box-shadow:0 0 0 1px #ebe5da;position:relative;display:flex;flex-direction:column;align-items:stretch;text-align:left;width:auto;height:auto;min-height:64px;padding:4px 4px 6px;border-radius:7px;background:#ffffff;background-image:none;overflow:hidden;outline:0;animation:none;border:0}
.pl .mg.zm .c{min-height:104px}
.pl .mg .c::after{content:none}
.pl .mg .c.sat,.pl .mg .c.sun,.pl .mg .c.past{background:#ffffff;background-image:none}
.pl .mg .c.fut{background:#fcfbf8}
.pl .mg .c.ot{background:#ede9e0;cursor:default}
.pl .mg .c .n{font-size:12px;font-weight:750;color:#2b2f36;line-height:1;margin:1px 0 5px 2px;align-self:flex-start;padding:0}
.pl .mg .c.sun .n{color:#dc2626}.pl .mg .c.sat .n{color:#2563eb}.pl .mg .c.ot .n{color:#cbc5b9}
.pl .mg .c.fut .n{opacity:.75}
.pl .mg .c.hit .n{background:#fbbf24;color:#1a1306;border-radius:999px;padding:2px 5px;margin:-1px 0 4px 0;opacity:1}
.pl .mg .c.tdy{box-shadow:inset 0 0 0 2px #2563eb}
.pl .mg .c .bs{display:flex;flex-direction:column;gap:3px}
.pl .mg .c .bs b{position:relative;display:block;height:7px;border-radius:2px;background:var(--c)}
.pl .mg.zm .c .bs b{height:auto;min-height:16px;padding:1px 4px;border-radius:4px}
.pl .mg .c .bs b em{display:block;font-size:10.5px;font-weight:750;color:#0b0b0c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:14px}
.pl .mg .c .bs b.pl0{background:transparent;box-shadow:inset 0 0 0 1.5px var(--c);opacity:.6}
.pl .mg .c .bs b.pl0.miss{opacity:.3}
.pl .mg .c .bs b.pl0 em{color:var(--c)}
.pl .mg .c .bs b.tp{position:relative;top:auto;bottom:auto;left:auto;width:auto;clip-path:none;background:repeating-linear-gradient(135deg,var(--c) 0 3px,color-mix(in srgb,var(--c) 45%,#ffffff) 3px 6px);z-index:0}
.pl .mg .c .bs b.tp::after{content:none}
.pl .mg .c .bs b.tp em{color:#1f2328;text-shadow:0 0 3px #fff,0 0 2px #fff}
.pl .mg .c .mr{position:absolute;right:4px;top:3px;font-size:10.5px;font-weight:800;color:#2563eb;line-height:1.2}
.pl .mg .c .fl{position:absolute;right:3px;top:3px;bottom:auto;font-size:10px;filter:none}.pl .mg .c:has(.fl) .mr{right:17px}
.pl .mg .c.ms{box-shadow:inset 0 0 0 1.5px #f59e0b}.pl .mg .c.ms.tdy{box-shadow:inset 0 0 0 2px #2563eb}
.pl .mg .c .hn{font-size:9.5px;font-weight:700;color:#dc2626;margin:-3px 0 3px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl .mg .c .ml{font-size:10px;font-weight:750;color:#b45309;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl .mg .hdl{top:50%;bottom:auto;margin-top:-9px;width:16px;height:18px;cursor:ew-resize}
.pl .mg .hdl::before{left:50%;right:auto;width:5px;margin-left:-2.5px;top:2px;bottom:2px;height:auto;margin-top:0;box-shadow:0 0 0 1.5px #f6f3ec}
.pl .mg .hdl.s{left:-5px}.pl .mg .hdl.e{right:-5px;left:auto}
.pl.dg .mg .c .tp.dg{width:auto!important;box-shadow:0 0 0 1.5px #1f2328}
@media (min-width:760px){.pl .mg .c{min-height:70px}.pl .mg .c .bs b{height:8px}}
.pl .pop{background:#ffffff;border-top-color:#e3ddd1;color:#2b2f36;box-shadow:0 -10px 40px rgba(0,0,0,.14)}
.pl .pop .sub,.pl .pr .t small,.pl .pr.dn .t{color:#6b7280}
.pl .pr{border-top-color:#e7e2d8}
.pl .pb{color:#0b0b0c}.pl .pb.g{background:#e7e2d8;color:#2b2f36}.pl .pb.dn{color:#2b2f36}
.pl .pf{background:#f1ede5}.pl .pf .chips button{background:#ffffff;color:#2b2f36}.pl .pf .chips button.on{color:#0b0b0c}
.pl .pf input{background:#f6f3ec;border-color:#d6d0c4;color:#1f2328}
.pl .sh{color:#b45309}.pl .prog{color:#4b5060}.pl .prog.hit{color:#b45309}
.pl .pr .why{background:color-mix(in srgb,var(--c) 30%,#ffffff);color:#1f2328}
.pl .ck.on{color:#0b0b0c}
.pl .dw button{background:#ffffff;color:#2b2f36}.pl .dw button.on{color:#0b0b0c}
.pl .dtip{background:#1f2328;color:#fff}
`;

let popMore = false, lastQk = null;
let inkOnce = false, host = null, root = null, ov = null, zoom = 0, drag = null, popD = null, form = null, onKey = null, hist = false;

function dayMap() {
  const by = new Map();
  for (const l of A.S.logs) { if (!l || !l.d || l.d < A.Y0 || l.d > A.Y1) continue; let s = by.get(l.d); if (!s) by.set(l.d, s = new Map()); if (!s.has(l.g)) s.set(l.g, l); }
  return by;
}
function marks(p) {
  const m = new Map(), add = (d, x) => { if (!m.has(d)) m.set(d, []); m.get(d).push(x); };
  for (const g of A.GOALS) for (const ms of g.ms || []) { const d = A.S.ms[g.id + '.' + ms.id]; if (d) add(d, { g: g.id, label: ms.t, done: 1 }); }
  for (const e of p.ev) if (e && e.d) add(e.d, { g: e.g, label: e.label, id: e.id });
  add(Y + '-12-31', { g: '', label: '💌 편지 개봉', fixed: 1 }); if (!A.S.set.mine && A.G.jp) add(Y + '-06-30', { g: 'jp', label: 'JPT 900 마감', fixed: 1 });
  return m;
}

function render() {
  if (!ov) return;
  const p = plan(), t = A.today(), by = dayMap(), mk = marks(p), hide = new Set(p.hide), vis = A.GOALS.filter(g => !hide.has(g.id));
  const T = A.S.set.daily || 3, months = zoom ? [0, 1, 2].map(i => (zoom - 1) * 3 + i) : [...Array(12).keys()];
  ov.classList.remove('zq');
  const di = Math.max(0, Math.min(365, A.diffD(A.Y0, t) + 1)), left = 365 - di;
  let h = `<div class="in"><div class="hd"><div><h2>🗓️ ${Y} 플래너</h2><button class="th" data-theme aria-label="올해의 테마 바꾸기">${esc(p.theme || Y + ': 매일 1%, 실행과 기록의 해')}</button></div><button class="x" data-close aria-label="플래너 닫기">✕</button></div>`;
  { let filled = 0, hitN = 0; for (const [d, x] of by) if (d <= t) { filled++; if (x.size >= T) hitN++; }
    let gi = 1; try { const se = A.series(); gi = se.length ? se[se.length - 1].v : 1; } catch (_) { }
    let stk = 0; try { stk = A.streak(); } catch (_) { }

    h += '<div class="hero"><div class="big"><b>' + (t < A.Y0 ? 'D-' + A.diffD(t, A.Y0) : t > A.Y1 ? '365' : di) + '</b><small>' + (t < A.Y0 ? Y + '년까지' : t > A.Y1 ? '완주 🎉' : '/ 365일, 남은 ' + left + '일') + '</small></div><div class="st"><span><b>' + filled + '</b>채운 날</span><span><b>' + hitN + '</b>1% 달성</span><span><b>' + stk + '</b>연속</span><span><b>' + gi.toFixed(2) + '</b>성장 배수</span></div></div>';
    let ru = '', x0 = 0; for (let i = 0; i < 365; i++) { const d = addD(A.Y0, i), x = by.get(d); let f;
      if (d > t) f = 'rgba(0,0,0,.06)'; else if (!x) f = 'rgba(0,0,0,.13)'; else if (x.size >= T) f = '#fbbf24'; else f = 'rgba(34,197,94,' + (.35 + .45 * Math.min(1, x.size / T)).toFixed(2) + ')';
      ru += '<rect x="' + i + '" y="' + (d > t ? 7 : 3) + '" width=".82" height="' + (d > t ? 8 : 16) + '" rx=".3" fill="' + f + '"/>'; if (d === t) x0 = i; }
    if (t >= A.Y0 && t <= A.Y1) ru += '<path d="M' + (x0 + .4) + ' 22 l-3 -4 h6z" fill="#2563eb"/>';
    h += '<div class="rul" aria-hidden="true"><svg viewBox="0 0 365 22" preserveAspectRatio="none">' + ru + '</svg><div class="mo">' + MON.map(x => '<span>' + x.replace('월', '') + '</span>').join('') + '</div></div>'; }
  h += `<div class="lg" role="group" aria-label="목표별로 보기">${A.GOALS.map(g => `<button style="--c:${g.c}" class="${hide.has(g.id) ? 'off' : ''}" data-lg="${g.id}" aria-pressed="${!hide.has(g.id)}"><i></i>${esc(g.e)} ${esc(g.n)}</button>`).join('')}${hide.size ? '<button class="all" data-lg="*">모두 보기</button>' : ''}</div>`;
  { const tp = p.spans.filter(s => s && !hide.has(s.g)); if (tp.length) h += '<div class="tapes">' + tp.map(s => '<button data-d="' + s.from + '" style="--c:' + ((A.G[s.g] || {}).c || '#c9a25a') + '">' + esc(s.label || '') + ' ' + (+s.from.slice(5, 7)) + '/' + (+s.from.slice(8)) + '~' + (+s.to.slice(5, 7)) + '/' + (+s.to.slice(8)) + '</button>').join('') + '</div>'; }
  h += `<div class="tb"><div class="seg" role="group" aria-label="확대">${['전체', '1분기', '2분기', '3분기', '4분기'].map((s, i) => `<button class="${zoom === i ? 'on' : ''}" data-z="${i}" aria-pressed="${zoom === i}">${s}</button>`).join('')}</div><button class="tbtn" data-dow>🔁 루틴 요일</button><button class="tbtn" data-exp>🖼️ 포스터 저장</button></div>`;
  /* v3: each month is a phone-calendar month (weeks of 7), each day a dark card with one thick bar per goal done,
     striped bars = focus periods, outlined bars = planned routine days, "+N" when more than fit */
  const spanAt = d => p.spans.filter(s => s && !hide.has(s.g) && s.from <= d && d <= s.to);
  const MAXB = zoom ? 7 : 4, QN = ['씨앗', '뿌리', '줄기', '열매'];
  const pctOf = (a, b) => { let el = 0, ok = 0; for (let d = a; d <= b && d <= t; d = addD(d, 1)) { el++; const x = by.get(d); if (!x) continue; if (hide.size) { if (vis.some(g => x.has(g.id))) ok++; } else if (x.size >= T) ok++; } return [el, ok]; };
  h += '<div class="mg' + (zoom ? ' zm' : '') + '">';
  let lastQ = -1;
  for (const m of months) {
    const q = Math.floor(m / 3), ma = key(m, 1), mb = key(m, dim(m));
    if (q !== lastQ) { lastQ = q; const qa = key(q * 3, 1), qb = key(q * 3 + 2, dim(q * 3 + 2)), [el, ok] = qa > t ? [0, 0] : pctOf(qa, qb);
      h += '<div class="qt' + (t >= qa && t <= qb ? ' now' : '') + '"><b>' + (q + 1) + '분기</b> ' + QN[q] + (el ? ' <small>1% 달성 ' + ok + '/' + el + '일 · ' + Math.round(ok / el * 100) + '%</small>' : '') + '</div>'; }
    const [el, ok] = ma > t ? [0, 0] : pctOf(ma, mb), pc = el ? Math.round(ok / el * 100) : 0;
    h += '<section class="mo' + (ma <= t && t <= mb ? ' now' : '') + '" aria-label="' + MON[m] + '"><div class="mt"><b>' + MON[m] + '</b>' + (el ? '<span class="mp' + (el >= 7 && pc >= 70 ? ' gd' : '') + '"><i style="width:' + pc + '%"></i></span><small>' + pc + '% · ' + ok + '/' + el + '일</small>' : '') + '</div>';
    h += '<div class="wk" aria-hidden="true">' + [...DOWK].map((c, i) => '<span class="' + (i === 0 ? 'su' : i === 6 ? 'sa' : '') + '">' + c + '</span>').join('') + '</div><div class="d7">';
    const w0 = dowOf(ma), nd = dim(m), pdm = new Date(Y, m, 0).getDate(), cells = Math.ceil((w0 + nd) / 7) * 7;
    for (let i = 0; i < cells; i++) {
      const day = i - w0 + 1;
      if (day < 1 || day > nd) { h += '<div class="c ot" aria-hidden="true"><span class="n">' + (day < 1 ? pdm + day : day - nd) + '</span></div>'; continue; }
      const d = key(m, day), w = dowOf(d), hol = HOL[d], done = by.get(d), past = d <= t, bars = []; let n = 0;
      spanAt(d).forEach(sp => { const c = (A.G[sp.g] || {}).c || '#c9a25a';
        bars.push('<b class="tp' + (drag && drag.s === sp ? ' dg' : '') + '" style="--c:' + c + '">' + (zoom ? '<em>' + esc(sp.label || '') + '</em>' : '') + (sp.from === d ? '<u class="hdl s" data-sp="' + sp.id + '" data-e="from" aria-label="' + esc(sp.label) + ' 시작일 옮기기"></u>' : '') + (sp.to === d ? '<u class="hdl e" data-sp="' + sp.id + '" data-e="to" aria-label="' + esc(sp.label) + ' 종료일 옮기기"></u>' : '') + '</b>'); });
      for (const g of vis) if (done && done.has(g.id)) { n++; bars.push('<b style="--c:' + g.c + '">' + (zoom ? '<em>' + esc(g.e) + ' ' + esc(g.n) + '</em>' : '') + '</b>'); }
      for (const g of vis) if (!(done && done.has(g.id)) && (p.dow[g.id] || []).includes(w)) bars.push('<b class="pl0' + (past ? ' miss' : '') + '" style="--c:' + g.c + '">' + (zoom ? '<em>' + esc(g.e) + ' ' + esc(g.n) + '</em>' : '') + '</b>');
      const more = bars.length - MAXB, hit = (done ? done.size : 0) >= T, ms = (mk.get(d) || []).filter(x => !hide.has(x.g));
      const cls = 'c' + (past ? ' past' : ' fut') + (w === 6 ? ' sat' : '') + (w === 0 || hol ? ' sun' : '') + (hol ? ' hol' : '') + (n ? ' has' : '') + (hit && !hide.size ? ' hit' : '') + (d === t ? ' tdy' : '') + (ms.length ? ' ms' : '');
      const lab = (m + 1) + '월 ' + day + '일 ' + DOWK[w] + '요일' + (hol ? ' ' + hol : '') + (n ? ', 기록 ' + n + '개' : '') + (ms.length ? ', ' + ms.map(x => x.label).join(', ') : '') + (d === t ? ', 오늘' : '');
      h += '<button class="' + cls + '" data-d="' + d + '" aria-label="' + esc(lab) + '"><span class="n">' + day + '</span>' + (zoom && hol ? '<span class="hn">' + esc(hol) + '</span>' : '') + (ms.length ? '<span class="fl">' + (ms[0].done ? '★' : '🚩') + '</span>' : '')
        + '<span class="bs">' + (more > 0 ? bars.slice(0, MAXB) : bars).join('') + '</span>' + (more > 0 ? '<span class="mr">+' + more + '</span>' : '') + (zoom && ms.length ? '<span class="ml">' + esc(ms.map(x => x.label).join(' · ')) + '</span>' : '') + '</button>';
    }
    h += '</div></section>';
  }
  h += '</div><p class="nt">' + (hide.size ? '선택한 목표만 보여요' : '하루 ' + T + '개 영역 이상 채우면 날짜에 금빛 표시') + ' · 색 막대 = 그날 한 목표 · 빗금 막대 = 집중 기간 (끝의 손잡이를 끌어 늘이고 줄이기, 꾹 눌러 끌면 통째로 옮기기) · 테두리만 있는 막대 = 계획한 루틴 요일 · 빈 날을 꾹 눌러 끌면 새 기간 · 🚩 마일스톤 · ★ 달성 · 날짜를 누르면 그날 기록</p></div>';
  ov.querySelector('.pbody').innerHTML = h; ov.classList.toggle('ink', inkOnce); if (inkOnce) { inkOnce = false; setTimeout(() => ov && ov.classList.remove('ink'), 2400); }
  if (popD === '__dow') drawDow(); else if (popD && popD !== '__exp') drawPop();
}

/* ===== the day popover ===== */
function pop() { let el = ov.querySelector('.pop'); if (!el) { el = document.createElement('div'); el.className = 'pop'; el.setAttribute('role', 'dialog'); ov.appendChild(el); } return el; }
function openPop(d) { popD = d; form = null; popMore = false; lastQk = null; drawPop(); requestAnimationFrame(() => { const el = ov.querySelector('.pop'); el && el.classList.add('on'); el && el.querySelector('button') && el.querySelector('button').focus({ preventScroll: true }); }); }
function closePop() { popD = null; form = null; const el = ov && ov.querySelector('.pop'); if (el) { el.classList.remove('on'); setTimeout(() => { if (!popD) el.remove(); }, 300); } }
function drawPop() {
  const d = popD, p = plan(), t = A.today(), el = pop(), hide = new Set(p.hide), w = dowOf(d), by = dayMap().get(d), mk = (marks(p).get(d) || []);
  const [, mm, dd] = d.split('-').map(Number);
  let h = `<h3>${mm}월 ${dd}일 (${DOWK[w]})${HOL[d] ? ' · ' + esc(HOL[d]) : ''}</h3><div class="sub">${d === t ? '오늘' : d < t ? A.diffD(d, t) + '일 전' : A.diffD(t, d) + '일 뒤'}${by ? ' · 기록 ' + by.size + '/' + (A.S.set.daily || 3) + '개 영역' : ''}</div>`;
  /* the day's assigned goals (routine weekday, a period running through it, a milestone that day) come first and check off in one tap */
  const T = A.S.set.daily || 3, n = by ? by.size : 0, vis = A.GOALS.filter(g => !hide.has(g.id));
  const why = g => { const r = []; if ((p.dow[g.id] || []).includes(w)) r.push('🔁 루틴');
    for (const s of p.spans) if (s && s.g === g.id && s.from <= d && d <= s.to) r.push('▮ ' + (s.label || '기간'));
    for (const x of mk) if (x.g === g.id) r.push((x.done ? '★ ' : '🚩 ') + x.label); return r; };
  const row = (g, r) => { const l = by && by.get(g.id), mon = g.monthly && A.savedIn(d.slice(0, 7)); let right = '', sub;
    if (l) { sub = '✓ ' + A.summ(g, l); right = `<button class="ck on" style="--c:${g.c}" data-edit="${l.id}" aria-label="${esc(g.n)} 완료됨, 기록 보기">✓</button>`; }
    else if (d <= t) { sub = mon ? '이번 달 저축 완료' : g.lead.txt; right = mon ? '' : `<button class="pb g" data-more="${g.id}" aria-label="${esc(g.n)} 자세히 기록">자세히</button><button class="ck" style="--c:${g.c}" data-qk="${g.id}" aria-label="${esc(g.n)} 이날 완료로 체크">✓</button>`; }
    else sub = r.length ? '계획된 날' : g.lead.txt;
    const tag = r.slice(0, 2).map(x => `<span class="why" style="--c:${g.c}">${esc(x.length > 14 ? x.slice(0, 13) + '…' : x)}</span>`).join('');
    return `<div class="pr${l ? ' dn' : ''}${l && lastQk === g.id ? ' just' : ''}"><span class="e" aria-hidden="true">${esc(g.e)}</span><div class="t">${esc(g.n)}${tag}<small>${esc(sub)}</small></div>${right}</div>`; };
  const asg = vis.map(g => [g, why(g)]).filter(x => x[1].length), rest = vis.filter(g => !asg.some(x => x[0] === g));
  if (d <= t) h += `<div class="prog${n >= T ? ' hit' : ''}"><i style="--p:${Math.min(1, n / T)}"></i><span>${n >= T ? '🔥 1% 달성한 날이에요 (' + n + '개 영역)' : n + '/' + T + ' 영역, ' + (T - n) + '개 더 채우면 1% 달성'}</span></div>`;
  if (asg.length) {
    h += `<div class="sh">${d <= t ? '이날 할 일' : '이날 계획'} ${asg.length}개</div>`;
    const todo = d <= t ? asg.filter(([g]) => !(by && by.get(g.id)) && !g.monthly) : [];
    if (todo.length >= 2) h += `<button class="pb qall" data-qall="${todo.map(x => x[0].id).join(',')}">✓ 남은 ${todo.length}개 모두 완료</button>`;
    for (const [g, r] of asg) h += row(g, r);
    if (rest.length) { h += `<button class="sh tg" data-pmore aria-expanded="${popMore}">다른 목표 ${rest.length}개 ${popMore ? '▴' : '▾'}</button>`; if (popMore) for (const g of rest) h += row(g, []); }
  } else for (const g of rest) h += row(g, []);
  if (mk.length) { h += `<div class="sh">마일스톤</div>`; for (const x of mk) h += `<div class="pr"><span class="e">${x.done ? '★' : '🚩'}</span><div class="t">${esc(x.label)}<small>${esc((A.G[x.g] || {}).n || '')}${x.done ? ' · 달성' : ''}</small></div>${x.id ? `<button class="pb g" data-evdel="${x.id}" aria-label="${esc(x.label)} 지우기">지우기</button>` : ''}</div>`; }
  const sp = p.spans.filter(s => s.from <= d && d <= s.to);
  if (sp.length) { h += `<div class="sh">기간</div>`; for (const s of sp) h += `<div class="pr"><span class="e" style="color:${(A.G[s.g] || {}).c}">▮</span><div class="t">${esc(s.label)}<small>${s.from.slice(5).replace('-', '/')} ~ ${s.to.slice(5).replace('-', '/')} · ${A.diffD(s.from, s.to) + 1}일</small></div><button class="pb g" data-sprn="${s.id}">이름</button><button class="pb g" data-spdel="${s.id}" aria-label="${esc(s.label)} 기간 지우기">지우기</button></div>`; }
  if (form) {
    const gs = A.GOALS.map(g => `<button style="--c:${g.c}" class="${form.g === g.id ? 'on' : ''}" data-fg="${g.id}" aria-pressed="${form.g === g.id}">${esc(g.e)} ${esc(g.n)}</button>`).join('');
    h += `<div class="pf"><b>${form.k === 'ev' ? '🚩 마일스톤 추가' : form.k === 'rn' ? '기간 이름 바꾸기' : '▮ 기간(띠) 추가'}</b>${form.k === 'rn' ? '' : `<div class="chips">${gs}</div>`}<input id="plIn" maxlength="30" placeholder="${form.k === 'ev' ? '예: 정기시험, 대회 접수 마감' : '예: 대회 준비, 이력서 집중'}" value="${esc(form.label || '')}" aria-label="이름">
     ${form.k === 'sp' ? `<div class="sub" style="margin:6px 0 0">${form.to ? mm + '/' + dd + ' ~ ' + md(form.to) + ' (' + (A.diffD(popD, form.to) + 1) + '일)' : mm + '/' + dd + '부터 30일'} · 나중에 띠 끝 손잡이를 끌어 바꿀 수 있어요</div>` : ''}<div class="row"><button class="pb" data-fok style="--c:#c9a25a">저장</button><button class="pb g" data-fno>취소</button></div></div>`;
  } else h += `<div class="row" style="display:flex;gap:6px;margin-top:12px;flex-wrap:wrap"><button class="pb g" data-fev>🚩 마일스톤 추가</button><button class="pb g" data-fsp>▮ 여기서 기간 시작</button><button class="pb g" data-pclose>닫기</button></div>`;
  el.innerHTML = h; el.setAttribute('aria-label', `${mm}월 ${dd}일`);
  if (form) setTimeout(() => { const i = el.querySelector('#plIn'); i && i.focus({ preventScroll: true }); }, 60);
}

/* ===== routine weekdays ===== */
function drawDow() {
  popD = '__dow'; const p = plan(), el = pop();
  let h = `<h3>🔁 루틴 요일</h3><div class="sub">목표마다 하는 요일을 고르면 달력에 옅은 색 선으로 미리 표시되고, 기록하면 진하게 채워져요.</div>`;
  for (const g of A.GOALS) { if (g.monthly) continue; const on = p.dow[g.id] || [];
    h += `<div class="pr" style="flex-wrap:wrap"><span class="e">${esc(g.e)}</span><div class="t">${esc(g.n)}<small>${esc(g.lead.txt)}</small></div><div class="dw">${[1, 2, 3, 4, 5, 6, 0].map(w => `<button style="--c:${g.c}" class="${on.includes(w) ? 'on' : ''}" data-dw="${g.id}:${w}" aria-pressed="${on.includes(w)}" aria-label="${esc(g.n)} ${DOWK[w]}요일">${DOWK[w]}</button>`).join('')}</div></div>`; }
  h += `<div class="row" style="display:flex;margin-top:12px"><button class="pb g" data-pclose>닫기</button></div>`;
  el.innerHTML = h; requestAnimationFrame(() => el.classList.add('on'));
}

/* ===== poster export (A-series portrait or phone wallpaper) ===== */
async function exportPoster(kind) {
  /* the same month calendars as the screen: 3 x 4 months (poster) or 2 x 6 (phone wallpaper), dark cards, one bar per goal */
  const p = plan(), t = A.today(), by = dayMap(), mk = marks(p), hide = new Set(p.hide), vis = A.GOALS.filter(g => !hide.has(g.id)), T = A.S.set.daily || 3;
  const W = kind === 'a' ? 2480 : 1179, H = kind === 'a' ? 3508 : 2556, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const F = s => `${s}px Pretendard, "Apple SD Gothic Neo", system-ui, sans-serif`, rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); };
  x.fillStyle = '#f6f3ec'; x.fillRect(0, 0, W, H);
  const M = W * .045, top = kind === 'a' ? H * .035 : H * .06; let y = top;
  x.textBaseline = 'top'; x.fillStyle = '#1f2328'; x.font = '850 ' + F(W * .042); x.fillText(`${Y} 플래너`, M, y); y += W * .054;
  x.fillStyle = '#b45309'; x.font = '700 ' + F(W * .02); x.fillText(p.theme || Y + ': 매일 1%, 실행과 기록의 해', M, y); y += W * .032;
  x.font = '700 ' + F(W * .016); let lx = M;
  for (const g of vis) { const s = g.e + ' ' + g.n, w = x.measureText(s).width + W * .034; if (lx + w > W - M) { lx = M; y += W * .028; } x.fillStyle = g.c; rr(lx, y + W * .004, W * .018, W * .008, 2); x.fill(); x.fillStyle = '#4b5060'; x.fillText(s, lx + W * .024, y); lx += w; }
  y += W * .04;
  const cols = kind === 'a' ? 3 : 2, rows = 12 / cols, gap = W * .025, mw = (W - M * 2 - gap * (cols - 1)) / cols, mh = (H - y - M * 1.4 - gap * (rows - 1)) / rows;
  for (let m = 0; m < 12; m++) {
    const ox = M + (m % cols) * (mw + gap), oy = y + Math.floor(m / cols) * (mh + gap), ma = key(m, 1), mb = key(m, dim(m));
    let el = 0, ok = 0; for (let d = ma; d <= mb && d <= t; d = addD(d, 1)) { el++; const q = by.get(d); if (q && (hide.size ? vis.some(g => q.has(g.id)) : q.size >= T)) ok++; }
    x.fillStyle = ma <= t && t <= mb ? '#2563eb' : '#1f2328'; x.font = '850 ' + F(mw * .075); x.fillText(MON[m], ox, oy);
    if (el) { x.fillStyle = '#6b7280'; x.font = '700 ' + F(mw * .045); x.textAlign = 'right'; x.fillText(Math.round(ok / el * 100) + '%', ox + mw, oy + mw * .02); x.textAlign = 'left'; }
    const hy = oy + mw * .1, cg = mw * .012, cw = (mw - cg * 6) / 7;
    x.font = '700 ' + F(mw * .032); x.textAlign = 'center';
    for (let i = 0; i < 7; i++) { x.fillStyle = i === 0 ? '#dc2626' : i === 6 ? '#2563eb' : '#9a948a'; x.fillText(DOWK[i], ox + i * (cw + cg) + cw / 2, hy); }
    x.textAlign = 'left';
    const w0 = dowOf(ma), nd = dim(m), wks = Math.ceil((w0 + nd) / 7), gy = hy + mw * .05, ch = Math.min(cw * 1.25, (oy + mh - gy - cg * (wks - 1)) / wks);
    for (let i = 0; i < wks * 7; i++) {
      const day = i - w0 + 1, cx = ox + (i % 7) * (cw + cg), cy = gy + Math.floor(i / 7) * (ch + cg);
      rr(cx, cy, cw, ch, cw * .12); x.fillStyle = day < 1 || day > nd ? '#ede9e0' : '#ffffff'; x.fill();
      if (day < 1 || day > nd) continue;
      const d = key(m, day), w = dowOf(d), done = by.get(d), hit = done && done.size >= T && !hide.size;
      x.font = '750 ' + F(cw * .26);
      if (hit) { x.fillStyle = '#fbbf24'; rr(cx + cw * .06, cy + cw * .06, cw * .4, cw * .3, cw * .15); x.fill(); x.fillStyle = '#1a1306'; }
      else x.fillStyle = w === 0 || HOL[d] ? '#dc2626' : w === 6 ? '#2563eb' : '#2b2f36';
      x.fillText(String(day), cx + cw * .1, cy + cw * .09);
      const bars = [];
      p.spans.filter(s => s && !hide.has(s.g) && s.from <= d && d <= s.to).forEach(s => bars.push(['tp', (A.G[s.g] || {}).c || '#c9a25a']));
      for (const g of vis) if (done && done.has(g.id)) bars.push(['', g.c]);
      for (const g of vis) if (!(done && done.has(g.id)) && (p.dow[g.id] || []).includes(w)) bars.push(['pl', g.c]);
      const bh = Math.max(3, ch * .1), bg = Math.max(1.5, ch * .045), bx = cx + cw * .08, bw = cw * .84; let byy = cy + cw * .45;
      bars.slice(0, 4).forEach(([k, c]) => { if (k === 'pl') { x.globalAlpha = .6; x.strokeStyle = c; x.lineWidth = Math.max(1, bh * .25); rr(bx, byy, bw, bh, 2); x.stroke(); x.globalAlpha = 1; }
        else { x.fillStyle = c; rr(bx, byy, bw, bh, 2); x.fill(); if (k === 'tp') { x.save(); rr(bx, byy, bw, bh, 2); x.clip(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = bh * .35; for (let s = -bh; s < bw + bh; s += bh * 1.1) { x.beginPath(); x.moveTo(bx + s, byy + bh); x.lineTo(bx + s + bh, byy); x.stroke(); } x.restore(); } }
        byy += bh + bg; });
      if (bars.length > 4) { x.fillStyle = '#2563eb'; x.font = '800 ' + F(cw * .2); x.textAlign = 'right'; x.fillText('+' + (bars.length - 4), cx + cw * .92, cy + cw * .12); x.textAlign = 'left'; }
      if ((mk.get(d) || []).some(q => !hide.has(q.g))) { x.strokeStyle = '#f59e0b'; x.lineWidth = Math.max(1.5, cw * .03); rr(cx + 1, cy + 1, cw - 2, ch - 2, cw * .12); x.stroke(); }
      if (d === t) { x.strokeStyle = '#2563eb'; x.lineWidth = Math.max(2, cw * .045); rr(cx + 1, cy + 1, cw - 2, ch - 2, cw * .12); x.stroke(); }
    }
  }
  x.textAlign = 'center'; x.font = '600 ' + F(W * .012); x.fillStyle = '#9a948a'; x.fillText('1% 2027 · 매일 조금씩', W / 2, H - M * .9);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) { A.toast('이미지를 만들지 못했어요'); return; }
  const name = `${Y}-planner-${kind === 'a' ? 'poster' : 'wallpaper'}.png`, file = new File([blob], name, { type: 'image/png' });
  const dl = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4e3); A.toast('🖼️ 플래너 이미지를 저장했어요'); };
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: `${Y} 플래너` }); } catch (e) { if (e && e.name !== 'AbortError') dl(); } } else dl();
}
function drawExp() {
  popD = '__exp'; const el = pop();
  el.innerHTML = `<h3>🖼️ 포스터로 저장</h3><div class="sub">지금 보이는 목표로 1년 전체를 한 장의 이미지로 만들어요.</div>
   <div class="pr"><span class="e">📄</span><div class="t">인쇄용 포스터<small>A1 · A2 · A4 비율 (세로, 2480×3508)</small></div><button class="pb" style="--c:#c9a25a" data-ex="a">저장</button></div>
   <div class="pr"><span class="e">📱</span><div class="t">휴대폰 배경화면<small>세로 1179×2556</small></div><button class="pb" style="--c:#c9a25a" data-ex="w">저장</button></div>
   <div class="row" style="display:flex;margin-top:12px"><button class="pb g" data-pclose>닫기</button></div>`;
  requestAnimationFrame(() => el.classList.add('on'));
}

/* ===== events ===== */
function onClick(e) {
  const b = e.target.closest('button'); if (!b || !ov.contains(b)) return; const ds = b.dataset, p = plan();
  if (ds.close != null) return closePlanner();
  if (ds.pclose != null) return closePop();
  if (ds.theme != null) { const v = p.theme || Y + ': 매일 1%, 실행과 기록의 해'; b.innerHTML = `<input maxlength="40" value="${esc(v)}" aria-label="올해의 테마">`; const i = b.querySelector('input'); i.focus(); i.select();
    const fin = ok => { if (ok) { p.theme = i.value.trim() || null; A.save(); } render(); }; i.onkeydown = k => { if (k.key === 'Enter') fin(true); if (k.key === 'Escape') { k.stopPropagation(); fin(false); } }; i.onblur = () => fin(true); i.onclick = k => k.stopPropagation(); return; }
  if (ds.lg) { if (ds.lg === '*') p.hide = []; else { const h = new Set(p.hide); h.has(ds.lg) ? h.delete(ds.lg) : h.add(ds.lg); if (h.size >= A.GOALS.length) h.delete(ds.lg); p.hide = [...h]; } A.save(); render(); return; }
  if (ds.z != null) { zoom = +ds.z; ov.scrollTop = 0; render(); return; }
  if (ds.dow != null) return drawDow();
  if (ds.exp != null) return drawExp();
  if (ds.ex) { exportPoster(ds.ex).catch(er => { console.error(er); A.toast('이미지를 만들지 못했어요'); }); return; }
  if (ds.dw) { const [g, w] = ds.dw.split(':'), a = new Set(p.dow[g] || []); a.has(+w) ? a.delete(+w) : a.add(+w); p.dow[g] = [...a].sort(); A.save(); render(); drawDow(); return; }
  if (ds.d) { if (drag && drag.moved) return; openPop(ds.d); return; }
  if (ds.qk) { lastQk = ds.qk; A.quickLogOn(ds.qk, popD); render(); return; }
  if (ds.pmore != null) { popMore = !popMore; drawPop(); return; }
  if (ds.qall) { const d = popD, before = new Set(A.S.logs.map(l => l.id)); for (const g of ds.qall.split(',')) A.quickLogOn(g, d);
    const made = A.S.logs.filter(l => !before.has(l.id)).map(l => l.id); lastQk = null; render(); if (!made.length) return;
    const n = new Set(A.S.logs.filter(l => l.d === d).map(l => l.g)).size, T = A.S.set.daily || 3;
    A.toast((n >= T ? '🔥 1% 달성! ' : '') + '✓ ' + made.length + '개 완료로 체크했어요', () => { const k = new Set(made); A.S.logs = A.S.logs.filter(l => !k.has(l.id)); (A.S.del = A.S.del || []).push(...made); A.save(); render(); }); return; }
  if (ds.more) { const d = popD; A.openLogOn(ds.more, d); return; }
  if (ds.edit) { A.editLog(ds.edit); return; }
  if (ds.evdel) { p.ev = p.ev.filter(x => x.id !== ds.evdel); A.save(); render(); return; }
  if (ds.spdel) { const s = p.spans.find(x => x.id === ds.spdel); p.spans = p.spans.filter(x => x.id !== ds.spdel); A.save(); render(); if (s) A.toast(`"${s.label}" 기간을 지웠어요`, () => { plan().spans.push(s); A.save(); render(); }); return; }
  if (ds.sprn) { const s = p.spans.find(x => x.id === ds.sprn); if (s) { form = { k: 'rn', id: s.id, label: s.label }; drawPop(); } return; }
  if (ds.fev != null || ds.fsp != null) { const g = A.GOALS.find(q => !p.hide.includes(q.id)) || A.GOALS[0]; form = { k: ds.fev != null ? 'ev' : 'sp', g: g.id, label: '' }; drawPop(); return; }
  if (ds.fg) { form.label = (ov.querySelector('#plIn') || {}).value || ''; form.g = ds.fg; drawPop(); return; }
  if (ds.fno != null) { form = null; drawPop(); return; }
  if (ds.fok != null) { const v = ((ov.querySelector('#plIn') || {}).value || '').trim(), g = A.G[form.g];
    if (form.k === 'rn') { const s = p.spans.find(x => x.id === form.id); if (s) s.label = v || s.label; }
    else if (form.k === 'ev') p.ev.push({ id: uid(), d: popD, g: form.g, label: v || g.n + ' 마일스톤' });
    else p.spans.push({ id: uid(), g: form.g, from: popD, to: form.to || clampY(addD(popD, 29)), label: v || g.n + ' 집중 기간' });
    form = null; A.save(); render(); return; }
}
function cellAt(x, y) { /* a toast or tip floating over the grid must not hide the day under the finger */ const els = root.elementsFromPoint ? root.elementsFromPoint(x, y) : [root.elementFromPoint(x, y)]; for (const el of els) { if (el && el.closest && el.closest('.pop')) return null; const c = el && el.closest && el.closest('.pl .c[data-d]'); if (c) return c.dataset.d; } return null; }
const md = d => (+d.slice(5, 7)) + '/' + (+d.slice(8));
let lp = null;
function tip(txt) { let el = ov && ov.querySelector('.dtip'); if (!txt) { el && el.remove(); return; } if (!el) { el = document.createElement('div'); el.className = 'dtip'; el.setAttribute('aria-live', 'polite'); ov.appendChild(el); } el.textContent = txt; }
function tipSpan(s) { tip((s.label || '새 기간') + '  ' + md(s.from) + ' ~ ' + md(s.to) + '  (' + (A.diffD(s.from, s.to) + 1) + '일)'); }
function lpCancel() { if (lp) { clearTimeout(lp.t); lp = null; } }
function onDown(e) {
  const hd = e.target.closest('.hdl');
  if (hd) { e.preventDefault(); e.stopPropagation(); lpCancel();
    const s = plan().spans.find(x => x.id === hd.dataset.sp); if (!s) return;
    drag = { k: 'rs', s, e: hd.dataset.e, moved: 0, id: e.pointerId, f0: s.from, t0: s.to }; try { ov.setPointerCapture(e.pointerId); } catch (_) { }
    ov.classList.add('dg'); tipSpan(s); return; }
  /* long-press a day: inside a period = move it whole, on a free day = paint a new one */
  const c = e.target.closest('.c[data-d]'); if (!c || e.button > 0 || drag) return;
  lpCancel(); lp = { x: e.clientX, y: e.clientY, id: e.pointerId, d: c.dataset.d, t: setTimeout(startLP, 420) };
}
function startLP() {
  if (!lp || !ov) return; const { d, id } = lp; lp = null; const p = plan(), hide = new Set(p.hide);
  const sp = p.spans.filter(s => s && !hide.has(s.g) && s.from <= d && d <= s.to), s = sp[sp.length - 1];
  if (s) drag = { k: 'mv', s, a: d, f0: s.from, t0: s.to, moved: 1, id };
  else { const g = A.GOALS.find(q => !hide.has(q.id)) || A.GOALS[0], n = { id: '_nw', g: g.id, from: d, to: d, label: '' };
    p.spans.push(n); drag = { k: 'nw', s: n, a: d, moved: 1, id }; }
  try { ov.setPointerCapture(id); } catch (_) { }
  A.haptic && A.haptic(12); ov.classList.add('dg'); render(); drag.k === 'nw' ? tip('끌어서 새 기간 칠하기  ' + md(d)) : tipSpan(drag.s);
}
function onMove(e) {
  if (lp && e.pointerId === lp.id) { if (Math.abs(e.clientX - lp.x) + Math.abs(e.clientY - lp.y) > 10) lpCancel(); return; }
  if (!drag || e.pointerId !== drag.id) return; e.preventDefault();
  if (e.clientY < 80) ov.scrollTop -= 14; else if (e.clientY > innerHeight - 80) ov.scrollTop += 14; /* dragging past the screen edge scrolls */
  const d = cellAt(e.clientX, e.clientY); if (!d) return;
  const s = drag.s, of = s.from, ot = s.to;
  if (drag.k === 'rs') { let v = d; if (drag.e === 'from' && v > s.to) v = s.to; if (drag.e === 'to' && v < s.from) v = s.from; s[drag.e] = v; }
  else if (drag.k === 'mv') { const len = A.diffD(drag.f0, drag.t0); let nf = addD(drag.f0, A.diffD(drag.a, d)); if (nf < A.Y0) nf = A.Y0; if (addD(nf, len) > A.Y1) nf = addD(A.Y1, -len); s.from = nf; s.to = addD(nf, len); }
  else { s.from = d < drag.a ? d : drag.a; s.to = d < drag.a ? drag.a : d; }
  if (s.from !== of || s.to !== ot) { drag.moved = 2; A.haptic && A.haptic(4); render(); drag.k === 'nw' ? tip('새 기간  ' + md(s.from) + ' ~ ' + md(s.to) + '  (' + (A.diffD(s.from, s.to) + 1) + '일)') : tipSpan(s); }
}
function onUp(e) {
  if (lp && e.pointerId === lp.id) lpCancel();
  if (!drag || e.pointerId !== drag.id) return; const dr = drag, s = dr.s; setTimeout(() => { drag = null; }, 0);
  ov.classList.remove('dg'); tip(null);
  if (dr.k === 'nw') { const p = plan(); p.spans = p.spans.filter(x => x.id !== '_nw'); drag = { moved: 1 }; render();
    if (e.type === 'pointercancel') return;
    openPop(s.from); if (s.to !== s.from) { form = { k: 'sp', g: s.g, label: '', to: s.to }; drawPop(); } return; }
  drag = { moved: dr.moved }; render();
  if (s.from === dr.f0 && s.to === dr.t0) { if (dr.k === 'mv' && e.type !== 'pointercancel') A.toast('꾹 누른 채 끌면 기간을 통째로 옮겨요'); return; }
  A.save();
  A.toast(`"${s.label}" ${md(s.from)} ~ ${md(s.to)}`, () => { s.from = dr.f0; s.to = dr.t0; A.save(); render(); });
}

export function openPlanner() {
  if (ov) return;
  /* its own shadow root: the page's short class names (.in, .x, .c ...) can't leak into the planner, and its clicks don't reach the page's handlers */
  host = document.createElement('div'); host.id = 'plHost'; root = host.attachShadow({ mode: 'open' }); const st = document.createElement('style'); st.textContent = CSS; root.appendChild(st);
  ov = document.createElement('div'); ov.className = 'pl'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', `${Y} 플래너`);
  ov.innerHTML = '<div class="pbody"></div>'; root.appendChild(ov); document.body.appendChild(host); document.body.classList.add('plan');
  zoom = 0; inkOnce = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  render();
  // start scrolled so today's row is in view on small screens
  requestAnimationFrame(() => { ov.classList.add('on'); const c = ov.querySelector('.c.tdy'); if (c) { const r = c.getBoundingClientRect(); if (r.bottom > innerHeight - 40) ov.scrollTop += r.top - innerHeight * .45; } });
  ov.addEventListener('click', onClick); ov.addEventListener('pointerdown', onDown); ov.addEventListener('pointermove', onMove); ov.addEventListener('pointerup', onUp); ov.addEventListener('pointercancel', onUp);
  ov.addEventListener('touchmove', e => { if (drag && drag.s) e.preventDefault(); }, { passive: false }); ov.addEventListener('contextmenu', e => { if (lp || drag) e.preventDefault(); });
  onKey = e => { if (e.key !== 'Escape' || document.querySelector('#sheet.on') || (e.target.closest && e.target.closest('.th'))) return; e.stopImmediatePropagation(); e.preventDefault(); if (popD) closePop(); else closePlanner(); };
  document.addEventListener('keydown', onKey, true);
  addEventListener('onepct:saved', refresh); addEventListener('onepct:data', refresh);
  try { history.pushState({ plan: 1 }, ''); hist = true; } catch (_) { }
  addEventListener('popstate', onPop);
}
let rT = 0; function refresh() { if (!ov || drag) return; clearTimeout(rT); rT = setTimeout(render, 60); }
function onPop() { if (ov) { hist = false; closePlanner(); } }
export function closePlanner() {
  if (!ov) return; const o = ov, hs = host; ov = null; host = null; popD = null; form = null; drag = null; lpCancel(); { const p = plan(); p.spans = p.spans.filter(x => x.id !== '_nw'); }
  document.removeEventListener('keydown', onKey, true); removeEventListener('onepct:saved', refresh); removeEventListener('onepct:data', refresh); removeEventListener('popstate', onPop);
  if (hist) { hist = false; try { history.back(); } catch (_) { } }
  document.body.classList.remove('plan'); o.classList.remove('on'); setTimeout(() => hs.remove(), 320);
  dispatchEvent(new CustomEvent('onepct:data'));
}
export const isOpen = () => !!ov;
