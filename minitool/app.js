import { editions, foxMark, palette } from "../shared/brand.mjs";
import { createGrid } from "../shared/grid.mjs";

const modes = {
  classic: { title: "经典方格", description: "从 1 找到 25", glyph: "↗", board: 1, first: 1, step: 1, example: [13420, 17680, 21850] },
  reverse: { title: "倒序方格", description: "从 25 找到 1", glyph: "↙", board: 2, first: 25, step: -1, example: [15180, 20340, 25960] },
  checker: { title: "棋盘方格", description: "双色格底，从 1 找到 25", glyph: "▦", board: 3, first: 1, step: 1, example: [14520, 18860, 23170] },
  alphabet: { title: "字母舒尔特", description: "按顺序从 A 找到 Y", glyph: "Aa", board: 4, first: 1, step: 1, example: [17200, 21500, 26800] },
  maze: { title: "迷宫舒尔特", description: "在弯道上从 1 找到 25", glyph: "↝", board: 5, first: 1, step: 1, example: [15600, 19300, 24900] },
  missing: { title: "找缺数", description: "找出 1–25 中缺少的一个数", glyph: "?", first: 1, step: 1 },
};
const total = 25;
const timeLimit = 60000;
const byId = (id) => document.getElementById(id);
const sections = ["menu", "play", "result", "rank"];
const board = byId("board");
const missingForm = byId("missing-form");
const missingAnswer = byId("missing-answer");
const missingFeedback = byId("missing-feedback");
const rankOpen = byId("rank-open");
const rankBack = byId("rank-back");
const rankMode = byId("rank-mode");
const submit = byId("submit");
const submitNote = byId("submit-note");
const modeList = byId("modes");
const progressFill = byId("progress-fill");
const motif = document.querySelector(".motif");
const motifTiles = Array.from(motif.children);
const motifValues = motifTiles.map((tile) => Number(tile.textContent));
const motifDirection = byId("motif-direction");
const periodButtons = Array.from(document.querySelectorAll("[data-period]"));
const rankCache = new Map();
const bestTimes = new Map();
const previewRank = !window.xhs;
const previewPeriodOffsets = { day: 0, week: 750, month: 1340, all: 1910 };
document.querySelector(".mark").innerHTML = foxMark;
const picker = byId("edition");
Object.entries(editions).forEach(([id, edition]) => picker.add(new Option(edition.label, id)));
function applyEdition() {
  const edition = editions[picker.value];
  const root = document.documentElement;
  Object.entries(palette(edition)).forEach(([key, value]) => root.style.setProperty(key, value));
  root.style.colorScheme = edition.dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = edition.shell;
}
picker.addEventListener("change", applyEdition);
applyEdition();

let activeSection = "menu";
let rankOrigin = "menu";
let selected = "classic";
let period = "day";
let rankRequest = 0;
let bridge = null;
let round = null;
let result = null;
let timer = 0;

function show(section, focusId) {
  activeSection = section;
  picker.hidden = section !== "menu";
  sections.forEach((name) => { byId(name).hidden = name !== section; });
  byId("home").hidden = section === "rank";
  rankBack.hidden = section !== "rank";
  rankOpen.hidden = !(bridge || previewRank) || section === "play" || section === "rank";
  if (section === "menu") updateModeBest();
  if (focusId) byId(focusId).focus();
  window.scrollTo(0, 0);
}

function targetLabel(value, modeKey) {
  return modeKey === "alphabet" ? String.fromCharCode(64 + value) : String(value);
}

