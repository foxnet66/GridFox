import { foxMark, palette } from "../../shared/brand.mjs";

const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

// One square composition in two portrait safe areas. Timings come from capture time.
export function renderPorcelain({ grid, size, answer, second, start, duration, edition,
  aspect, layout, order, cellStyle, dynamicBackground }) {
  const tall = aspect === "9:16";
  const elapsed = Math.min(duration, Math.max(0, second - start));
  const intro = second < start;
  const done = elapsed >= duration;
  const missing = layout === "missing";
  const checker = cellStyle === "checker";
  const letters = layout === "alphabet";
  const label = value => letters ? String.fromCharCode(64 + value) : value;
  const first = order === "desc" ? grid.length : 1;
  const last = order === "desc" ? 1 : grid.length;
  const title = missing ? done ? `答案是 <em>${answer}</em>` : '少了哪个数字<em>？</em>'
    : `从 <em>${label(first)}</em> 找到 <em>${label(last)}</em>`;
  const sub = done ? "找到了吗？你用了多少秒？" : missing
    ? `从 1 到 ${grid.length}，找出藏在问号下的数字`
    : `从橙色格开始，按${order === "desc" ? "倒序" : "顺序"}找到全部${letters ? "字母" : "数字"}`;
  const mode = missing ? "找缺数" : letters ? "字母" : checker ? "棋盘" : "方格";
  const clock = [Math.floor(elapsed / 60), Math.floor(elapsed % 60)]
    .map(v => String(v).padStart(2, "0")).join(":");
  const tiles = grid.map((value, i) => {
    const highlight = missing ? !value : value === first;
    const alternate = checker && (Math.floor(i / size) + i % size) % 2;
    const rise = intro ? 0 : 1 - ease(elapsed * 5);
    const reveal = done && !value ? Math.sin(Math.PI * ease((second - start - duration) * 1.8)) : 0;
    const kind = intro ? "ghost" : highlight ? "signal" : alternate ? "alternate" : "";
    const text = intro ? "<i></i>" : value ? label(value) : done ? answer : "?";
    return `<div class="tile ${kind}" style="transform:translateY(${rise*7}px) scale(${1-.035*rise+.055*reveal})">${text}</div>`;
  }).join("");
  const ticks = Array.from({length: 60}, (_, i) =>
    `<b style="opacity:${i < elapsed / duration * 60 ? 1 : .21}"></b>`).join("");
  const vars = Object.entries(palette(edition)).map(([k,v]) => k+":"+v).join(";");
  const light = dynamicBackground ? 30 + 26 * Math.sin(second * .29) : 30;
  const beat = second % 1;
  return `<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><style>
  *{box-sizing:border-box}
  body{${vars};margin:0;width:1080px;height:${tall ? 1920 : 1440}px;overflow:hidden;color:var(--gf-ink);
    font-family:Inter,-apple-system,"PingFang SC",Arial,sans-serif;
    background:radial-gradient(ellipse at ${light}% 0%,var(--gf-light),transparent 70%),var(--gf-shell)}
  main{width:940px;transform-origin:top left;position:absolute;left:${tall?132:70}px;top:${tall?282:58}px;
    transform:scale(${tall ? 0.77 : 1})}
  header,footer,.logo,.clock,.count{display:flex;align-items:center}
  header,footer{justify-content:space-between}
  .logo{font:bold 46px Arial;letter-spacing:-2px;gap:14px}
  .clock{gap:16px;font:700 48px Arial;font-variant-numeric:tabular-nums;letter-spacing:1px}
  h1{font-size:92px;line-height:116px;font-weight:850;margin:38px 0 12px;letter-spacing:1px}
  em{font-style:normal;color:var(--gf-accent)}
  p{margin:0;color:var(--gf-muted);font-size:39px;font-weight:550;line-height:58px}
  section{width:940px;height:940px;position:relative;margin:44px auto 0;padding:20px 20px 26px;
    border-radius:58px;background:var(--gf-tray);
    box-shadow:inset 0 3px 7px #0002,0 3px 0 var(--gf-rim),0 16px 36px var(--gf-shadow);
    display:grid;grid-template-columns:repeat(${size},1fr);grid-template-rows:repeat(${size},1fr);gap:13px}
  .tile{display:grid;place-items:center;border-radius:${150/size}px;background:var(--gf-key);
    font-size:${440/size}px;font-weight:760;font-variant-numeric:tabular-nums;letter-spacing:-2px;
    box-shadow:inset 0 3px 0 var(--gf-rim),0 5px 0 var(--gf-edge),0 8px 9px var(--gf-shadow)}
  .alternate{background:var(--gf-check)}
  .signal{background:var(--gf-orange);color:white;
    box-shadow:inset 0 3px 0 #ffae79,0 5px 0 #bc4315,0 8px 14px #e0643522}
  .ghost{opacity:.56}.ghost i{width:20px;height:20px;border-radius:50%;background:var(--gf-muted);opacity:.48}
  .count{position:absolute;inset:0;justify-content:center;flex-direction:column;gap:10px;
    background:radial-gradient(circle,var(--gf-shell) 20%,transparent 64%);font-size:40px;font-weight:700}
  .count strong{display:grid;place-items:center;width:240px;height:240px;margin-top:8px;
    background:conic-gradient(#ff773d ${beat*360}deg,#ffffff50 0),#252a35;border-radius:50%;
    transform:scale(${.92+.08*ease(beat*4)});box-shadow:0 18px 38px var(--gf-shadow)}
  .count span{display:grid;place-items:center;width:220px;height:220px;border-radius:50%;
    color:#fffaf2;background:#252a35;font:800 148px Arial}
  footer{margin-top:46px;gap:32px;font-size:32px;font-weight:650;letter-spacing:1px;color:var(--gf-muted)}
  .track{display:flex;flex:1;justify-content:space-between;align-items:center}
  b{height:22px;width:6px;border-radius:4px;background:var(--gf-accent)}b:nth-child(5n+1){height:34px}
  </style><main><header>
  <div class="logo">${foxMark}GridFox</div>
  <div class="clock"><svg width="42" height="48" viewBox="0 0 42 48" fill="none" stroke="var(--gf-accent)" stroke-width="4.5" stroke-linecap="round"><circle cx="21" cy="27" r="17"/><path d="M16 3H26M21 3V9M34 13L38 9M21 27V17"/></svg>${clock}</div></header>
  <h1>${title}</h1><p>${sub}</p>
  <section>${tiles}${intro ? '<div class="count">准备开始<strong><span>'+Math.ceil(start-second)+'</span></strong></div>' : ''}</section>
  <footer>${done ? '时间到' : duration+' 秒挑战'}<div class="track">${ticks}</div>舒尔特 · ${mode}</footer></main></html>`;
}
