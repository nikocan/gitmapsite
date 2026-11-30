export const projectStyle = `
:root{color-scheme:light;--ink:#171b2d;--muted:#555e74;--line:#e5e8f0;--soft:#f7f8fc;--tone:color-mix(in srgb,var(--accent) 10%,white);--action:color-mix(in srgb,var(--accent) 43%,#16182e)}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;min-height:100vh;background:#fff;color:var(--ink);font:15px/1.45 system-ui,sans-serif}
a{color:inherit;text-decoration:none}
button,input,select{font:inherit}
button{cursor:pointer}
button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--action);outline-offset:2px}
[hidden]{display:none!important}
svg{flex:none}
.top,.layout,footer{width:min(1160px,calc(100% - 40px));margin:auto}
.top{min-height:76px;display:flex;align-items:center;justify-content:space-between;gap:13px}
.brand{display:flex;align-items:center;gap:9px;min-width:0;font-size:1.08rem;font-weight:790;letter-spacing:-.045em}
.brand>span,.module-icon{display:grid;place-items:center;flex:none;border-radius:12px;width:37px;height:37px;color:var(--action);background:var(--tone)}
.top-actions,.top-nav,.panel-head,.section-head,.queue-controls,.record-actions{display:flex;align-items:center;gap:10px}
.top-nav{font-size:.86rem;color:var(--muted);gap:17px}
.top-nav a,.top-actions a{min-height:44px;align-content:center}
.top-nav a:hover{color:var(--action)}
.primary,.secondary,.quiet{display:inline-flex;justify-content:center;align-items:center;gap:7px;min-height:44px;padding:8px 13px;border-radius:11px;font-size:.85rem;font-weight:720;text-align:center}
.primary{background:var(--action);color:#fff;border:1px solid transparent;box-shadow:0 7px 15px color-mix(in srgb,var(--action) 17%,transparent)}
.primary:hover{filter:brightness(1.13)}
.secondary{background:#fff;color:var(--action);border:1px solid var(--line)}
.secondary:hover,.quiet:hover{border-color:color-mix(in srgb,var(--action) 40%,white)}
.quiet{background:var(--soft);color:var(--ink);border:1px solid var(--line)}
.rail,.bottom-tabs{display:none}
.content{min-width:0}
.hero{position:relative;overflow:hidden;display:grid;grid-template-columns:1.05fr 1fr;align-items:stretch;min-height:340px;border-radius:25px;background:var(--tone);border:1px solid var(--line)}
.hero-copy{z-index:1;padding:clamp(22px,4vw,49px);align-content:center}
.eyebrow{display:inline-flex;align-items:center;border-radius:999px;padding:5px 9px;background:#ffffffd9;color:var(--action);font-size:.73rem;font-weight:740;line-height:1.25}
.hero h1{margin:13px 0 10px;font-size:clamp(2.35rem,5.2vw,4.65rem);font-weight:820;line-height:.98;letter-spacing:-.075em;overflow-wrap:anywhere}
.hero p{color:#41495e;max-width:42ch;margin:0 0 18px;line-height:1.54}
.hero-art{position:relative;min-width:0;min-height:190px}
.hero-art img{position:absolute;width:100%;height:100%;inset:0;object-fit:cover;object-position:center}
.hero-art::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--tone),transparent 28%);pointer-events:none}
.section-head{margin:26px 0 10px;justify-content:space-between}
h2{margin:0;font-size:clamp(1.17rem,2.15vw,1.52rem);letter-spacing:-.046em;line-height:1.2}
.section-head span,.panel-head span{font-size:.78rem;color:var(--muted)}
.modules,.work{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
.option,.panel{border:1px solid var(--line);background:#fff;border-radius:17px;color:var(--ink);min-width:0}
.option{display:flex;align-items:center;gap:10px;min-height:70px;padding:10px;text-align:start}
.option:hover{border-color:var(--action);background:var(--tone)}
.option-copy{flex:1;min-width:0}.option strong,.option small{display:block}
.option strong{font-size:.9rem;overflow-wrap:anywhere}.option small{color:var(--muted);font-size:.75rem;margin-top:2px}
.option>svg{color:var(--action)}
.work{margin-top:20px;grid-template-columns:minmax(0,.84fr) minmax(0,1.16fr);align-items:start}
.panel{padding:clamp(13px,2.5vw,20px)}
.panel-head{justify-content:space-between;align-items:start;margin-bottom:12px}
form{display:grid;gap:10px}
label{display:grid;gap:4px;font-size:.8rem;font-weight:630;color:var(--ink)}
label small{font-weight:400;color:var(--muted)}
input,select{min-width:0;width:100%;min-height:44px;border:1px solid #d8dce7;border-radius:9px;padding:7px 9px;background:#fff;color:var(--ink)}
input::placeholder{color:#626c80}
.form-actions{display:flex;gap:6px;flex-wrap:wrap}
.queue-controls{align-items:end;flex-wrap:wrap;margin-bottom:6px}
.queue-controls label:first-child{flex:1 1 124px}
.queue-controls label:last-child{flex:0 1 130px}
.record{display:flex;align-items:start;justify-content:space-between;gap:7px;padding:11px 0;border-top:1px solid var(--line)}
.record:first-child{border-top:0}
.record-title{min-width:0}
.record strong,.record p{display:block;overflow-wrap:anywhere}
.record strong{font-size:.88rem}.record p,#empty,#feedback{color:var(--muted);font-size:.78rem;margin:3px 0}
#feedback:empty{display:none}
#feedback:not(:empty),#empty{border-radius:8px;background:var(--soft);padding:8px;margin-top:9px}
.state{display:inline-flex;width:max-content;max-width:100%;border-radius:9px;padding:2px 6px;color:#794c13;background:#fff3d9;font-size:.69rem;font-weight:700}
.state.done{color:#195c46;background:#e5f7ed}
.record-actions{gap:4px;flex-wrap:wrap;justify-content:end}
.record-actions button{min-height:44px;padding:5px 7px;box-shadow:none;font-size:.74rem}
.metrics{display:none;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0 0}
.metric{display:grid;gap:3px;min-width:0;border:1px solid var(--line);padding:11px 13px;border-radius:14px;background:#fff;color:var(--muted);font-size:.79rem}
.metric output{font-size:1.6rem;line-height:1.05;font-weight:810;color:var(--ink)}
footer{margin-top:22px;border-top:1px solid var(--line);padding-block:14px 22px;color:var(--muted);font-size:.75rem}
body[data-format=mobile] .top,body[data-format=mobile] .layout,body[data-format=mobile] footer{max-width:480px}
body[data-format=mobile] .top-nav{display:none}
body[data-format=mobile] .hero{grid-template-columns:1fr;min-height:0}
body[data-format=mobile] .hero-copy{padding:20px}
body[data-format=mobile] .hero h1{font-size:clamp(2rem,9vw,3.1rem)}
body[data-format=mobile] .hero-art{min-height:142px;grid-row:1}
body[data-format=mobile] .hero-art::after{background:linear-gradient(0deg,var(--tone),transparent 35%)}
body[data-format=mobile] .work,body[data-format=mobile] .modules{grid-template-columns:1fr}
body[data-format=mobile] footer{padding-bottom:75px}
body[data-format=mobile] .bottom-tabs{position:sticky;z-index:2;bottom:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:max(5px,env(safe-area-inset-bottom)) 10px 5px;margin:-59px auto 0;width:min(100%,520px);background:#ffffffed;backdrop-filter:blur(12px);border-top:1px solid var(--line)}
.bottom-tabs a{display:grid;min-height:46px;place-content:center;justify-items:center;gap:3px;font-size:.69rem;font-weight:700;color:var(--muted)}
.bottom-tabs a:hover,.bottom-tabs a:focus,.bottom-tabs a[aria-current=location]{color:var(--action)}
body[data-format=premium]{background:linear-gradient(150deg,var(--tone),#fff 46%);background-attachment:fixed}
body[data-format=premium] .top{border-bottom:1px solid #ffffffaf;margin-bottom:13px}
body[data-format=premium] .layout{display:grid;grid-template-columns:172px minmax(0,1fr);gap:14px}
body[data-format=premium] .rail{align-self:start;display:grid;gap:4px;border-radius:17px;padding:9px;background:#ffffffbd;border:1px solid var(--line);box-shadow:0 8px 25px #24104009}
.rail a{display:flex;align-items:center;gap:8px;padding:8px;min-height:44px;font-size:.83rem;border-radius:8px;color:var(--muted)}
.rail a:hover,.rail a[aria-current=location]{color:var(--action);background:var(--tone)}
body[data-format=premium] .top-nav{display:none}
body[data-format=premium] .hero{min-height:236px;background:#fff9}
body[data-format=premium] .hero-copy{padding:clamp(17px,3vw,31px)}
body[data-format=premium] .hero h1{font-size:clamp(2rem,4vw,3.1rem)}
body[data-format=premium] .hero-art::after{background:linear-gradient(90deg,#ffffffdf,transparent 24%)}
body[data-format=premium] .metrics{display:grid}
body[data-format=premium] :is(.metric,.panel,.option){background:#ffffffcf;backdrop-filter:blur(12px);box-shadow:inset 0 1px #fff,0 8px 23px #21163c0a}
@media(max-width:850px){
  body[data-format=premium] .layout{grid-template-columns:1fr}
  body[data-format=premium] .rail{display:none}
  .work{grid-template-columns:1fr}
}
@media(max-width:620px){
  .top,.layout,footer{width:calc(100% - 24px)}
  .top{min-height:61px}.top-nav{display:none}
  .top-actions .primary{font-size:.73rem;padding:5px 8px}
  .hero{grid-template-columns:1fr;min-height:0;border-radius:19px}
  .hero-copy{padding:17px}
  .hero h1{font-size:clamp(2rem,9.8vw,2.9rem)}
  .hero-art{height:148px;min-height:0;grid-row:1}
  .hero-art::after,body[data-format=premium] .hero-art::after{background:linear-gradient(0deg,var(--tone),transparent 31%)}
  .metrics{gap:5px}.metric{padding:8px 6px;font-size:.67rem}
  .section-head{margin-top:20px}
}
@media(max-width:375px){.modules{grid-template-columns:1fr}.queue-controls label:last-child{flex:1 1 110px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;