function chooseMode(modeKey) {
  const { first, step } = modes[modeKey];
  const missing = modeKey === "missing";
  selected = modeKey;
  document.querySelector(".hero-copy p").textContent = modes[modeKey].description + "。";
  Array.from(modeList.children).forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === modeKey));
  });
  motif.dataset.mode = modeKey;
  motifDirection.textContent = missing ? "哪一个数不见了？" :
    targetLabel(first, modeKey) + " → " + targetLabel(first + step * (total - 1), modeKey);
  byId("mode-meta").textContent = missing ? "练习模式 · 60 秒" : "5 × 5 · 60 秒";
  motifTiles.forEach((tile, index) => {
    const value = motifValues[index];
    tile.textContent = missing && value === 1 ? "?" : targetLabel(value, modeKey);
    const offset = missing ? -1 : (value - first) * step;
    tile.classList.toggle("motif-start", missing ? value === 1 : offset === 0);
    tile.classList.toggle("motif-second", offset === 1);
    tile.classList.toggle("motif-third", offset === 2);
  });
  updateModeBest();
}

function updateModeBest() {
  const best = bestTimes.get(selected);
  byId("mode-best").textContent = "本次最快 " + (best === undefined ? "—" : seconds(best));
}

function renderModes() {
  const template = byId("mode-template");
  const entries = Object.entries(modes);
  entries.forEach(([key, mode]) => {
    const button = template.content.firstElementChild.cloneNode(true);
    button.dataset.mode = key;
    button.querySelector(".mode-icon").textContent = mode.glyph;
    button.querySelector("strong").textContent = mode.title;
    button.querySelector("small").textContent = mode.description;
    button.addEventListener("click", () => chooseMode(key));
    modeList.appendChild(button);
    if (mode.board) rankMode.add(new Option(mode.title, key));
  });
  byId("mode-count").textContent = entries.length + " 种";
  chooseMode(selected);
}

function stopRound() {
  window.clearInterval(timer);
  round = null;
}

function home() {
  stopRound();
  result = null;
  show("menu", "start");
}

function closeRank() {
  rankRequest += 1;
  const fallback = rankOrigin === "result" ? "result-title" : "start";
  show(rankOrigin, bridge || previewRank ? "rank-open" : fallback);
}

function seconds(ms, decimals = 2) {
  // Keep the displayed precision consistent with the threshold and ranking score.
  const scale = 10 ** decimals;
  return (Math.floor(ms * scale / 1000) / scale).toFixed(decimals) + " 秒";
}

function createCell(value, first, modeKey, placeholder) {
  const interactive = modeKey !== "missing" || placeholder;
  const cell = document.createElement(interactive ? "button" : "div");
  const label = document.createElement("span");
  if (interactive) {
    cell.type = "button";
    cell.disabled = placeholder;
  }
  cell.className = "cell";
  label.className = "cell-number";
  if (placeholder) {
    cell.setAttribute("aria-hidden", "true");
  } else {
    label.textContent = value === null ? "?" : targetLabel(value, modeKey);
    if (interactive) cell.dataset.value = String(value);
    if (interactive && value === first) cell.classList.add("first");
    if (value === null) cell.classList.add("gap-cell");
  }
  cell.appendChild(label);
  return cell;
}

function drawBoard(values, modeKey, placeholder = false) {
  const fragment = document.createDocumentFragment();
  values.forEach((value) => fragment.appendChild(createCell(value, modes[modeKey].first, modeKey, placeholder)));
  board.textContent = "";
  board.className = "board " + modeKey;
  board.classList.toggle("placeholder", placeholder);
  board.setAttribute("aria-label", modes[modeKey].title + "题盘");
  board.appendChild(fragment);
}

function start() {
  stopRound();
  result = null;
  const mode = modes[selected];
  const values = createGrid(5);
  const missing = selected === "missing";
  const omittedIndex = missing ? Math.floor(Math.random() * total) : -1;
  const answer = missing ? values[omittedIndex] : mode.first;
  if (missing) values[omittedIndex] = null;
  round = {
    mode, key: selected, values, next: answer, goal: missing ? 1 : total,
    count: 0, wrong: 0, startAt: performance.now() + 3000, revealed: false,
  };
  byId("play-title").textContent = mode.title;
  byId("clock").textContent = "0.0 秒";
  byId("target").textContent = "—";
  byId("target-stat").hidden = missing;
  byId("target-stat").parentElement.classList.toggle("two-stats", missing);
  byId("progress").textContent = "0/" + round.goal;
  progressFill.style.width = "0%";
  byId("play-note").textContent = mode.description + "。";
  missingForm.hidden = true;
  missingForm.reset();
  missingFeedback.textContent = "";
  drawBoard(Array(total).fill(null), selected, true);
  byId("countdown").hidden = false;
  byId("count").textContent = "3";
  byId("count").dataset.beat = "3";
  show("play", "play-title");
  timer = window.setInterval(tick, 50);
}

function tick() {
  if (!round) return;
  if (!round.revealed) {
    const remaining = round.startAt - performance.now();
    if (remaining > 0) {
      const count = byId("count");
      const beat = String(Math.ceil(remaining / 1000));
      if (count.dataset.beat !== beat) {
        count.dataset.beat = beat;
        count.textContent = beat;
      }
      return;
    }
    drawBoard(round.values, round.key);
    byId("countdown").hidden = true;
    missingForm.hidden = round.key !== "missing";
    if (round.key !== "missing") byId("target").textContent = targetLabel(round.next, round.key);
    round.startAt = performance.now();
    round.revealed = true;
  }
  const elapsed = performance.now() - round.startAt;
  if (elapsed >= timeLimit) finish(false, timeLimit);
  else byId("clock").textContent = seconds(elapsed, 1);
}

function finish(completed, elapsed) {
  const finished = round;
  stopRound();
  const time = Math.max(10, Math.floor(elapsed / 10) * 10);
  result = { key: finished.key, mode: finished.mode, time, completed, submission: "idle" };
  byId("result-mode").textContent = finished.mode.title;
  byId("result-title").textContent = completed ? "挑战完成！" : "时间到";
  byId("result-time").textContent = seconds(time);
  const detail = finished.key === "missing" ? "缺少的数字是 " + finished.next + " · 答错 " + finished.wrong + " 次" :
    completed ? "点错 " + finished.wrong + " 次" : "找到了 " + finished.count + " / " + finished.goal;
  const previous = bestTimes.get(finished.key);
  if (completed && (previous === undefined || time < previous)) bestTimes.set(finished.key, time);
  byId("result-detail").textContent = detail + (completed ? " · 本次打开后的最快 " + seconds(bestTimes.get(finished.key)) : "");
  submit.disabled = false;
  submit.hidden = !bridge || !completed || !finished.mode.board;
  submitNote.hidden = false;
  submitNote.textContent = !completed ? "在 60 秒内完成即可获得成绩。" :
    bridge && finished.mode.board ? "提交后，成绩和平台昵称会出现在公开榜单。" : "练习模式";
  show("result", "result-title");
}

board.addEventListener("click", (event) => {
  const cell = event.target.closest("[data-value]");
  if (!cell || !round || !round.revealed || cell.disabled) return;
  const elapsed = performance.now() - round.startAt;
  if (elapsed >= timeLimit) {
    finish(false, timeLimit);
    return;
  }
  if (Number(cell.dataset.value) !== round.next) {
    round.wrong += 1;
    cell.classList.add("wrong");
    window.setTimeout(() => cell.classList.remove("wrong"), 190);
    return;
  }
  cell.disabled = true;
  cell.classList.add("done");
  cell.setAttribute("aria-label", targetLabel(round.next, round.key) + "，已完成");
  const check = document.createElement("span");
  check.className = "cell-check";
  check.setAttribute("aria-hidden", "true");
  check.textContent = "✓";
  cell.appendChild(check);
  round.count += 1;
  byId("progress").textContent = round.count + "/" + round.goal;
  progressFill.style.width = (100 * round.count / round.goal) + "%";
  if (round.count === round.goal) finish(true, elapsed);
  else {
    round.next += round.mode.step;
    byId("target").textContent = targetLabel(round.next, round.key);
  }
});

missingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!round || !round.revealed || round.key !== "missing") return;
  const elapsed = performance.now() - round.startAt;
  if (elapsed >= timeLimit) {
    finish(false, timeLimit);
  } else if (missingAnswer.valueAsNumber === round.next) {
    finish(true, elapsed);
  } else {
    round.wrong += 1;
    missingFeedback.textContent = "还差一点，再看看少了哪个数字。";
    missingAnswer.value = "";
    missingAnswer.focus();
  }
});

function hideRanking() {
  bridge = null;
  rankCache.clear();
  rankOpen.hidden = true;
  submit.hidden = true;
  if (activeSection === "rank") closeRank();
}

function isUnavailable(error) {
  return error && (error.errCode === 1005 || error.errCode === 10003);
}

async function submitScore() {
  const attempt = result;
  if (!bridge || !attempt || !attempt.mode.board || !attempt.completed || attempt.submission !== "idle") return;
  attempt.submission = "pending";
  submit.disabled = true;
  submitNote.textContent = "正在提交…";
  try {
    const response = await bridge.submitScore({ board: attempt.mode.board, score: -attempt.time });
    if (!response || !Number.isFinite(response.score)) throw new Error("Missing score confirmation");
    attempt.submission = "saved";
    rankCache.forEach((_, key) => {
      if (key.startsWith(attempt.mode.board + ":")) rankCache.delete(key);
    });
    if (activeSection === "rank" && rankMode.value === attempt.key) loadRank();
    if (result === attempt) {
      submit.hidden = true;
      submitNote.textContent = "成绩已提交，可打开排行榜查看。";
    }
  } catch (error) {
    if (isUnavailable(error)) hideRanking();
    // An unconfirmed write is read back from the leaderboard, never sent again from this run.
    attempt.submission = "unconfirmed";
    if (result === attempt) {
      submit.hidden = true;
      submitNote.textContent = bridge ? "暂未确认成绩是否已入榜，请在排行榜查看。" : "本局已记录为练习成绩。";
    }
  }
}

function rankData(options) {
  const key = options.board + ":" + options.period;
  const cached = rankCache.get(key);
  if (cached && Date.now() < cached.expires) return cached.promise;
  const api = bridge;
  const entry = { expires: Infinity, promise: null };
  async function read(attempt = 0) {
    try {
      return await Promise.all([api.getRankList(options), api.getMyRank(options)]);
    } catch (error) {
      const delays = [500, 1000, 2000, 4000];
      if (bridge !== api || !error || error.errCode !== 2002 || attempt >= delays.length) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, delays[attempt]));
      if (bridge !== api || rankCache.get(key) !== entry) throw error;
      return read(attempt + 1);
    }
  }
  entry.promise = read().then((data) => {
    entry.expires = Date.now() + 30000;
    return data;
  }, (error) => {
    if (rankCache.get(key) === entry) rankCache.delete(key);
    throw error;
  });
  rankCache.set(key, entry);
  return entry.promise;
}

async function loadRank() {
  if (!bridge && !previewRank) return;
  const request = ++rankRequest;
  const options = { board: modes[rankMode.value].board, period };
  const status = byId("rank-status");
  const list = byId("rank-list");
  const myRank = byId("my-rank");
  const retry = byId("rank-retry");
  byId("rank-preview").hidden = !previewRank;
  status.textContent = "正在加载榜单…";
  list.textContent = "";
  myRank.hidden = true;
  retry.hidden = true;
  try {
    const [leaders, mine] = previewRank ? [
      { data: (modes[rankMode.value].example || []).map((time, index) => ({
        rank: index + 1,
        nickname: "示例玩家 " + (index + 1),
        score: -(time - previewPeriodOffsets[period]),
      })) },
      { status: "NO_SCORE" },
    ] : await rankData(options);
    if (request !== rankRequest || activeSection !== "rank") return;
    if (!leaders || !Array.isArray(leaders.data) || !mine) throw new Error("Missing rank data");
    leaders.data.forEach(({ rank, score, nickname }) => {
      const row = document.createElement("li");
      const place = document.createElement("span");
      const name = document.createElement("span");
      const time = document.createElement("strong");
      place.textContent = String(rank);
      name.textContent = nickname || "小红书玩家";
      time.textContent = seconds(-score);
      row.append(place, name, time);
      list.appendChild(row);
    });
    status.textContent = leaders.data.length ? "" : "这期还没有成绩，来挑战第一局。";
    const rankText = {
      EXACT: () => "我的排名  #" + mine.rank + " · " + seconds(-mine.score),
      OVER_LIMIT: () => "我的排名  500+",
      NO_SCORE: () => "本期暂无个人成绩",
      NOT_PARTICIPATING: () => "完成并提交成绩后查看个人排名",
    }[mine.status];
    if (previewRank) {
      const best = bestTimes.get(rankMode.value);
      myRank.textContent = best === undefined ? "试玩完成后，这里会显示本次最快用时。" : "本次试玩最快 · " + seconds(best);
      myRank.hidden = false;
      return;
    }
    if (rankText) {
      myRank.textContent = rankText();
      myRank.hidden = false;
    }
  } catch (error) {
    if (isUnavailable(error)) hideRanking();
    if (request !== rankRequest || activeSection !== "rank") return;
    status.textContent = error && error.errCode === 2002 ? "榜单还在更新，稍后可以重试。" : "榜单暂时加载失败。";
    retry.hidden = false;
  }
}

function readClientVersion(options) {
  const raw = options && options.miniToolEnv && options.miniToolEnv.buildVersion;
  const buildVersion = Number(raw);
  return /^[1-9]\d{6,}$/.test(String(raw)) && Number.isSafeInteger(buildVersion)
    ? Math.floor(buildVersion / 1000) : null;
}

function applySafeArea(info) {
  if (!info) return;
  const buttons = info.menuButtons || {};
  const bottom = [buttons.capsule, buttons.back, buttons.me, buttons.share].reduce((top, rect) => {
    return rect && rect.width > 0 && rect.height > 0 ? Math.max(top, rect.bottom) : top;
  }, (info.safeArea && info.safeArea.top) || 0);
  document.documentElement.style.setProperty("--native-top", (bottom + 8) + "px");
}

async function connectNative() {
  const xhs = window.xhs;
  const api = xhs && xhs.miniTool;
  if (!api) return;
  let options = xhs.launchOptions;
  let version = readClientVersion(options);
  if (options && options.miniToolEnv) applySafeArea(options.miniToolEnv.windowInfo);
  if (version === null && typeof api.getLaunchOptions === "function") {
    try {
      options = await api.getLaunchOptions();
      version = readClientVersion(options);
      if (options && options.miniToolEnv) applySafeArea(options.miniToolEnv.windowInfo);
    } catch {
      return;
    }
  }
  if (version >= 9490 && typeof api.getWindowInfo === "function") {
    const refresh = () => api.getWindowInfo().then(applySafeArea).catch(() => {});
    requestAnimationFrame(refresh);
    window.addEventListener("resize", refresh);
  }
  if (version >= 9510 && ["getRankList", "getMyRank", "submitScore"].every((name) => typeof api[name] === "function")) {
    bridge = api;
    rankOpen.hidden = activeSection === "play" || activeSection === "rank";
  }
}

periodButtons.forEach((button) => button.addEventListener("click", () => {
  period = button.dataset.period;
  periodButtons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
  loadRank();
}));
rankOpen.addEventListener("click", () => {
  if (rankOpen.hidden) return;
  rankOrigin = activeSection;
  byId("rank-back-label").textContent = rankOrigin === "result" ? "返回成绩" : "返回首页";
  if (modes[selected].board) rankMode.value = selected;
  show("rank", "rank-title");
  loadRank();
});
rankBack.addEventListener("click", closeRank);
rankMode.addEventListener("change", loadRank);
byId("rank-retry").addEventListener("click", loadRank);
byId("home").addEventListener("click", home);
byId("quit").addEventListener("click", home);
byId("change").addEventListener("click", home);
byId("start").addEventListener("click", start);
byId("again").addEventListener("click", start);
submit.addEventListener("click", submitScore);
renderModes();
byId("start").disabled = false;
rankOpen.hidden = !previewRank;
connectNative();
