import { editionFor } from "../shared/brand.mjs";
import { renderPorcelain } from "./video/porcelain.mjs";
import { createSeededGrid, mulberry32 } from "../shared/grid.mjs";
import { describeMazeGuide, describeRadialSegment, getMazeGeometry, getRadialGeometry, polarToCartesian, rotateRadialGeometry } from "../shared/layouts.mjs";
import { clamp, clampDecimal } from "./video/numbers.mjs";
import {
  getMixedGeometry,
  getHexGeometry,
  getMosaicGeometry,
  getVoronoiGeometry,
  getPebbleGeometry,
  getBubbleGeometry,
  getFloatGeometry,
  getSpiralGeometry,
  rotateSpiralGeometry,
  describeSpiralGuide,
  getWaveGeometry,
  describeWaveGuides,
  getDualGeometry,
  getBreatheGeometry,
  getStarGeometry,
  describeStarPaths,
  describeStarGuides,
} from "./video/geometry.mjs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { spawn } from "node:child_process";
import { getDailyChallenge } from "./daily-challenge.mjs";

const FPS = 30;
const INTRO_SECONDS = 3;
const ROOT = resolve(new URL("..", import.meta.url).pathname);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FFMPEG = "/opt/homebrew/bin/ffmpeg";
const FFPROBE = "/opt/homebrew/bin/ffprobe";
const XCRUN = "/usr/bin/xcrun";
const SPEECH_SYNTHESIZER = resolve(ROOT, "scripts/synthesize-speech.swift");
const DEFAULT_OUTPUT = resolve(ROOT, "dist/gridfox-xiaohongshu.mp4");
const MUSIC_DIR = resolve(ROOT, "assets/music");

const canvasProfiles = {
  "9:16": {
    width: 1080,
    height: 1920,
    intro: {
      ghostLeft: 290,
      ghostTop: 512,
      ghostSize: 500,
      titleTop: 190,
      titleFont: 42,
      projectTop: 282,
      projectFont: 82,
      ringLeft: 360,
      ringTop: 1050,
      ringSize: 360,
      countTop: 1098,
      countFont: 202,
      readyTop: 1450,
      readyFont: 54,
      creditTop: 1668,
      creditFont: 34,
    },
    challenge: {
      brandTop: 86,
      brandFont: 46,
      titleTop: 178,
      titleFont: 78,
      subtitleTop: 296,
      subtitleFont: 38,
      timerTop: 370,
      timerFont: 78,
      boardLeft: 40,
      boardTop: 520,
      boardSize: 1000,
      boardHeight: 1160,
      tallBoardTop: 528,
      tallBoardHeight: 1040,
      creditTop: 1648,
      creditFont: 34,
    },
  },
  "3:4": {
    width: 1080,
    height: 1440,
    intro: {
      ghostLeft: 330,
      ghostTop: 352,
      ghostSize: 420,
      titleTop: 72,
      titleFont: 40,
      projectTop: 158,
      projectFont: 78,
      ringLeft: 390,
      ringTop: 805,
      ringSize: 300,
      countTop: 845,
      countFont: 168,
      readyTop: 1140,
      readyFont: 52,
      creditTop: 1272,
      creditFont: 32,
    },
    challenge: {
      brandTop: 54,
      brandFont: 42,
      titleTop: 126,
      titleFont: 70,
      subtitleTop: 226,
      subtitleFont: 34,
      timerTop: 284,
      timerFont: 72,
      boardLeft: 120,
      boardTop: 410,
      boardSize: 840,
      boardHeight: 840,
      tallBoardTop: 414,
      tallBoardHeight: 874,
      creditTop: 1362,
      creditFont: 30,
    },
  },
};

const musicProfiles = {
  none: null,
  soft: {
    bpm: 86,
    melody: [392, 440, 523.25, 587.33, 659.25, 587.33, 523.25, 440],
    bass: [196, 261.63, 293.66, 261.63],
    volume: 0.28,
  },
  focus: {
    bpm: 102,
    melody: [329.63, 392, 493.88, 523.25, 493.88, 392, 440, 523.25],
    bass: [164.81, 196, 246.94, 196],
    volume: 0.26,
  },
  energy: {
    bpm: 124,
    melody: [440, 523.25, 659.25, 783.99, 659.25, 523.25, 587.33, 659.25],
    bass: [220, 261.63, 329.63, 293.66],
    volume: 0.24,
  },
};

const themes = {
  warmblue: {
    ink: "#233e56", paper: "#faf7f0", surface: "#fffdf8",
    checker: "#e7eceb", checkerDark: "#d5dfdf", primary: "#355970",
    accent: "#be632e", startColor: "#ca622b", muted: "#727f86", grid: "#b4c3ca",
    colors: ["#233e56", "#355970", "#be632e", "#6b8a83"],
    motionRipples: true, rippleColor: "#90a9b6", rippleOpacity: 0.13, halo: false,
  },
  bubbles: {
    ink: "#e2f1f5", paper: "#0b192a", surface: "#112c42",
    checker: "#15364c", checkerDark: "#112c42", primary: "#8bc5dc",
    accent: "#ef987b", startColor: "#ef987b", muted: "#92b0c3", grid: "#33566c",
    colors: ["#e2f1f5", "#8bc5dc", "#ef987b", "#a6cfc6"], halo: false,
    quietBackground: true,
  },
  teal: {
    ink: "#f3eee2", paper: "#102c2c", surface: "#143333",
    checker: "#193b3b", checkerDark: "#143333", primary: "#bad9cf",
    accent: "#efb47f", startColor: "#efb47f", muted: "#9dbbb3", grid: "#365c58",
    colors: ["#f3eee2", "#bad9cf", "#efb47f", "#9dbbb3"],
    motionRipples: true, rippleColor: "#8eb8ac", rippleOpacity: 0.12, waveFill: "#1c4240", halo: false,
  },
  plum: {
    ink: "#f4eee4", paper: "#241a30", surface: "#241a30",
    checker: "#30223e", checkerDark: "#241a30", primary: "#e4d6e9",
    accent: "#efb27f", startColor: "#efb27f", muted: "#b7a5bf", grid: "#64516e",
    colors: ["#f4eee4", "#e4d6e9", "#efb27f", "#c6b3d4"],
    motionArcs: true, halo: false,
  },
  sage: {
    ink: "#244b40", paper: "#faf7ef", surface: "#faf7ef",
    checker: "#ecefe5", checkerDark: "#d7dfd2", primary: "#355e50",
    accent: "#bb602b", startColor: "#c46029", muted: "#788277", grid: "#b8c4b5",
    colors: ["#244b40", "#355e50", "#bb602b", "#66806f"],
    motionRipples: true, rippleColor: "#93aa96", halo: false,
  },
  midnight: {
    ink: "#ccebf5", paper: "#0c1929", surface: "#102237",
    checker: "#152a40", checkerDark: "#102237", primary: "#a3dbe9",
    accent: "#ccebf5", startColor: "#f2c879", muted: "#90afc3", grid: "#36536c",
    colors: ["#ccebf5", "#a3dbe9", "#d3b68f", "#99c6bc"],
    motionPalette: ["#769cb5", "#769cb5", "#769cb5"],
    motionRipples: true, rippleColor: "#769cb5", halo: false,
  },
  slate: {
    ink: "#20364d", paper: "#e7eef2", surface: "#f5f8fa",
    checker: "#d8e2e9", checkerDark: "#c5d3de", primary: "#315a73",
    accent: "#bd5b25", timer: "#bd5b25", muted: "#587084", grid: "#91a9b9",
    colors: ["#20364d", "#315a73", "#bd5b25", "#527d75"],
    motionPalette: ["#526f85", "#8b694e", "#527d75"], motionRipples: true,
    shiftDemo: false, halo: false,
  },
  cream: {
    ink: "#352c25", paper: "#f6f2e9", surface: "#fffaf0",
    checker: "#e5e8d9", checkerDark: "#d6caba",
    primary: "#496353", accent: "#ac563c", muted: "#756b60", grid: "#948675",
    colors: ["#352c25", "#496353", "#ac563c", "#526a7b"],
    pebblePalette: ["#f0dfbd", "#edc5af", "#c8d4bb", "#c4d3db"],
    pebbleInk: "#352c25", pebbleStroke: "#8a7a65",
    motionPalette: ["#a78450", "#b46c53", "#748b68"], halo: false,
  },
  fresh: {
    ink: "#18212f",
    paper: "#fffdf8",
    surface: "#ffffff",
    checker: "#e1ebe6",
    checkerDark: "#263c36",
    primary: "#116b5d",
    accent: "#ef6f48",
    muted: "#6d7789",
    grid: "#c9d3ce",
    colors: ["#18212f", "#2369c9", "#df4f3f", "#138a66", "#7b4cc2", "#c78919", "#00858a", "#c83f70"],
  },
  ocean: {
    ink: "#142134",
    paper: "#f8fbff",
    surface: "#ffffff",
    checker: "#e3edf7",
    checkerDark: "#26394d",
    primary: "#185c8f",
    accent: "#e45f4f",
    muted: "#65758d",
    grid: "#cfdae8",
    colors: ["#142134", "#1c66d2", "#d95550", "#17806d", "#6652c7", "#b57c10", "#007c8f", "#b94672"],
  },
  vivid: {
    ink: "#1d1a2e",
    paper: "#fffaf4",
    surface: "#ffffff",
    checker: "#f1e4d6",
    checkerDark: "#42342b",
    primary: "#b5531f",
    accent: "#f05f38",
    muted: "#756f86",
    grid: "#e2d8cc",
    colors: ["#1d1a2e", "#1668d9", "#e2473f", "#11885d", "#8053cf", "#c47a00", "#00848f", "#cf3d7d"],
  },
  neon: {
    ink: "#eff9ff",
    paper: "#070b1a",
    surface: "#0d1429",
    checker: "#132542",
    checkerDark: "#111c35",
    primary: "#35e7ff",
    accent: "#ff4fd8",
    muted: "#91a4c9",
    grid: "#28496d",
    colors: ["#eff9ff", "#35e7ff", "#ff5a7a", "#75ff92", "#b18cff", "#ffd166", "#36f1cd", "#ff72cf"],
    glow: true,
    halo: false,
  },
};

const args = parseArgs(process.argv.slice(2));
const dailyChallenge = args.daily === true || args.daily === "true" ? getDailyChallenge() : null;
const aspect = String(args.aspect ?? "9:16");
const canvas = canvasProfiles[aspect] ?? canvasProfiles["9:16"];
const WIDTH = canvas.width;
const HEIGHT = canvas.height;
let duration = clamp(Number(args.duration ?? 120), 1, 600);
const requestedShuffleInterval = clamp(Number(args["shuffle-interval"] ?? 0), 0, 120);
const midpointEffect = String(args.midpoint ?? "true") !== "false";
const urgencySeconds = Math.min(duration, clamp(Number(args.urgency ?? 10), 0, 60));
const endScreenSeconds = clamp(Number(args["end-screen"] ?? 1), 0, 5);
const themeName = String(args.theme ?? dailyChallenge?.theme ?? "fresh");
const colorCount = clamp(Number(args.colors ?? dailyChallenge?.colors ?? 4), 1, 8);
const size = clamp(Number(args.size ?? dailyChallenge?.size ?? 6), 4, 7);
const mosaicGridMode = args["mosaic-grid"] === true || String(args["mosaic-grid"] ?? "false") === "true";
const order = String(args.order ?? dailyChallenge?.order ?? "asc") === "desc" ? "desc" : "asc";
const introStyle = String(args["intro-style"] ?? "fast") === "showcase" ? "showcase" : "fast";
const showIntroSeries = String(args["intro-series"] ?? "true") !== "false";
const familyMode = args.family === true || String(args.family ?? "false") === "true";
const followMode = args.follow === true || String(args.follow ?? "false") === "true";
const requestedFollowStepSeconds = clampDecimal(Number(args["follow-step-seconds"] ?? 0), 0, 10);
const followHintAt = clampDecimal(Number(args["follow-hint-at"] ?? 0.5), 0.2, 0.85);
const layoutArg = String(args.layout ?? dailyChallenge?.layout ?? "grid");
const requestedCellStyle = String(args["cell-style"] ?? "plain");
const cellStyle = ["checker", "checker-dark", "outline-mix", "distractors", "peripheral", "tilted", "borderless", "scattered"].includes(requestedCellStyle) ? requestedCellStyle : "plain";
const layout =
  layoutArg === "voronoi"
    ? "voronoi"
    : layoutArg === "pebble"
    ? "pebble"
    : layoutArg === "missing"
    ? "missing"
    : layoutArg === "blink"
    ? "blink"
    : layoutArg === "shift"
    ? "shift"
    : layoutArg === "alphabet"
    ? "alphabet"
    : layoutArg === "redblack"
    ? "redblack"
    : layoutArg === "mixed"
    ? "mixed"
    : layoutArg === "star"
    ? "star"
    : layoutArg === "breathe"
    ? "breathe"
    : layoutArg === "dual"
    ? "dual"
    : layoutArg === "wave"
    ? "wave"
    : layoutArg === "maze"
    ? "maze"
    : layoutArg === "spiral"
    ? "spiral"
    : layoutArg === "float"
      ? "float"
      : layoutArg === "mosaic"
      ? "mosaic"
      : layoutArg === "hex"
        ? "hex"
        : layoutArg === "radial"
          ? "radial"
          : "grid";
if (requestedShuffleInterval > 0 && layout !== "grid") {
  throw new Error("--shuffle-interval currently supports --layout grid only");
}
if (familyMode && layout !== "grid") {
  throw new Error("--family currently supports --layout grid only");
}
if (familyMode && requestedShuffleInterval > 0) {
  throw new Error("--family does not support --shuffle-interval");
}
if (followMode && layout !== "grid") {
  throw new Error("--follow currently supports --layout grid only");
}
if (followMode && (familyMode || requestedShuffleInterval > 0)) {
  throw new Error("--follow does not support --family or --shuffle-interval");
}
const shuffleInterval = layout === "grid" ? requestedShuffleInterval : 0;
const rotation =
  ["radial", "spiral"].includes(layout) && ["slow", "fast"].includes(String(args.rotation))
    ? String(args.rotation)
    : "none";
const redBlackRule =
  layout === "redblack" && String(args["redblack-rule"] ?? "basic") === "advanced" ? "advanced" : "basic";
const blinkInterval = clampDecimal(Number(args["blink-interval"] ?? 4), 2, 10);
const blinkHiddenSeconds = clampDecimal(
  Number(args["blink-hidden-seconds"] ?? 1),
  0.5,
  Math.max(0.5, blinkInterval - 1),
);
const shiftInterval = clampDecimal(Number(args["shift-interval"] ?? 5), 3, 12);
const dynamicBackground = String(args["dynamic-background"] ?? "true") !== "false";
const reducedBackgroundMotion = rotation !== "none" || ["shift", "float", "breathe", "star", "wave", "blink", "pebble"].includes(layout);
const captureFps =
  dynamicBackground || layout === "pebble"
    ? clamp(Number(args["capture-fps"] ?? 12), 8, 24)
    : followMode
    ? clamp(Number(args["capture-fps"] ?? 6), 2, 12)
    : layout === "shift"
    ? clamp(Number(args["capture-fps"] ?? 12), 8, 24)
    : layout === "blink"
    ? clamp(Number(args["capture-fps"] ?? 4), 2, 12)
    : rotation === "none" && layout !== "float" && layout !== "breathe"
    ? 1
    : clamp(Number(args["capture-fps"] ?? 12), 2, 24);
const seed = Number.isFinite(Number(args.seed)) ? Number(args.seed) : (dailyChallenge?.seed ?? Date.now());
const musicName = String(args.music ?? "soft");
const music = Object.hasOwn(musicProfiles, musicName) ? musicProfiles[musicName] : musicProfiles.soft;
const musicTrack = args["music-track"] ? String(args["music-track"]) : null;
if (musicTrack && basename(musicTrack) !== musicTrack) {
  throw new Error("--music-track only accepts a filename from assets/music");
}
const musicFile = musicTrack
  ? resolve(MUSIC_DIR, musicTrack)
  : args["music-file"]
    ? resolve(ROOT, String(args["music-file"]))
    : null;
const voiceoverEnabled = args["voice-over"] === true || String(args["voice-over"] ?? "false") === "true";
const voiceName = String(args["voice-name"] ?? "Li-Mu");
const voiceRate = clamp(Number(args["voice-rate"] ?? 182), 120, 260);
const voiceCountdownRatio = clamp(Number(args["voice-countdown-at"] ?? 0.5), 0.3, 0.8);
const challengeDay = clamp(
  Number(args.day ?? dailyChallenge?.day ?? getDailyChallenge().day),
  1,
  9999,
);
const edition = editionFor(themeName);
if (edition && (!["missing", "grid", "alphabet"].includes(layout) || !["3:4", "9:16"].includes(aspect)
  || !["plain", "checker"].includes(cellStyle) || voiceoverEnabled || familyMode || followMode || shuffleInterval)) {
  throw new Error("GridFox editions support grid, checker, alphabet and missing in 3:4 or 9:16 without voice, family, follow or shuffle.");
}
const output = resolve(ROOT, args.output ?? DEFAULT_OUTPUT);
const theme = themes[themeName] ?? themes.fresh;

if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}`);
if (!existsSync(FFMPEG)) throw new Error(`ffmpeg not found at ${FFMPEG}`);
if (voiceoverEnabled && !existsSync(XCRUN)) throw new Error(`xcrun not found at ${XCRUN}`);
if (voiceoverEnabled && !existsSync(SPEECH_SYNTHESIZER)) {
  throw new Error(`Speech synthesizer not found at ${SPEECH_SYNTHESIZER}`);
}

await mkdir(resolve(ROOT, ".tmp"), { recursive: true });
const tempDir = await mkdtemp(resolve(ROOT, ".tmp/promo-video-"));
const framesDir = resolve(tempDir, "frames");
const chromeProfile = resolve(tempDir, "chrome-profile");
await mkdir(framesDir);
await mkdir(dirname(output), { recursive: true });

const total = getChallengeTotal(size, layout);
if (followMode && requestedFollowStepSeconds > 0) {
  duration = requestedFollowStepSeconds * total;
}
const missingNumber =
  layout === "missing"
    ? clamp(Number(args["missing-number"] ?? getSeededMissingNumber(seed, total)), 1, total)
    : null;
const narrationText = voiceoverEnabled
  ? String(
      args["voice-text"] ??
        getNarrationText({
          layout,
          size,
          total,
          duration,
          order,
          cellStyle,
          redBlackRule,
          rotation,
          shuffleInterval,
          familyMode,
          followMode,
        }),
    )
  : null;
const narration = narrationText
  ? await prepareNarration({ text: narrationText, voiceName, voiceRate })
  : null;
const voiceoverSeconds = narration ? Math.ceil(narration.duration + 0.35) : 0;
const demoSeconds = theme.shiftDemo && layout === "shift" ? 3 : 0;
const countdownStartSeconds = demoSeconds + (narration
  ? Math.min(voiceoverSeconds * voiceCountdownRatio, Math.max(0, voiceoverSeconds - INTRO_SECONDS))
  : 0);
const grid = createSeededGrid(total, seed).map((value) => (value === missingNumber ? 0 : value));
const shuffleRoundCount = shuffleInterval > 0 ? Math.ceil(duration / shuffleInterval) : 1;
const challengeGrids = Array.from({ length: shuffleRoundCount }, (_, roundIndex) =>
  roundIndex === 0 ? grid : createSeededGrid(total, seed + roundIndex * 0x9e3779b1),
);
const shiftRoundCount = layout === "shift" ? Math.ceil(duration / shiftInterval) : 1;
const shiftGrids = [grid];
for (let roundIndex = 1; roundIndex < shiftRoundCount; roundIndex += 1) {
  shiftGrids.push(createShiftedGrid(shiftGrids[roundIndex - 1], seed + roundIndex * 0x51f15e));
}
const challengeStartSeconds = demoSeconds + (narration ? voiceoverSeconds : INTRO_SECONDS);
const totalDurationSeconds = challengeStartSeconds + duration + endScreenSeconds;
const totalFrames = Math.ceil(totalDurationSeconds * captureFps);
const chrome = await launchChrome(chromeProfile);

try {
  const client = await createPageClient(chrome.port);
  await client.send("Page.enable");
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });

  for (let frame = 0; frame < totalFrames; frame += 1) {
    const second = frame / captureFps;
    const challengeSecond = Math.max(0, second - challengeStartSeconds);
    const timeUp = challengeSecond >= duration;
    const shuffleRound =
      shuffleInterval > 0
        ? Math.min(Math.floor(challengeSecond / shuffleInterval), shuffleRoundCount - 1)
        : 0;
    const shiftRound =
      layout === "shift"
        ? Math.min(Math.floor(challengeSecond / shiftInterval), shiftRoundCount - 1)
        : 0;
    const shiftPhase = layout === "shift" ? challengeSecond % shiftInterval : shiftInterval;
    const shiftProgressLinear = shiftRound === 0 ? 1 : clampDecimal(shiftPhase / 1.05, 0, 1);
    const shiftProgress = shiftProgressLinear * shiftProgressLinear * (3 - 2 * shiftProgressLinear);
    const framePath = resolve(framesDir, `frame-${String(frame).padStart(4, "0")}.png`);
    const html = edition
      ? renderPorcelain({
          grid, size: Math.sqrt(grid.length), answer: missingNumber, second, start: challengeStartSeconds,
          duration, edition, aspect, layout, order, cellStyle, dynamicBackground,
        })
      : second < demoSeconds
        ? renderChallengeHtml({
            elapsedMs: second * 1000, timeUp: false, grid, theme, colorCount, size, order, layout,
            cellStyle, duration, midpointEffect: false, urgencySeconds: 0, rotation,
            redBlackRule, seed, shuffleInterval: 0, shuffleRound: 0, shuffleRoundCount: 1,
            previousGrid: shiftGrids[1], shiftRound: 1,
            shiftProgress: (() => { const p = clampDecimal((second - 0.4) / 1.6, 0, 1); return p * p * (3 - 2 * p); })(),
            demoMode: true,
          })
        : second < countdownStartSeconds && introStyle === "showcase"
        ? renderVideoIntroHtml({
            introStyle,
            countdown: null,
            voiceoverText: narrationText,
            day: challengeDay,
            grid,
            theme,
            colorCount,
            size,
            order,
            layout,
            cellStyle,
            redBlackRule,
            rotation,
            shuffleInterval,
            seed,
            duration,
            familyMode,
            followMode,
          })
        : second < challengeStartSeconds
        ? renderVideoIntroHtml({
            introStyle,
            countdown:
              introStyle === "fast"
                ? Math.max(1, 3 - Math.floor((second - demoSeconds) / Math.max(0.001, (challengeStartSeconds - demoSeconds) / 3)))
                : second - countdownStartSeconds < 1
                  ? 3
                  : second - countdownStartSeconds < 2
                    ? 2
                    : 1,
            day: narration ? challengeDay : null,
            grid,
            theme,
            colorCount,
            size,
            order,
            layout,
            cellStyle,
            redBlackRule,
            rotation,
            shuffleInterval,
            seed,
            duration,
            familyMode,
            followMode,
          })
        : renderChallengeHtml({
            elapsedMs: Math.min(challengeSecond, duration) * 1000,
            timeUp,
            grid: layout === "shift" ? shiftGrids[shiftRound] : challengeGrids[shuffleRound],
            previousGrid: layout === "shift" && shiftRound > 0 ? shiftGrids[shiftRound - 1] : null,
            shiftRound,
            shiftProgress,
            theme,
            colorCount,
            size,
            order,
            layout,
            cellStyle,
            duration,
            midpointEffect,
            urgencySeconds,
            rotation,
            redBlackRule,
            seed,
            shuffleInterval,
            shuffleRound,
            shuffleRoundCount,
            familyMode,
            followMode,
          });
    await setHtml(client, html);
    const screenshot = await client.send("Page.captureScreenshot", { format: "png", fromSurface: true });
    await writeFile(framePath, Buffer.from(screenshot.data, "base64"));
    process.stdout.write(`\rRendered frame ${frame + 1}/${totalFrames}`);
  }

  process.stdout.write("\nEncoding MP4...\n");
  const audio = await prepareAudioInput({
    music,
    musicFile,
    duration: totalDurationSeconds,
    narrationFile: narration?.path ?? null,
    narrationDuration: narration?.duration ?? 0,
    musicDelay: countdownStartSeconds,
  });
  await run(FFMPEG, [
    "-y",
    "-framerate",
    String(captureFps),
    "-i",
    resolve(framesDir, "frame-%04d.png"),
    ...audio.inputArgs,
    "-t",
    String(totalDurationSeconds),
    "-r",
    String(FPS),
    ...audio.filterArgs,
    "-c:v",
    "libx264",
    ...audio.codecArgs,
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    output,
  ]);
} finally {
  chrome.process.kill("SIGTERM");
  await waitForExit(chrome.process, 2_000);
  await cleanupTempDir(tempDir);
}

console.log(`Done: ${output}`);
if (missingNumber !== null) console.log(`Missing number: ${missingNumber}`);
if (narrationText) console.log(`Voice-over: ${narrationText}`);

async function prepareNarration({ text, voiceName, voiceRate }) {
  const narrationPath = resolve(tempDir, "narration.caf");
  const moduleCache = resolve(tempDir, "swift-module-cache");
  await mkdir(moduleCache, { recursive: true });
  await run(XCRUN, [
    "swift",
    "-module-cache-path",
    moduleCache,
    SPEECH_SYNTHESIZER,
    "--voice",
    getVoiceIdentifier(voiceName),
    "--rate",
    String(getSpeechRate(voiceRate)),
    "--output",
    narrationPath,
    "--text",
    text,
  ]);
  const duration = Number(
    await runCapture(FFPROBE, [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      narrationPath,
    ]),
  );
  if (!Number.isFinite(duration) || duration <= 0) throw new Error("Unable to determine voice-over duration");
  return { path: narrationPath, duration };
}

function getVoiceIdentifier(voiceName) {
  const voices = {
    "li-mu": "com.apple.ttsbundle.siri_limu_zh-CN_compact",
    limu: "com.apple.ttsbundle.siri_limu_zh-CN_compact",
    "yu-shu": "com.apple.ttsbundle.siri_yushu_zh-CN_compact",
    yushu: "com.apple.ttsbundle.siri_yushu_zh-CN_compact",
    tingting: "com.apple.voice.compact.zh-CN.Tingting",
  };
  return voices[voiceName.toLowerCase()] ?? voiceName;
}

function getSpeechRate(wordsPerMinute) {
  return clamp(0.46 + (wordsPerMinute - 165) * 0.002, 0.35, 0.65).toFixed(3);
}

async function prepareAudioInput({
  music,
  musicFile,
  duration,
  narrationFile = null,
  narrationDuration = 0,
  musicDelay = 0,
}) {
  if (narrationFile) {
    return prepareNarratedAudio({ music, musicFile, duration, narrationFile, narrationDuration, musicDelay });
  }

  if (musicFile) {
    if (!existsSync(musicFile)) throw new Error(`Music file not found: ${musicFile}`);
    return {
      inputArgs: ["-stream_loop", "-1", "-i", musicFile],
      filterArgs: getAudioMapArgs(duration, 0.72),
      codecArgs: ["-c:a", "aac", "-b:a", "160k", "-shortest"],
    };
  }

  if (!music) {
    return {
      inputArgs: [],
      filterArgs: ["-an"],
      codecArgs: [],
    };
  }

  const audioPath = resolve(tempDir, "music.wav");
  await writeGeneratedMusicWav(audioPath, duration, music);
  return {
    inputArgs: ["-i", audioPath],
    filterArgs: getAudioMapArgs(duration, 1),
    codecArgs: ["-c:a", "aac", "-b:a", "128k", "-shortest"],
  };
}

async function prepareNarratedAudio({ music, musicFile, duration, narrationFile, narrationDuration, musicDelay }) {
  if (!existsSync(narrationFile)) throw new Error(`Voice-over file not found: ${narrationFile}`);
  if (musicFile && !existsSync(musicFile)) throw new Error(`Music file not found: ${musicFile}`);

  const combinedPath = resolve(tempDir, "narrated-audio.wav");
  const musicDuration = Math.max(0, duration - musicDelay);
  let resolvedMusicFile = musicFile;
  let musicVolume = 0.72;

  if (!resolvedMusicFile && music) {
    resolvedMusicFile = resolve(tempDir, "music.wav");
    musicVolume = 1;
    await writeGeneratedMusicWav(resolvedMusicFile, Math.max(1, musicDuration), music);
  }

  if (!resolvedMusicFile || musicDuration <= 0) {
    await run(FFMPEG, [
      "-y",
      "-i",
      narrationFile,
      "-af",
      `highpass=f=80,lowpass=f=10000,acompressor=threshold=-18dB:ratio=2:attack=20:release=180,apad=pad_dur=${duration},atrim=0:${duration},aresample=44100`,
      "-c:a",
      "pcm_s16le",
      combinedPath,
    ]);
  } else {
    const fadeOutStart = Math.max(0, musicDuration - 2);
    const delayMs = Math.round(musicDelay * 1000);
    const voiceOverlapDuration = Math.max(0, narrationDuration - musicDelay);
    const duckedMusicVolume = Number((musicVolume * 0.38).toFixed(3));
    await run(FFMPEG, [
      "-y",
      "-stream_loop",
      "-1",
      "-i",
      resolvedMusicFile,
      "-i",
      narrationFile,
      "-filter_complex",
      `[0:a]atrim=0:${musicDuration},asetpts=PTS-STARTPTS,volume='if(lt(t,${voiceOverlapDuration}),${duckedMusicVolume},${musicVolume})':eval=frame,afade=t=in:st=0:d=1,afade=t=out:st=${fadeOutStart}:d=2,adelay=${delayMs}:all=1[music];[1:a]highpass=f=80,lowpass=f=10000,acompressor=threshold=-18dB:ratio=2:attack=20:release=180[voice];[voice][music]amix=inputs=2:duration=longest:normalize=0,atrim=0:${duration},aresample=44100[mix]`,
      "-map",
      "[mix]",
      "-c:a",
      "pcm_s16le",
      combinedPath,
    ]);
  }

  return {
    inputArgs: ["-i", combinedPath],
    filterArgs: ["-map", "0:v", "-map", "1:a"],
    codecArgs: ["-c:a", "aac", "-b:a", "128k", "-shortest"],
  };
}

function getAudioMapArgs(duration, volume) {
  const fadeOutStart = Math.max(0, duration - 2);
  return [
    "-map",
    "0:v",
    "-map",
    "1:a",
    "-af",
    `volume=${volume},afade=t=in:st=0:d=1,afade=t=out:st=${fadeOutStart}:d=2`,
  ];
}

async function writeGeneratedMusicWav(path, duration, profile) {
  const sampleRate = 44100;
  const channelCount = 1;
  const bytesPerSample = 2;
  const sampleCount = Math.ceil(duration * sampleRate);
  const dataSize = sampleCount * channelCount * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);
  const beatDuration = 60 / profile.bpm;

  writeAscii(buffer, 0, "RIFF");
  buffer.writeUInt32LE(36 + dataSize, 4);
  writeAscii(buffer, 8, "WAVE");
  writeAscii(buffer, 12, "fmt ");
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(channelCount, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channelCount * bytesPerSample, 28);
  buffer.writeUInt16LE(channelCount * bytesPerSample, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);
  writeAscii(buffer, 36, "data");
  buffer.writeUInt32LE(dataSize, 40);

  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / sampleRate;
    const beat = Math.floor(time / beatDuration);
    const beatPosition = (time % beatDuration) / beatDuration;
    const melodyFrequency = profile.melody[beat % profile.melody.length];
    const bassFrequency = profile.bass[Math.floor(beat / 2) % profile.bass.length];
    const melodyEnvelope = Math.min(1, beatPosition / 0.08) * Math.exp(-beatPosition * 2.6);
    const bassEnvelope = 0.42 + 0.2 * Math.sin(Math.PI * beatPosition);
    const shimmerFrequency = profile.melody[(beat + 2) % profile.melody.length] * 2;

    const melody =
      Math.sin(Math.PI * 2 * melodyFrequency * time) * 0.62 +
      Math.sin(Math.PI * 4 * melodyFrequency * time) * 0.14;
    const bass = Math.sin(Math.PI * 2 * bassFrequency * time) * 0.34 * bassEnvelope;
    const shimmer = Math.sin(Math.PI * 2 * shimmerFrequency * time) * 0.08 * Math.exp(-beatPosition * 3.8);
    const fadeIn = Math.min(1, time / 1.2);
    const fadeOut = Math.min(1, Math.max(0, (duration - time) / 2));
    const value = (melody * melodyEnvelope + bass + shimmer) * profile.volume * fadeIn * fadeOut;
    const sample = Math.max(-1, Math.min(1, value));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + index * 2);
  }

  await writeFile(path, buffer);
}

function writeAscii(buffer, offset, value) {
  buffer.write(value, offset, value.length, "ascii");
}

function renderVideoIntroHtml({
  introStyle,
  countdown,
  voiceoverText = null,
  day = null,
  grid,
  theme,
  colorCount,
  size,
  order,
  layout,
  cellStyle,
  redBlackRule,
  rotation,
  shuffleInterval,
  seed,
  duration,
  familyMode,
  followMode,
}) {
  if (introStyle === "showcase") {
    return renderIntroHtml({
      countdown,
      voiceoverText,
      day,
      theme,
      size,
      layout,
      cellStyle,
      redBlackRule,
      rotation,
      shuffleInterval,
      seed,
      familyMode,
      followMode,
    });
  }

  return renderChallengeHtml({
    elapsedMs: 0,
    timeUp: false,
    grid,
    theme,
    colorCount,
    size,
    order,
    layout,
    cellStyle,
    duration,
    midpointEffect: false,
    urgencySeconds: 0,
    rotation,
    redBlackRule,
    seed,
    shuffleInterval,
    shuffleRound: 0,
    shuffleRoundCount: 1,
    introOverlay: { countdown, voiceoverText, day },
    familyMode,
    followMode,
  });
}

function renderIntroHtml({
  countdown,
  voiceoverText = null,
  day = null,
  theme,
  size,
  layout,
  cellStyle,
  redBlackRule,
  rotation,
  shuffleInterval,
  seed,
  familyMode,
  followMode,
}) {
  const total = getChallengeTotal(size, layout);
  const gridSize = ["redblack", "alphabet"].includes(layout) ? 5 : size;
  const metrics = canvas.intro;
  const projectLabel = getProjectLabelHtml({
    layout,
    size,
    total,
    cellStyle,
    redBlackRule,
    rotation,
    shuffleInterval,
    familyMode,
    followMode,
  });
  const projectLabelLength = projectLabel.replace(/<[^>]+>/g, "").replace(/\s/g, "").length;
  const projectFont = Math.round(
    metrics.projectFont * (projectLabelLength >= 11 ? 0.78 : projectLabelLength >= 9 ? 0.88 : 1),
  );

  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      body {
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        margin: 0;
        overflow: hidden;
        background: ${theme.paper};
        font-family: Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Arial, sans-serif;
      }
      .stage { position: relative; width: ${WIDTH}px; height: ${HEIGHT}px; color: ${theme.ink}; }
      .intro-motif {
        position: absolute; left: ${metrics.ghostLeft}px; top: ${metrics.ghostTop}px;
        width: ${metrics.ghostSize}px; height: ${metrics.ghostSize}px;
        opacity: ${theme.glow ? 0.3 : 0.15};
        border: 2px solid ${theme.grid}; border-radius: 22px; overflow: hidden;
        ${theme.halo ? `filter: drop-shadow(0 0 12px ${theme.primary}33);` : ""}
      }
      .intro-motif svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .intro-motif .motif-cell {
        fill: ${theme.surface}; stroke: ${theme.primary}; stroke-width: 0.7;
      }
      .intro-motif .motif-line {
        fill: none; stroke: ${theme.primary}; stroke-width: 0.78;
        stroke-linecap: round; stroke-linejoin: round;
      }
      .intro-motif .motif-soft { opacity: 0.58; }
      .motif-grid {
        width: 100%; height: 100%;
        background:
          linear-gradient(${theme.grid} 2px, transparent 2px),
          linear-gradient(90deg, ${theme.grid} 2px, transparent 2px);
        background-size: ${metrics.ghostSize / gridSize}px ${metrics.ghostSize / gridSize}px;
      }
      .motif-grid.checker {
        background: repeating-conic-gradient(${theme.primary} 0 25%, transparent 0 50%) 0 0 / ${
          (metrics.ghostSize / gridSize) * 2
        }px ${(metrics.ghostSize / gridSize) * 2}px;
      }
      .motif-symbol {
        position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
        color: ${theme.primary}; font-size: ${Math.round(metrics.ghostSize * 0.28)}px; font-weight: 950;
      }
      .title {
        position: absolute; top: ${metrics.titleTop}px; left: 12%; width: 76%;
        display: flex; align-items: center; justify-content: space-between;
        color: ${theme.muted}; font-size: ${metrics.titleFont}px; font-weight: 800;
        letter-spacing: 0.08em;
      }
      .title-centered { justify-content: center; }
      .day-badge {
        flex: 0 0 auto; padding: 10px 22px; border: 2px solid ${theme.primary}55;
        border-radius: 999px; color: ${theme.primary}; background: ${theme.primary}14;
        font-size: 0.78em; font-weight: 900; letter-spacing: 0.06em;
      }
      .project {
        position: absolute; top: ${metrics.projectTop}px; left: 0; width: 100%;
        text-align: center; color: ${theme.primary}; font-size: ${projectFont}px; font-weight: 950;
        letter-spacing: 0.01em; line-height: 1.08;
      }
      .project span { color: ${theme.accent}; font-size: 0.9em; }
      .ring {
        position: absolute; left: ${metrics.ringLeft}px; top: ${metrics.ringTop}px;
        width: ${metrics.ringSize}px; height: ${metrics.ringSize}px;
        border: 12px solid ${theme.grid}; border-top-color: ${theme.accent};
        border-radius: 50%;
      }
      .count {
        position: absolute; top: ${metrics.countTop}px; left: 0; width: 100%;
        text-align: center; color: ${theme.accent}; font-size: ${metrics.countFont}px; font-weight: 950;
      }
      .status {
        position: absolute; left: 0; width: 100%;
        text-align: center; color: ${theme.muted};
        font-size: ${Math.round(metrics.readyFont * 0.72)}px; font-weight: 850;
        letter-spacing: 0.12em;
      }
      .voice-cue {
        position: absolute; top: ${Math.round(metrics.ghostTop + metrics.ghostSize + (aspect === "3:4" ? 44 : 54))}px;
        left: 0; width: 100%; text-align: center;
      }
      .sound-wave {
        height: 42px; display: flex; align-items: center; justify-content: center;
        gap: 10px; margin-bottom: 24px;
      }
      .sound-wave i {
        display: block; width: 7px; border-radius: 999px;
        background: ${theme.glow ? `linear-gradient(180deg, ${theme.primary}, ${theme.accent})` : theme.primary};
        ${theme.halo ? `box-shadow: 0 0 10px ${theme.primary}88;` : ""}
      }
      .sound-wave i:nth-child(1), .sound-wave i:nth-child(5) { height: 16px; opacity: 0.55; }
      .sound-wave i:nth-child(2), .sound-wave i:nth-child(4) { height: 29px; opacity: 0.78; }
      .sound-wave i:nth-child(3) { height: 42px; }
      .voice-status {
        position: relative; display: inline-flex; align-items: center; justify-content: center;
        width: auto; color: ${theme.primary};
        font-size: ${Math.round(metrics.readyFont * 1.12)}px; font-weight: 950;
        letter-spacing: 0.2em; line-height: 1;
        ${
          theme.glow
            ? `background: linear-gradient(90deg, ${theme.primary}, ${theme.accent});
               -webkit-background-clip: text; background-clip: text; color: transparent;
               filter: ${theme.halo ? `drop-shadow(0 0 10px ${theme.primary}55)` : "none"};`
            : ""
        }
      }
      .voice-status::before, .voice-status::after {
        content: ""; width: 74px; height: 2px; margin: 0 24px;
        background: linear-gradient(90deg, transparent, ${theme.primary}); opacity: 0.6;
      }
      .voice-status::after { transform: rotate(180deg); }
      .countdown-status { top: ${metrics.readyTop}px; }
      .credit {
        position: absolute; top: ${metrics.creditTop}px; left: 0; width: 100%;
        text-align: center; color: ${theme.muted}; font-size: ${metrics.creditFont}px; font-weight: 800;
      }
    </style>
  </head>
  <body>
    <main class="stage">
      ${renderIntroMotif({ layout, size, total, cellStyle, rotation, seed })}
      <div class="title${day ? "" : " title-centered"}"><span>${familyMode ? "亲子专注力训练" : "每日舒尔特训练"}</span>${day ? `<span class="day-badge">DAY ${day}</span>` : ""}</div>
      <div class="project">${projectLabel}</div>
      ${voiceoverText ? "" : `<div class="ring"></div><div class="count">${countdown}</div>`}
      ${
        voiceoverText
          ? '<div class="voice-cue"><div class="sound-wave"><i></i><i></i><i></i><i></i><i></i></div><div class="voice-status">请听规则</div></div>'
          : '<div class="status countdown-status">准备开始</div>'
      }
    </main>
  </body>
</html>`;
}

function renderIntroMotif({ layout, size, total, cellStyle, seed }) {
  if (["grid", "blink", "shift", "alphabet", "redblack", "missing", "mixed"].includes(layout)) {
    const checker = cellStyle === "checker" || cellStyle === "checker-dark";
    const symbol =
      layout === "missing"
        ? '<div class="motif-symbol">?</div>'
        : layout === "alphabet"
          ? '<div class="motif-symbol" style="font-size:118px;letter-spacing:.22em">A·Y</div>'
          : layout === "redblack"
            ? '<div class="motif-symbol" style="font-size:96px">●&nbsp;●</div>'
            : "";
    return `<div class="intro-motif"><div class="motif-grid${checker ? " checker" : ""}"></div>${symbol}</div>`;
  }

  let viewBox = "0 0 100 100";
  let content = "";

  if (layout === "voronoi") {
    const geometry = getVoronoiGeometry(total, seed);
    content = `<defs><clipPath id="intro-voronoi"><circle cx="50" cy="50" r="47"></circle></clipPath></defs>
      <g clip-path="url(#intro-voronoi)">${geometry
        .map((cell) => `<polygon class="motif-cell" points="${cell.points}"></polygon>`)
        .join("")}</g>
      <circle class="motif-line" cx="50" cy="50" r="47"></circle>`;
  } else if (layout === "mosaic") {
    viewBox = "0 0 100 104";
    content = getMosaicGeometry(total, total === size * size ? size : 5)
      .map((cell) => `<polygon class="motif-cell" points="${cell.points}"></polygon>`)
      .join("");
  } else if (layout === "hex") {
    viewBox = "0 0 100 104";
    content = getHexGeometry()
      .map((cell) => `<polygon class="motif-cell" points="${cell.points}"></polygon>`)
      .join("");
  } else if (layout === "radial") {
    content = `${getRadialGeometry(total)
      .map((cell) => `<path class="motif-cell" d="${describeRadialSegment(cell)}"></path>`)
      .join("")}<circle class="motif-cell" cx="50" cy="50" r="8"></circle>`;
  } else if (layout === "float") {
    viewBox = "0 0 100 86";
    content = `<rect class="motif-line motif-soft" x="2" y="2" width="96" height="82" rx="4"></rect>${getFloatGeometry(0)
      .map(
        (cell) =>
          `<circle class="motif-cell" cx="${cell.x.toFixed(3)}" cy="${cell.y.toFixed(3)}" r="${cell.radius}"></circle>`,
      )
      .join("")}`;
  } else if (layout === "spiral") {
    const geometry = getSpiralGeometry(total, seed);
    content = `<path class="motif-line" d="${describeSpiralGuide(geometry, total <= 25)}"></path>${geometry
      .map(
        (cell) =>
          `<circle class="motif-cell" cx="${cell.x.toFixed(3)}" cy="${cell.y.toFixed(3)}" r="${cell.radius}"></circle>`,
      )
      .join("")}`;
  } else if (layout === "maze") {
    content = `<rect class="motif-line motif-soft" x="3" y="3" width="94" height="94" rx="5"></rect><path class="motif-line" style="stroke-width:7;opacity:.35" d="${describeMazeGuide()}"></path><path class="motif-line" d="${describeMazeGuide()}"></path>`;
  } else if (layout === "wave") {
    content = `<rect class="motif-line motif-soft" x="3" y="3" width="94" height="94" rx="5"></rect>${describeWaveGuides(total)
      .map((guide) => `<path class="motif-line" style="stroke-width:2" d="${guide}"></path>`)
      .join("")}`;
  } else if (layout === "dual") {
    content = `<rect class="motif-line" x="4" y="6" width="42" height="88" rx="4"></rect><rect class="motif-line" x="54" y="6" width="42" height="88" rx="4"></rect>${getDualGeometry()
      .map(
        (cell) =>
          `<rect class="motif-line motif-soft" style="stroke-width:.42" x="${cell.x.toFixed(3)}" y="${cell.y.toFixed(3)}" width="${cell.width}" height="${cell.height}"></rect>`,
      )
      .join("")}<line class="motif-line" style="stroke-width:1.15;stroke-dasharray:3 3" x1="50" x2="50" y1="8" y2="92"></line>`;
  } else if (layout === "breathe") {
    content = `<rect class="motif-line motif-soft" x="4" y="6" width="92" height="88" rx="5"></rect>${getBreatheGeometry(0)
      .filter((_, index) => index % 2 === 0)
      .map(
        (cell) =>
          `<circle class="motif-cell" cx="${cell.x.toFixed(3)}" cy="${cell.y.toFixed(3)}" r="${cell.radius.toFixed(3)}"></circle>`,
      )
      .join("")}`;
  } else if (layout === "star") {
    content = `${describeStarGuides()
      .map(
        (guide) =>
          `<ellipse class="motif-line motif-soft" cx="50" cy="50" rx="${guide.rx}" ry="${guide.ry}" transform="rotate(${guide.rotate} 50 50)"></ellipse>`,
      )
      .join("")}${describeStarPaths(total)
      .map((path) => `<path class="motif-line" d="${path}"></path>`)
      .join("")}`;
  } else {
    return '<div class="intro-motif"><div class="motif-grid"></div></div>';
  }

  return `<div class="intro-motif"><svg viewBox="${viewBox}" aria-hidden="true">${content}</svg></div>`;
}

function renderChallengeHtml({
  elapsedMs,
  timeUp,
  grid,
  theme,
  colorCount,
  size,
  order,
  layout,
  cellStyle,
  duration,
  midpointEffect,
  urgencySeconds,
  rotation,
  redBlackRule,
  seed,
  shuffleInterval,
  shuffleRound,
  shuffleRoundCount,
  previousGrid = null,
  shiftRound = 0,
  shiftProgress = 1,
  demoMode = false,
  introOverlay = null,
  familyMode = false,
  followMode = false,
}) {
  const total = getChallengeTotal(size, layout);
  const elapsedSeconds = elapsedMs / 1000;
  const remainingSeconds = Math.max(0, duration - elapsedSeconds);
  const blinkNumberOpacity = getBlinkNumberOpacity({
    elapsedSeconds,
    interval: blinkInterval,
    hiddenSeconds: blinkHiddenSeconds,
    disabled: layout !== "blink" || Boolean(introOverlay),
  });
  const followStepSeconds = duration / total;
  const followStepIndex = Math.min(Math.floor(elapsedSeconds / followStepSeconds), total - 1);
  const followTarget = order === "desc" ? total - followStepIndex : followStepIndex + 1;
  const followStepProgress = (elapsedSeconds % followStepSeconds) / followStepSeconds;
  const followFadeInEnd = followHintAt + (0.9 - followHintAt) * 0.75;
  const followFadeInLinear = clampDecimal(
    (followStepProgress - followHintAt) / Math.max(0.01, followFadeInEnd - followHintAt),
    0,
    1,
  );
  const followFadeOutLinear = clampDecimal((followStepProgress - 0.9) / 0.1, 0, 1);
  const followFadeIn = followFadeInLinear * followFadeInLinear * (3 - 2 * followFadeInLinear);
  const followFadeOut = followFadeOutLinear * followFadeOutLinear * (3 - 2 * followFadeOutLinear);
  const followReveal = followFadeIn * (1 - followFadeOut);
  const showFollowHint = followMode && !timeUp && followReveal > 0;
  const midpointStart = duration / 2;
  const showMidpoint =
    !timeUp &&
    !followMode &&
    shuffleInterval === 0 &&
    midpointEffect &&
    elapsedSeconds >= midpointStart &&
    elapsedSeconds < midpointStart + 2 &&
    remainingSeconds > urgencySeconds;
  const showUrgency =
    !followMode && !timeUp && urgencySeconds > 0 && remainingSeconds > 0 && remainingSeconds <= urgencySeconds;
  const isCritical = timeUp || (showUrgency && remainingSeconds <= 5);
  const heartbeatExpanded = timeUp || (isCritical && Math.ceil(remainingSeconds) % 2 === 1);
  const timerColor = isCritical ? theme.colors[2] : showUrgency ? theme.accent : (theme.timer ?? theme.primary);
  const timerShadow = theme.halo
    ? isCritical
      ? `0 0 18px ${theme.colors[2]}44`
      : showUrgency
        ? `0 0 12px ${theme.accent}2b`
        : "none"
    : "none";
  const pulseColor = isCritical ? theme.colors[2] : showUrgency ? theme.accent : null;
  const pulseAlpha = isCritical ? (heartbeatExpanded ? "24" : "0d") : "0b";
  const baseBackground = theme.glow
    ? `radial-gradient(circle at 18% 18%, ${theme.primary}18 0%, ${theme.primary}00 34%), radial-gradient(circle at 82% 76%, ${theme.accent}14 0%, ${theme.accent}00 38%), ${theme.paper}`
    : theme.paper;
  const stageBackground = pulseColor
    ? `radial-gradient(circle at 50% 24%, ${pulseColor}${pulseAlpha} 0%, ${pulseColor}00 48%), radial-gradient(circle at 50% 82%, ${pulseColor}${pulseAlpha} 0%, ${pulseColor}00 56%), ${baseBackground}`
    : baseBackground;
  const secondsUntilShuffle =
    shuffleInterval > 0 ? shuffleInterval - (elapsedSeconds % shuffleInterval) : Number.POSITIVE_INFINITY;
  const showShuffleWarning =
    !timeUp && shuffleRound < shuffleRoundCount - 1 && secondsUntilShuffle > 0 && secondsUntilShuffle <= 1;
  const milestoneText = timeUp
    ? followMode
      ? "跟练完成！"
      : "时间到！"
    : layout === "blink" && !introOverlay && blinkNumberOpacity < 0.08
      ? "凭记忆继续"
    : layout === "shift" && !introOverlay && shiftRound > 0 && shiftProgress < 1
      ? "位置正在交换"
    : showUrgency
      ? `还剩 ${Math.max(1, Math.ceil(remainingSeconds))} 秒`
      : showShuffleWarning
        ? "即将刷新"
      : showMidpoint
        ? "时间过半"
        : "";
  const range = layout === "redblack" ? { start: 1, end: 13 } : getTargetRange(total, order);
  const startLabel = getTargetLabel(range.start, layout);
  const endLabel = getTargetLabel(range.end, layout);
  const metrics = canvas.challenge;
  const douyinSafeGrid =
    aspect === "9:16" && ["grid", "blink", "shift", "missing", "alphabet", "redblack"].includes(layout);
  const douyinSafeHex = aspect === "9:16" && layout === "hex";
  const douyinSafeBreathe = aspect === "9:16" && layout === "breathe";
  const douyinSafePebble = aspect === "9:16" && layout === "pebble";
  const douyinSafeRadial = aspect === "9:16" && layout === "radial";
  const douyinSafeMosaic = aspect === "9:16" && layout === "mosaic";
  const douyinSafeStar = aspect === "9:16" && layout === "star";
  const douyinSafeWave = aspect === "9:16" && layout === "wave";
  const douyinSafeLayout =
    douyinSafeGrid || douyinSafeHex || douyinSafeBreathe || douyinSafePebble || douyinSafeRadial || douyinSafeMosaic || douyinSafeStar || douyinSafeWave;
  const gridLeft = douyinSafeGrid || douyinSafeWave ? 80 : douyinSafeStar ? 60 : douyinSafeLayout ? 30 : metrics.boardLeft;
  const gridTop = douyinSafeMosaic
    ? (introOverlay ? 520 : 500)
    : douyinSafeStar || douyinSafeWave
      ? (introOverlay ? 520 : 500)
    : douyinSafeLayout
      ? (introOverlay ? 520 : 470)
      : metrics.boardTop;
  const gridSize = douyinSafeGrid ? 720 : douyinSafeWave ? 760 : douyinSafeStar ? 740 : douyinSafeMosaic ? 800 : douyinSafeLayout ? 840 : metrics.boardSize;
  const gridHeight = douyinSafeMosaic
    ? Math.round(gridSize * 1.04)
    : douyinSafeStar || douyinSafeWave
      ? gridSize
    : douyinSafeGrid
      ? 900
    : douyinSafeBreathe || douyinSafePebble
    ? gridSize
    : douyinSafeLayout
      ? (introOverlay ? 900 : 950)
      : (metrics.boardHeight ?? gridSize);
  const hexLeft = douyinSafeHex ? gridLeft : metrics.boardLeft;
  const hexTop = douyinSafeHex ? gridTop : metrics.tallBoardTop;
  const hexWidth = douyinSafeHex ? gridSize : metrics.boardSize;
  const hexHeight = douyinSafeHex ? gridHeight : metrics.tallBoardHeight;
  const radialLeft = douyinSafeRadial ? 50 : metrics.boardLeft;
  const radialTop = douyinSafeRadial ? (introOverlay ? 520 : 530) : metrics.boardTop;
  const radialSize = douyinSafeRadial ? 740 : metrics.boardSize;
  const boardColumns = ["redblack", "alphabet"].includes(layout) ? 5 : size;
  const boardRows = Math.ceil(grid.length / boardColumns);
  const cellWidth = gridSize / boardColumns;
  const cellHeight = gridHeight / boardRows;
  const fontSize = Math.round(
    (["redblack", "alphabet"].includes(layout) ? 82 : size >= 7 ? 56 : size >= 6 ? 66 : 82) *
      (gridSize / 928),
  );
  const introProjectLabel = introOverlay
    ? getProjectLabelHtml({
        layout,
        size,
        total,
        cellStyle,
        redBlackRule,
        rotation,
        shuffleInterval,
        familyMode,
        followMode,
      })
    : "";
  const introProjectLength = introProjectLabel.replace(/<[^>]+>/g, "").replace(/\s/g, "").length;
  const introProjectFont = Math.round(
    (aspect === "3:4" ? 76 : 84) * (introProjectLength >= 11 ? 0.78 : introProjectLength >= 9 ? 0.88 : 1),
  );
  const introHook = introOverlay
    ? followMode
      ? `${formatCompactNumber(duration)}秒节奏跟练 · 从 ${startLabel} 到 ${endLabel}`
      : familyMode
      ? `${formatCompactNumber(duration)}秒亲子挑战 · 谁更快？`
      : layout === "missing"
      ? `${formatCompactNumber(duration)}秒挑战 · 找出缺失数字`
      : layout === "blink"
      ? `数字会突然消失 · 从 ${startLabel} 找到 ${endLabel}`
      : layout === "shift"
      ? `数字会交换位置 · 从 ${startLabel} 找到 ${endLabel}`
      : layout === "redblack"
        ? redBlackRule === "advanced"
          ? `${formatCompactNumber(duration)}秒挑战 · 黑升红降交替`
          : `${formatCompactNumber(duration)}秒挑战 · 红黑交替找到13`
        : `${formatCompactNumber(duration)}秒挑战 · 从 ${startLabel} 找到 ${endLabel}`
    : "";
  const board =
    layout === "redblack"
      ? `<div class="grid">${grid
          .map((token, index) => {
            const row = Math.floor(index / boardColumns);
            const col = index % boardColumns;
            const isRed = token > 13;
            const displayNumber = isRed ? token - 13 : token;
            const color = isRed ? theme.colors[2] : theme.ink;
            return `<div class="cell" style="left:${col * cellWidth}px;top:${row * cellHeight}px;color:${color}">${displayNumber}</div>`;
            })
            .join("")}</div>`
      : layout === "missing"
        ? `<div class="grid">${grid
            .map((number, index) => {
              const row = Math.floor(index / boardColumns);
              const col = index % boardColumns;
              const background = getCellBackground(theme, cellStyle, row, col);
              const color =
                number === 0
                  ? cellStyle === "checker-dark" && (row + col) % 2 === 1
                    ? "#ff9b73"
                    : theme.accent
                  : getGridCellTextColor(theme, cellStyle, row, col, number, colorCount, -1);
              const label = number === 0 ? "?" : number;
              return `<div class="cell" style="left:${col * cellWidth}px;top:${row * cellHeight}px;color:${color};background:${background}">${label}</div>`;
            })
            .join("")}</div>`
      : layout === "alphabet"
        ? `<div class="grid">${grid
            .map((number, index) => {
              const row = Math.floor(index / boardColumns);
              const col = index % boardColumns;
              const color = getGridCellTextColor(theme, cellStyle, row, col, number, colorCount, range.start);
              const letter = getTargetLabel(number, layout);
              const background = getCellBackground(theme, cellStyle, row, col);
              return `<div class="cell" style="left:${col * cellWidth}px;top:${row * cellHeight}px;color:${color};background:${background}">${letter}</div>`;
            })
            .join("")}</div>`
      : layout === "blink"
        ? `<div class="grid blink-grid">${grid
            .map((number, index) => {
              const row = Math.floor(index / size);
              const col = index % size;
              const color = getGridCellTextColor(theme, cellStyle, row, col, number, colorCount, range.start);
              const background = getCellBackground(theme, cellStyle, row, col);
              return `<div class="cell" style="left:${col * cellWidth}px;top:${row * cellHeight}px;background:${background};color:${color}"><span class="blink-number" style="opacity:${blinkNumberOpacity.toFixed(3)}">${number}</span></div>`;
            })
            .join("")}</div>`
      : layout === "shift"
        ? `<div class="grid shift-grid">${grid
            .map((_, index) => {
              const row = Math.floor(index / size);
              const col = index % size;
              const background = getCellBackground(theme, cellStyle, row, col);
              return `<div class="shift-slot" style="left:${col * cellWidth}px;top:${row * cellHeight}px;background:${background}"></div>`;
            })
            .join("")}${grid
            .map((number, index) => {
              const row = Math.floor(index / size);
              const col = index % size;
              const previousIndex = previousGrid ? previousGrid.indexOf(number) : index;
              if (introOverlay) {
                return `<div class="cell" style="left:${col * cellWidth}px;top:${row * cellHeight}px" aria-hidden="true"></div>`;
              }
              const previousRow = Math.floor(previousIndex / size);
              const previousCol = previousIndex % size;
              const displayRow = previousRow + (row - previousRow) * shiftProgress;
              const displayCol = previousCol + (col - previousCol) * shiftProgress;
              const deltaX = (col - previousCol) * cellWidth;
              const deltaY = (row - previousRow) * cellHeight;
              const distance = Math.hypot(deltaX, deltaY);
              const arc = Math.sin(Math.PI * shiftProgress) * Math.min(cellWidth, cellHeight) * 0.28;
              const arcX = distance > 0 ? -deltaY / distance * arc : 0;
              const arcY = distance > 0 ? deltaX / distance * arc : 0;
              const color = demoMode && previousIndex !== index ? theme.accent : getGridCellTextColor(theme, cellStyle, row, col, number, colorCount, range.start);
              return `<div class="shift-number" style="left:${displayCol * cellWidth + arcX}px;top:${displayRow * cellHeight + arcY}px;color:${color}">${number}</div>`;
            })
            .join("")}</div>`
      : layout === "radial"
      ? renderRadialBoard({
          grid,
          theme,
          colorCount,
          startNumber: range.start,
          rotationDeg: getRotationDegrees(rotation, elapsedMs),
        })
      : layout === "hex"
        ? renderHexBoard({ grid, theme, colorCount, startNumber: range.start })
        : layout === "voronoi"
          ? renderVoronoiBoard({ grid, theme, colorCount, startNumber: range.start, seed })
        : layout === "pebble"
          ? renderPebbleBoard({ grid, theme, colorCount, startNumber: range.start, seed, elapsedMs })
        : layout === "mosaic"
          ? renderMosaicBoard({ grid, theme, colorCount, startNumber: range.start, size })
        : layout === "float"
          ? renderFloatBoard({ grid, theme, colorCount, startNumber: range.start, elapsedMs })
          : layout === "spiral"
            ? renderSpiralBoard({
                grid,
                theme,
                colorCount,
                startNumber: range.start,
                rotationDeg: getRotationDegrees(rotation, elapsedMs, "spiral"),
                seed,
              })
            : layout === "maze"
              ? renderMazeBoard({ grid, theme, colorCount, startNumber: range.start })
              : layout === "wave"
                ? renderWaveBoard({ grid, theme, colorCount, startNumber: range.start })
                : layout === "dual"
                  ? renderDualBoard({ grid, theme, colorCount, startNumber: range.start })
                  : layout === "breathe"
                    ? renderBreatheBoard({ grid, theme, colorCount, startNumber: range.start, elapsedMs })
                    : layout === "star"
                      ? renderStarBoard({ grid, theme, colorCount, startNumber: range.start })
                      : layout === "mixed"
                        ? renderMixedBoard({ grid, size, theme, colorCount, startNumber: range.start })
          : `<div class="grid${["borderless", "scattered"].includes(cellStyle) ? " borderless" : ""}">${grid
              .map((number, index) => {
                const row = Math.floor(index / size);
                const col = index % size;
                const color = getGridCellTextColor(theme, cellStyle, row, col, number, colorCount, range.start);
                const background = getCellBackground(theme, cellStyle, row, col);
                const followClass = showFollowHint && number === followTarget ? " follow-current" : "";
                const followStyle = followClass
                  ? `;--follow-reveal:${followReveal.toFixed(3)};color:color-mix(in srgb, ${color} ${(100 - followReveal * 72).toFixed(1)}%, ${theme.accent})`
                  : `;color:${color}`;
                const outlineClass = cellStyle === "outline-mix" && (number % 4 < 2) ? " outline-number" : "";
                const symbols = ["A", "X", "S", "B", "△", "○", "◇", "T", "+", "Y"];
                const distractions = cellStyle === "distractors"
                  ? Array.from({ length: 3 + number % 2 }, (_, slot) => {
                      const x = (slot % 2 === 0 ? 20 : 76) + ((number * 7 + slot * 3) % 9 - 4);
                      const y = slot < 2 ? 16 : 84;
                      const tint = theme.colors[(number + slot + index) % colorCount];
                      return `<span class="distractor" style="left:${x}%;top:${y}%;color:${tint};font-size:${Math.round(fontSize * (0.6 + ((number + slot) % 4) * 0.05))}px;transform:translate(-50%,-50%) rotate(${((number + slot * 7) % 5 - 2) * 8}deg)">${symbols[(number * 3 + index + slot * 3) % symbols.length]}</span>`;
                    }).join("")
                  : "";
                const tilt = cellStyle === "tilted" ? (mulberry32(Math.trunc(seed) ^ (number * 7919))() < 0.5 ? -1 : 1) * (8 + number % 8) : 0;
                const positionRandom = mulberry32(Math.trunc(seed) ^ (index * 997 + 0x53434154));
                const offsetX = cellStyle === "scattered" ? (positionRandom() - 0.5) * cellWidth * 0.30 : 0;
                const offsetY = cellStyle === "scattered" ? (positionRandom() - 0.5) * cellHeight * 0.30 : 0;
                return `<div class="cell${followClass}${outlineClass}" style="left:${col * cellWidth + offsetX}px;top:${row * cellHeight + offsetY}px;background:${background}${followStyle}">${distractions}<span style="display:inline-block;transform:rotate(${tilt}deg)">${introOverlay ? "" : number}</span></div>`;
              })
              .join("")}</div>`;

  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      body {
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        margin: 0;
        overflow: hidden;
        background: ${theme.paper};
        font-family: Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Arial, sans-serif;
      }
      .stage {
        position: relative; width: ${WIDTH}px; height: ${HEIGHT}px; color: ${theme.ink};
        background: ${stageBackground};
      }
      .peripheral-motion { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
      .brand {
        position: absolute; top: ${metrics.brandTop}px; left: 0; width: 100%;
        text-align: center; color: ${theme.primary}; font-size: ${metrics.brandFont}px; font-weight: 900;
        ${theme.halo ? `text-shadow: 0 0 14px ${theme.primary}66;` : ""}
      }
      .title {
        position: absolute; top: ${metrics.titleTop}px; left: 0; width: 100%;
        text-align: center; font-size: ${metrics.titleFont}px; line-height: 1.15; font-weight: 900;
      }
      .title span { color: ${theme.accent}; }
      .title .black-sequence { color: ${theme.ink}; }
      .title .red-sequence { color: ${theme.colors[2]}; }
      .subtitle {
        position: absolute; top: ${metrics.subtitleTop}px; left: 0; width: 100%;
        text-align: center; color: ${theme.muted}; font-size: ${metrics.subtitleFont}px; font-weight: 800;
      }
      .timer {
        position: absolute; top: ${metrics.timerTop}px; left: 0; width: 100%;
        text-align: center; color: ${timerColor}; font-size: ${metrics.timerFont}px; font-weight: 900;
        text-shadow: ${timerShadow};
      }
      .timer.follow {
        color: ${theme.muted}; font-size: ${aspect === "3:4" ? 48 : 56}px;
        letter-spacing: 0.08em; text-shadow: none;
      }
      .stage.douyin-safe:not(.fast-intro) .title { display: none; }
      .stage.douyin-safe:not(.fast-intro) .brand {
        top: 270px; left: 30px; width: 840px; font-size: 32px;
        letter-spacing: 0.08em;
      }
      .stage.douyin-safe:not(.fast-intro) .timer {
        top: 326px; left: 30px; width: 840px; font-size: 72px;
      }
      .stage.douyin-safe:not(.fast-intro) .subtitle {
        top: 420px; left: 30px; width: 840px; font-size: 28px;
      }
      .stage.douyin-safe.layout-hex:not(.fast-intro) .brand {
        top: 254px; font-size: 42px;
      }
      .stage.douyin-safe.layout-breathe:not(.fast-intro) .brand {
        top: 254px; font-size: 42px;
      }
      .stage.douyin-safe.layout-pebble:not(.fast-intro) .brand {
        top: 254px; font-size: 42px;
      }
      .stage.douyin-safe.layout-radial:not(.fast-intro) .brand {
        top: 254px; font-size: 42px;
      }
      .stage.douyin-safe.layout-mosaic:not(.fast-intro) .brand {
        top: 254px; font-size: 42px;
      }
      .stage.douyin-safe.layout-star:not(.fast-intro) .brand {
        top: 254px; font-size: 42px;
      }
      .stage.douyin-safe.layout-wave:not(.fast-intro) .brand {
        top: 254px; font-size: 42px;
      }
      .stage.douyin-safe.layout-wave:not(.fast-intro) .subtitle {
        top: 414px; font-size: 34px;
      }
      .stage.douyin-safe.layout-hex:not(.fast-intro) .subtitle,
      .stage.douyin-safe.layout-breathe:not(.fast-intro) .subtitle,
      .stage.douyin-safe.layout-pebble:not(.fast-intro) .subtitle {
        top: 414px; font-size: 34px;
      }
      .stage.douyin-safe.layout-radial:not(.fast-intro) .subtitle {
        top: 414px; font-size: 34px;
      }
      .stage.douyin-safe.layout-mosaic:not(.fast-intro) .subtitle {
        top: 414px; font-size: 34px;
      }
      .stage.douyin-safe.layout-star:not(.fast-intro) .subtitle {
        top: 414px; font-size: 34px;
      }
      .stage.douyin-safe:not(.fast-intro) .milestone {
        top: 414px; left: 450px;
      }
      .stage.douyin-safe:not(.fast-intro):has(.milestone) .subtitle { display: none; }
      .milestone {
        position: absolute; top: ${Math.round(metrics.timerTop + metrics.timerFont * 1.15)}px; left: 50%;
        transform: translateX(-50%); min-width: 180px; padding: 7px 20px 8px;
        border-radius: 999px; text-align: center; color: ${isCritical ? theme.colors[2] : theme.primary};
        background: ${isCritical ? `${theme.colors[2]}14` : `${theme.primary}12`};
        font-size: ${aspect === "3:4" ? 25 : 29}px; font-weight: 900;
      }
      .grid {
        position: absolute; left: ${gridLeft}px; top: ${gridTop}px;
        width: ${gridSize}px; height: ${gridHeight}px;
        border: 3px solid ${theme.grid}; border-radius: 18px; overflow: hidden; background: ${theme.surface};
        ${theme.halo ? `box-shadow: 0 0 18px ${theme.primary}28, inset 0 0 28px ${theme.primary}0c;` : ""}
      }
      .mixed {
        position: absolute; left: ${metrics.boardLeft}px; top: ${metrics.boardTop}px;
        width: ${metrics.boardSize}px; height: ${metrics.boardSize}px;
        border: 3px solid ${theme.grid}; border-radius: 18px; overflow: hidden; background: ${theme.surface};
      }
      .radial {
        position: absolute; left: ${radialLeft}px; top: ${radialTop}px;
        width: ${radialSize}px; height: ${radialSize}px;
        filter: ${theme.glow ? (theme.halo ? `drop-shadow(0 0 22px ${theme.primary}24)` : "none") : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .hex {
        position: absolute; left: ${hexLeft}px; top: ${hexTop}px;
        width: ${hexWidth}px; height: ${hexHeight}px;
        filter: ${theme.glow ? "none" : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .mosaic {
        position: absolute; left: ${douyinSafeMosaic ? gridLeft : metrics.boardLeft}px; top: ${douyinSafeMosaic ? gridTop : metrics.tallBoardTop}px;
        width: ${douyinSafeMosaic ? gridSize : metrics.boardSize}px; height: ${douyinSafeMosaic ? gridHeight : metrics.tallBoardHeight}px;
        filter: ${theme.glow ? "none" : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .voronoi {
        position: absolute; left: ${metrics.boardLeft}px; top: ${metrics.boardTop}px;
        width: ${metrics.boardSize}px; height: ${metrics.boardSize}px;
        filter: ${theme.glow ? "none" : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .pebble {
        position: absolute; left: ${douyinSafePebble ? gridLeft : metrics.boardLeft}px; top: ${douyinSafePebble ? gridTop : metrics.boardTop}px;
        width: ${douyinSafePebble ? gridSize : metrics.boardSize}px; height: ${douyinSafePebble ? gridSize : metrics.boardSize}px;
        border-radius: 28px; overflow: hidden; background: ${theme.pebbleStroke ?? "#6f8fa5"};
        filter: ${theme.glow ? "none" : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .float {
        position: absolute; left: ${metrics.boardLeft}px; top: ${metrics.boardTop + 38}px;
        width: ${metrics.boardSize}px; height: ${Math.round(metrics.boardSize * (total <= 25 ? 1 : 0.86))}px;
        filter: ${theme.glow ? "none" : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .spiral {
        position: absolute; left: ${metrics.boardLeft - (aspect === "3:4" && total <= 25 ? metrics.boardSize * 0.05 : 0)}px; top: ${metrics.boardTop}px;
        width: ${metrics.boardSize * (aspect === "3:4" && total <= 25 ? 1.1 : 1)}px; height: ${metrics.boardSize * (aspect === "3:4" && total <= 25 ? 1.1 : 1)}px;
        filter: none;
      }
      .maze {
        position: absolute; left: ${metrics.boardLeft}px; top: ${metrics.boardTop}px;
        width: ${metrics.boardSize}px; height: ${metrics.boardSize}px;
        filter: drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1));
      }
      .wave {
        position: absolute; left: ${douyinSafeWave ? gridLeft : metrics.boardLeft}px; top: ${douyinSafeWave ? gridTop : metrics.boardTop}px;
        width: ${douyinSafeWave ? gridSize : metrics.boardSize}px; height: ${douyinSafeWave ? gridSize : metrics.boardSize}px;
        filter: ${theme.glow ? "none" : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .dual {
        position: absolute; left: ${metrics.boardLeft}px; top: ${metrics.boardTop}px;
        width: ${metrics.boardSize}px; height: ${metrics.boardSize}px;
        filter: ${theme.glow ? "none" : "drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1))"};
      }
      .breathe {
        position: absolute; left: ${douyinSafeBreathe ? gridLeft : metrics.boardLeft}px; top: ${douyinSafeBreathe ? gridTop : metrics.boardTop}px;
        width: ${douyinSafeBreathe ? gridSize : metrics.boardSize}px; height: ${douyinSafeBreathe ? gridSize : metrics.boardSize}px;
        filter: drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1));
      }
      .star {
        position: absolute; left: ${douyinSafeStar ? gridLeft : metrics.boardLeft}px; top: ${douyinSafeStar ? gridTop : metrics.boardTop}px;
        width: ${douyinSafeStar ? gridSize : metrics.boardSize}px; height: ${douyinSafeStar ? gridSize : metrics.boardSize}px;
        filter: drop-shadow(0 14px 34px rgba(24, 33, 47, 0.1));
      }
      .radial svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .hex svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .mosaic svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .voronoi svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .pebble svg { display: block; width: 100%; height: 100%; }
      .float svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .spiral svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .maze svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .wave svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .dual svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .breathe svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .star svg { display: block; width: 100%; height: 100%; overflow: visible; }
      .radial path {
        fill: ${theme.glow ? theme.surface : "white"};
        stroke: ${theme.glow ? theme.primary : theme.grid};
        stroke-opacity: ${theme.glow ? 0.58 : 1}; stroke-width: ${theme.glow ? 0.48 : 0.42};
      }
      ${theme.glow ? `.radial .ring-1 path { fill: ${theme.checkerDark}; }
      .radial .ring-2 path { fill: ${theme.checker}; }
      ${theme.halo ? `.radial path { filter: drop-shadow(0 0 0.24px ${theme.primary}); }` : ""}` : ""}
      .radial .center {
        fill: ${theme.paper}; stroke: ${theme.glow ? theme.accent : theme.grid};
        stroke-width: ${theme.glow ? 0.85 : 0.6};
        ${theme.halo ? `filter: drop-shadow(0 0 1.1px ${theme.accent});` : ""}
      }
      .radial text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: 5.4px; font-weight: 950;
        ${theme.halo ? `filter: drop-shadow(0 0 0.42px ${theme.primary});` : ""}
      }
      .hex polygon {
        stroke: ${theme.glow ? theme.primary : theme.ink}; stroke-width: ${theme.glow ? 0.42 : 0.5};
        stroke-opacity: ${theme.glow ? 0.62 : 1}; stroke-linejoin: round;
        ${theme.halo ? `filter: drop-shadow(0 0 0.18px ${theme.primary});` : ""}
      }
      .hex text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: 7.8px; font-weight: 950;
        ${theme.glow ? "filter: none;" : ""}
      }
      .mosaic polygon {
        stroke: ${theme.glow ? theme.primary : theme.grid}; stroke-width: ${theme.glow ? 0.42 : 0.55};
        stroke-opacity: ${theme.glow ? 0.62 : 1}; stroke-linejoin: round;
        ${theme.halo ? `filter: drop-shadow(0 0 0.18px ${theme.primary});` : ""}
      }
      .mosaic text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: ${douyinSafeMosaic ? 8.5 : 7.1}px; font-weight: 950;
        ${theme.glow ? "filter: none;" : ""}
      }
      .voronoi polygon {
        stroke: ${theme.glow ? theme.primary : theme.grid}; stroke-width: ${theme.glow ? 0.38 : 0.52};
        stroke-opacity: ${theme.glow ? 0.58 : 1}; stroke-linejoin: round;
        ${theme.halo ? `filter: drop-shadow(0 0 0.14px ${theme.primary});` : ""}
      }
      .voronoi .outline {
        fill: none; stroke: ${theme.glow ? theme.primary : theme.grid}; stroke-width: ${theme.glow ? 0.62 : 0.75};
        stroke-opacity: ${theme.glow ? 0.84 : 1};
        ${theme.halo ? `filter: drop-shadow(0 0 0.24px ${theme.primary});` : ""}
      }
      .voronoi text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: 5.25px; font-weight: 950;
        ${theme.glow ? "filter: none;" : ""}
      }
      .pebble path {
        stroke-width: 0.48; stroke-opacity: 0.96;
      }
      .pebble text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: 6.25px; font-weight: 950;
      }
      .float .panel {
        fill: ${theme.surface}; stroke: ${theme.glow ? theme.primary : theme.grid}; stroke-width: 0.35;
        stroke-opacity: ${theme.glow ? 0.46 : 1};
        ${theme.halo ? `filter: drop-shadow(0 0 0.16px ${theme.primary});` : ""}
      }
      .float .grid-line {
        stroke: ${theme.glow ? theme.primary : theme.grid};
        stroke-opacity: ${theme.glow ? 0.1 : 0.38}; stroke-width: 0.18;
      }
      .float circle {
        stroke: ${theme.primary}; stroke-opacity: 0.42; stroke-width: 0.45;
        filter: ${theme.glow ? (theme.halo ? `drop-shadow(0 0 0.28px ${theme.primary})` : "none") : "drop-shadow(0 1px 1px rgba(24, 33, 47, 0.15))"};
      }
      .float text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: ${total <= 25 ? 6.4 : 5.15}px; font-weight: 950;
        ${theme.glow ? "filter: none;" : ""}
      }
      .spiral .guide {
        fill: none; stroke: ${theme.primary}; stroke-opacity: 0.34;
        stroke-width: 0.52; stroke-linecap: round; stroke-linejoin: round;
        ${theme.halo ? `filter: drop-shadow(0 0 0.22px ${theme.primary});` : ""}
        ${theme.glow ? "stroke-opacity: 0.42;" : ""}
      }
      .spiral circle {
        fill: ${theme.surface}; stroke: ${theme.primary}; stroke-opacity: 0.42; stroke-width: 0.45;
        filter: none;
      }
      .spiral text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: ${total <= 25 ? 5.9 : 5.05}px; font-weight: 950;
        ${theme.glow ? "filter: none;" : ""}
      }
      .maze .panel { fill: white; stroke: ${theme.grid}; stroke-width: 0.45; }
      .maze .corridor {
        fill: none; stroke: ${theme.primary}; stroke-opacity: 0.12; stroke-width: 7.6;
        stroke-linecap: round; stroke-linejoin: round;
      }
      .maze .guide {
        fill: none; stroke: ${theme.primary}; stroke-opacity: 0.38; stroke-width: 0.72;
        stroke-linecap: round; stroke-linejoin: round;
      }
      .maze circle {
        fill: white; stroke: ${theme.primary}; stroke-opacity: 0.46; stroke-width: 0.5;
        filter: drop-shadow(0 1px 1px rgba(24, 33, 47, 0.14));
      }
      .maze text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: 5.05px; font-weight: 950;
      }
      .wave .panel { fill: ${theme.surface}; stroke: ${theme.glow ? theme.primary : theme.grid}; stroke-width: 0.45; }
      .wave .guide {
        fill: none; stroke: ${theme.primary}; stroke-opacity: 0.24; stroke-width: 2.4;
        stroke-linecap: round; stroke-linejoin: round;
      }
      .wave circle {
        fill: ${theme.waveFill ?? (theme.glow ? theme.paper : "white")}; stroke: ${theme.primary}; stroke-opacity: ${theme.glow ? 0.72 : 0.46}; stroke-width: 0.5;
        filter: ${theme.glow || theme.waveFill ? "none" : "drop-shadow(0 1px 1px rgba(24, 33, 47, 0.14))"};
      }
      .wave text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: ${Math.min(5.8, 30.3 / Math.sqrt(total))}px; font-weight: 950;
      }
      .dual .panel {
        fill: ${theme.surface};
        stroke: ${theme.glow ? theme.primary : theme.grid};
        stroke-width: ${theme.glow ? 0.52 : 0.45};
        stroke-opacity: ${theme.glow ? 0.68 : 1};
        ${theme.halo ? `filter: drop-shadow(0 0 0.2px ${theme.primary});` : ""}
      }
      .dual .divider {
        stroke: ${theme.primary}; stroke-opacity: ${theme.glow ? 0.62 : 0.18};
        stroke-width: ${theme.glow ? 0.62 : 0.8};
        stroke-dasharray: 2.6 2.6;
        ${theme.halo ? `filter: drop-shadow(0 0 0.16px ${theme.primary});` : ""}
      }
      .dual .dual-grid-cell {
        fill: ${theme.surface}; fill-opacity: ${theme.glow ? 0.82 : 1};
        stroke: ${theme.primary};
        stroke-opacity: ${theme.glow ? 0.36 : 0.28};
        stroke-width: ${theme.glow ? 0.34 : 0.38};
      }
      .dual text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: 5.75px; font-weight: 950;
        ${theme.glow ? "filter: none;" : ""}
      }
      .breathe .panel {
        fill: ${theme.surface}; stroke: ${theme.glow ? theme.primary : theme.grid};
        stroke-opacity: ${theme.glow ? 0.62 : 1}; stroke-width: 0.45;
      }
      .breathe .grid-line {
        stroke: ${theme.primary}; stroke-opacity: ${theme.glow ? 0.24 : 0.13}; stroke-width: 0.2;
      }
      .breathe circle {
        fill: ${theme.glow ? theme.paper : theme.surface}; stroke: ${theme.primary};
        stroke-opacity: ${theme.glow ? 0.78 : 0.48}; stroke-width: 0.5;
        filter: ${theme.glow ? (theme.halo ? `drop-shadow(0 0 0.7px ${theme.primary})` : "none") : "drop-shadow(0 1px 1px rgba(24, 33, 47, 0.14))"};
      }
      .breathe text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: 5.25px; font-weight: 900;
        filter: none; text-rendering: geometricPrecision;
      }
      .star .panel {
        fill: ${theme.surface}; stroke: ${theme.glow ? theme.primary : theme.grid};
        stroke-opacity: ${theme.glow ? 0.62 : 1}; stroke-width: 0.45;
      }
      .star .guide {
        fill: none; stroke: ${theme.primary}; stroke-opacity: 0.22; stroke-width: 0.62;
        stroke-dasharray: 2.3 2.3;
      }
      .star .path {
        fill: none; stroke: ${theme.primary}; stroke-opacity: 0.24; stroke-width: 1.1;
        stroke-linecap: round; stroke-linejoin: round;
      }
      .star circle {
        fill: ${theme.glow ? theme.paper : "white"}; stroke: ${theme.primary};
        stroke-opacity: ${theme.glow ? 0.72 : 0.48}; stroke-width: 0.5;
        filter: ${theme.glow ? "none" : "drop-shadow(0 1px 1px rgba(24, 33, 47, 0.14))"};
      }
      .star text {
        dominant-baseline: middle; text-anchor: middle;
        font-size: ${douyinSafeStar ? 5.25 : 4.75}px; font-weight: 950;
      }
      .cell {
        position: absolute; width: ${cellWidth}px; height: ${cellHeight}px;
        display: flex; align-items: center; justify-content: center;
        border-right: 2px solid ${theme.grid}; border-bottom: 2px solid ${theme.grid};
        font-size: ${fontSize}px; font-weight: 900; line-height: 1;
        ${theme.halo ? "text-shadow: 0 0 7px currentColor;" : ""}
      }
      .distractor {
        position: absolute; opacity: 0.82;
        font-weight: 800; line-height: 1; text-shadow: none; pointer-events: none;
      }
      .fast-intro .distractor { visibility: hidden; }
      .cell.outline-number {
        -webkit-text-fill-color: transparent;
        -webkit-text-stroke: 2.5px currentColor;
        text-shadow: none;
      }
      .grid.borderless, .grid.borderless .cell {
        border: 0; border-radius: 0; background: transparent !important; box-shadow: none;
      }
      .cell.follow-current {
        z-index: 2;
      }
      .blink-number {
        display: inline-block;
      }
      .shift-slot,
      .shift-number {
        position: absolute; width: ${cellWidth}px; height: ${cellHeight}px;
      }
      .shift-slot {
        border-right: 2px solid ${theme.grid}; border-bottom: 2px solid ${theme.grid};
      }
      .shift-number {
        z-index: 2; display: flex; align-items: center; justify-content: center;
        font-size: ${fontSize}px; font-weight: 900; line-height: 1;
        ${theme.halo ? "text-shadow: 0 0 7px currentColor;" : ""}
      }
      .cell.follow-current::after {
        content: ""; position: absolute; inset: 0; pointer-events: none;
        opacity: var(--follow-reveal, 0);
        background: ${theme.accent}1f;
        box-shadow: inset 0 0 0 ${aspect === "3:4" ? 7 : 8}px ${theme.accent}${theme.halo ? `, 0 0 28px ${theme.accent}55` : ""};
      }
      .mixed-cell {
        position: absolute; display: flex; align-items: center; justify-content: center;
        border-right: 2px solid ${theme.grid}; border-bottom: 2px solid ${theme.grid};
        font-weight: 950; line-height: 1;
      }
      .footer {
        position: absolute; top: ${metrics.creditTop}px; left: 0; width: 100%;
        text-align: center; color: ${theme.muted}; font-size: ${metrics.creditFont}px;
        font-weight: 800; line-height: 1.25; white-space: nowrap;
      }
      .footer.finish {
        color: ${theme.primary};
        font-size: ${aspect === "3:4" ? 32 : 38}px; font-weight: 900; letter-spacing: 0.04em;
        ${theme.halo ? `text-shadow: 0 0 12px ${theme.primary}55;` : ""}
      }
      .stage.douyin-safe:not(.fast-intro) .footer {
        top: 1502px; left: 30px; width: 840px; font-size: 30px;
      }
      .fast-intro .grid, .fast-intro .mixed, .fast-intro .radial, .fast-intro .hex,
      .fast-intro .mosaic, .fast-intro .voronoi, .fast-intro .pebble, .fast-intro .float, .fast-intro .spiral,
      .fast-intro .maze, .fast-intro .wave, .fast-intro .dual, .fast-intro .breathe,
      .fast-intro .star {
        opacity: ${introOverlay?.voiceoverText ? 0.48 : 0.62};
        filter: saturate(0.82) brightness(${theme.glow ? 0.78 : 0.94});
      }
      .fast-intro .cell,
      .fast-intro .mixed-cell {
        color: transparent !important;
        text-shadow: none !important;
      }
      .fast-intro .cell::after,
      .fast-intro .mixed-cell::after {
        content: "";
        width: ${aspect === "3:4" ? 20 : 24}px;
        height: ${aspect === "3:4" ? 20 : 24}px;
        border-radius: 50%;
        background: ${theme.primary};
        opacity: ${theme.glow ? 0.3 : 0.18};
        box-shadow: ${theme.halo ? `0 0 16px ${theme.primary}70` : "none"};
      }
      .fast-intro .cell:nth-child(4n + 2)::after,
      .fast-intro .mixed-cell:nth-child(4n + 2)::after {
        background: ${theme.accent};
        box-shadow: ${theme.halo ? `0 0 14px ${theme.accent}88` : "none"};
      }
      .fast-intro svg text {
        fill: transparent !important;
        stroke: transparent !important;
        filter: none !important;
      }
      .fast-intro .peripheral-motion text { fill: #527087 !important; }
      .intro-series {
        position: absolute; z-index: 10; top: ${aspect === "3:4" ? 58 : 92}px;
        left: 12%; width: 76%; display: flex; align-items: center; justify-content: space-between;
        color: ${theme.muted}; font-size: ${aspect === "3:4" ? 38 : 42}px;
        font-weight: 800; letter-spacing: 0.08em;
      }
      .intro-series.centered { justify-content: center; }
      .intro-day {
        padding: ${aspect === "3:4" ? "9px 20px" : "11px 24px"};
        border: 2px solid ${theme.primary}55; border-radius: 999px;
        color: ${theme.primary}; background: ${theme.paper}e8;
        font-size: 0.78em; font-weight: 950; letter-spacing: 0.06em;
      }
      .intro-project {
        position: absolute; z-index: 10; top: ${aspect === "3:4" ? 140 : 202}px;
        left: 0; width: 100%; text-align: center; color: ${theme.primary};
        font-size: ${introProjectFont}px; line-height: 1.08; font-weight: 950;
      }
      .intro-project span { color: ${theme.accent}; font-size: 0.9em; }
      .intro-hook {
        position: absolute; z-index: 10; top: ${aspect === "3:4" ? 234 : 318}px;
        left: 0; width: 100%; text-align: center; color: ${theme.muted};
        font-size: ${aspect === "3:4" ? 34 : 40}px; font-weight: 850; letter-spacing: 0.04em;
      }
      .stage.douyin-safe.fast-intro .intro-series,
      .stage.douyin-safe.fast-intro .intro-project,
      .stage.douyin-safe.fast-intro .intro-hook {
        left: 30px; width: 840px;
      }
      .stage.douyin-safe.fast-intro .intro-project { top: 278px; }
      .stage.douyin-safe.fast-intro .intro-hook { top: 392px; }
      .stage.douyin-safe.layout-wave .brand,
      .stage.douyin-safe.layout-wave .timer,
      .stage.douyin-safe.layout-wave .subtitle,
      .stage.douyin-safe.layout-wave .footer,
      .stage.douyin-safe.layout-wave .intro-project,
      .stage.douyin-safe.layout-wave .intro-hook,
      .stage.douyin-safe.layout-wave .intro-series {
        left: 80px; width: 760px;
      }
      .stage.douyin-safe.layout-wave:not(.fast-intro) .footer { top: 1390px; }
      .intro-focus-card {
        position: absolute; z-index: 12; left: 50%;
        top: ${metrics.boardTop - (aspect === "3:4" ? 76 : 102)}px;
        transform: translate(-50%, -50%); min-width: ${aspect === "3:4" ? 430 : 500}px;
        padding: ${aspect === "3:4" ? "20px 38px" : "24px 46px"};
        border: 2px solid ${theme.primary}55; border-radius: 999px;
        color: ${theme.primary}; background: ${theme.paper}e8;
        text-align: center; font-size: ${aspect === "3:4" ? 42 : 48}px;
        font-weight: 950; letter-spacing: 0.16em;
        box-shadow: 0 18px 50px ${theme.paper}99${theme.halo ? `, 0 0 22px ${theme.primary}33` : ""};
      }
      .intro-focus-card::before {
        content: ""; display: inline-block; width: 34px; height: 24px; margin-right: 22px;
        vertical-align: 4px;
        background: linear-gradient(90deg, ${theme.primary} 0 16%, transparent 16% 28%, ${theme.accent} 28% 48%, transparent 48% 60%, ${theme.primary} 60% 100%);
        border-radius: 8px;
      }
      .intro-launch {
        position: absolute; z-index: 12;
        left: ${gridLeft + gridSize / 2}px; top: ${gridTop + gridHeight / 2}px;
        transform: translate(-50%, -50%);
        width: ${aspect === "3:4" ? 440 : 500}px;
        padding: ${aspect === "3:4" ? "28px 30px" : "34px 34px"};
        display: flex; flex-direction: column; align-items: center;
      }
      .intro-launch::before {
        content: ""; position: absolute; z-index: -1;
        left: 50%; top: 54%; transform: translate(-50%, -50%);
        width: ${aspect === "3:4" ? 410 : 470}px; height: ${aspect === "3:4" ? 410 : 470}px;
        border-radius: 50%;
        background: radial-gradient(circle, ${theme.paper}fa 0 34%, ${theme.paper}d9 50%, ${theme.paper}00 74%);
        ${theme.halo ? `box-shadow: 0 0 70px ${theme.primary}1f;` : ""}
      }
      .intro-ready {
        width: 100%; display: flex; align-items: center; justify-content: center;
        gap: ${aspect === "3:4" ? 20 : 24}px; margin-bottom: ${aspect === "3:4" ? 24 : 28}px;
        color: ${theme.muted}; font-size: ${aspect === "3:4" ? 36 : 42}px;
        font-weight: 900; line-height: 1; letter-spacing: 0.16em; white-space: nowrap;
      }
      .intro-ready::before, .intro-ready::after {
        content: ""; width: ${aspect === "3:4" ? 64 : 76}px; height: 3px;
        border-radius: 999px;
        background: linear-gradient(90deg, transparent, ${theme.primary}88);
      }
      .intro-ready::after { transform: scaleX(-1); }
      .intro-count-ring {
        position: relative;
        width: ${aspect === "3:4" ? 252 : 292}px; height: ${aspect === "3:4" ? 252 : 292}px;
        border: ${aspect === "3:4" ? 10 : 11}px solid ${theme.grid};
        border-top-color: ${theme.accent}; border-radius: 50%;
        background: ${theme.paper}e8;
        box-shadow: 0 14px 36px ${theme.paper}8f${theme.halo ? `, 0 0 30px ${theme.primary}36` : ""};
      }
      .intro-count {
        position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
        color: ${theme.accent}; font-size: ${aspect === "3:4" ? 148 : 172}px;
        font-weight: 950; line-height: 1;
      }
      .intro-credit {
        position: absolute; z-index: 10; top: ${metrics.creditTop}px; left: 0; width: 100%;
        text-align: center; color: ${theme.muted}; font-size: ${metrics.creditFont}px; font-weight: 800;
      }
    </style>
  </head>
  <body>
    <main class="stage${introOverlay ? " fast-intro" : ""}${douyinSafeLayout ? " douyin-safe" : ""}${layout === "hex" ? " layout-hex" : ""}${layout === "breathe" ? " layout-breathe" : ""}${layout === "pebble" ? " layout-pebble" : ""}${layout === "radial" ? " layout-radial" : ""}${layout === "mosaic" ? " layout-mosaic" : ""}${layout === "star" ? " layout-star" : ""}${layout === "wave" ? " layout-wave" : ""}">
      ${dynamicBackground ? renderPeripheralMotion(
        elapsedSeconds * (reducedBackgroundMotion ? 0.65 : 1),
        Math.min(gridLeft, metrics.boardLeft - (layout === "spiral" && aspect === "3:4" && total <= 25 ? metrics.boardSize * 0.05 : 0), radialLeft, hexLeft),
        Math.max(gridTop + gridHeight, metrics.boardTop + metrics.boardSize, metrics.tallBoardTop + metrics.tallBoardHeight, radialTop + radialSize, hexTop + hexHeight),
        reducedBackgroundMotion ? 0.45 : 1,
      ) : ""}
      ${introOverlay ? `${showIntroSeries ? `<div class="intro-series${introOverlay.day ? "" : " centered"}"><span>${familyMode ? "亲子专注力训练" : "每日舒尔特训练"}</span>${introOverlay.day ? `<span class="intro-day">DAY ${introOverlay.day}</span>` : ""}</div>` : ""}<div class="intro-project">${introProjectLabel}</div><div class="intro-hook">${introHook}</div>` : `<div class="brand">${
        followMode
          ? "舒尔特节奏跟练"
          : familyMode
          ? "亲子专注力挑战"
          : shuffleInterval > 0
          ? "动态刷新舒尔特挑战"
          : layout === "redblack"
          ? redBlackRule === "advanced"
            ? "红黑进阶舒尔特挑战"
            : "红黑交替舒尔特挑战"
          : layout === "blink"
            ? "闪隐舒尔特挑战"
          : layout === "shift"
            ? "移位舒尔特挑战"
          : layout === "missing"
            ? "缺失数字舒尔特挑战"
          : layout === "voronoi"
            ? "变形舒尔特挑战"
          : layout === "grid" && cellStyle === "peripheral"
            ? "外围流光舒尔特挑战"
          : layout === "grid" && cellStyle === "distractors"
            ? "干扰符号舒尔特挑战"
          : layout === "grid" && cellStyle === "scattered"
            ? "错落数字舒尔特挑战"
          : layout === "grid" && cellStyle === "borderless"
            ? "无边框舒尔特挑战"
          : layout === "grid" && cellStyle === "tilted"
            ? "倾斜数字舒尔特挑战"
          : layout === "grid" && cellStyle === "outline-mix"
            ? "空心实心舒尔特挑战"
          : layout === "grid" && cellStyle === "checker-dark"
            ? "高难棋盘舒尔特挑战"
          : layout === "grid" && cellStyle === "checker"
            ? "棋盘舒尔特挑战"
          : layout === "alphabet"
            ? "字母舒尔特挑战"
          : layout === "radial" && rotation !== "none"
          ? "旋转圆盘舒尔特挑战"
          : layout === "radial"
            ? "圆盘舒尔特挑战"
            : layout === "hex"
              ? "蜂巢舒尔特挑战"
              : layout === "mosaic"
                ? "变形舒尔特挑战"
                : layout === "pebble"
                  ? "流体舒尔特挑战"
                : layout === "float"
                  ? total <= 25 ? "数字气泡舒尔特挑战" : "浮球舒尔特挑战"
                  : layout === "spiral"
                    ? rotation === "none"
                      ? "螺旋舒尔特挑战"
                      : "旋转螺旋舒尔特挑战"
                    : layout === "maze"
                      ? "迷宫舒尔特挑战"
                      : layout === "wave"
                        ? "波浪舒尔特挑战"
                        : layout === "dual"
                          ? "双区舒尔特挑战"
                          : layout === "breathe"
                            ? "呼吸舒尔特挑战"
                            : layout === "star"
                              ? "星轨舒尔特挑战"
                              : layout === "mixed"
                                ? "大小混排舒尔特挑战"
                : "舒尔特方格挑战"
      }</div><div class="title">${
        demoMode
          ? "注意，这两个数字会换位"
          : followMode
          ? `现在找 <span>${followTarget}</span>`
          : familyMode
          ? `家长和孩子，谁先找到 <span>${endLabel}</span>？`
          : layout === "blink"
          ? `数字会消失，凭记忆从 <span>${startLabel}</span> 找到 <span>${endLabel}</span>`
          : layout === "shift"
          ? (theme.motionNumbers || theme.motionRipples) ? `每${formatCompactNumber(shiftInterval)}秒，两个数字<span>换位</span>` : `数字会移动，持续追踪到 <span>${endLabel}</span>`
          : layout === "missing"
          ? "找出 <span>缺失的数字</span>"
          : layout === "redblack"
          ? redBlackRule === "advanced"
            ? "黑色升序，红色降序，<span>交替查找</span>"
            : "红黑交替，从 <span class=\"black-sequence\">1</span> 找到 <span class=\"black-sequence\">13</span>"
          : `请按顺序从 <span>${startLabel}</span> 找到 <span>${endLabel}</span>`
      }</div><div class="subtitle">${
        demoMode
          ? "橙色数字演示 · 正式挑战从1找到25"
          : followMode
          ? "先自己找 · 亮起后跟随"
          : familyMode
          ? "分别记下完成时间，看看今天谁更快"
          : cellStyle === "peripheral"
          ? "忽略外围变化，从1找到25"
          : cellStyle === "distractors"
          ? "只找数字，忽略符号 · 不要暂停"
          : layout === "blink"
          ? `每 ${formatCompactNumber(blinkInterval)} 秒闪隐一次 · 不要暂停`
          : layout === "shift"
          ? (theme.motionNumbers || theme.motionRipples) ? `从 ${startLabel} 找到 ${endLabel} · 不要暂停` : `每 ${formatCompactNumber(shiftInterval)} 秒交换位置 · 不要暂停`
          : layout === "missing"
          ? `1 到 ${total} 中，少了哪一个？`
          : layout === "redblack"
          ? redBlackRule === "advanced"
            ? "黑 1 → 红 12 → 黑 2 → 红 11…最后找到黑 13"
            : "黑 1 → 红 1 → 黑 2 → 红 2…最后找到黑 13"
          : shuffleInterval > 0
            ? `第 ${shuffleRound + 1}/${shuffleRoundCount} 轮 · 每 ${formatCompactNumber(shuffleInterval)} 秒刷新后从 ${startLabel} 重新开始`
            : douyinSafeLayout
              ? `从 ${startLabel} 找到 ${endLabel} · 不要暂停`
            : `从 ${startLabel} 到 ${endLabel}，看看你需要多久`
      }</div><div class="timer${followMode ? " follow" : ""}">${
        demoMode ? "准备开始" : followMode ? `${String(followStepIndex + 1).padStart(2, "0")} / ${total}` : formatTime(elapsedMs)
      }</div>${milestoneText ? `<div class="milestone">${milestoneText}</div>` : ""}`}
      ${board}
      ${
        introOverlay
          ? introOverlay.voiceoverText
            ? '<div class="intro-focus-card">请听规则</div>'
            : `<div class="intro-launch"><div class="intro-ready">马上开始</div><div class="intro-count-ring"><div class="intro-count">${introOverlay.countdown}</div></div></div>`
          : `<div class="footer${timeUp ? " finish" : ""}">${
              timeUp
                ? followMode
                  ? "完成一轮跟练 · 记得让视线回到棋盘中央"
                  : familyMode
                  ? "家长和孩子分别用了多少秒？评论区报成绩"
                  : "请记下自己的进度，明天继续哦"
                : followMode
                  ? "跟随节奏 · 不用追求速度"
                  : douyinSafeLayout
                    ? `找到 ${endLabel} 时，记住你的用时`
                    : ""
            }</div>`
      }
    </main>
  </body>
</html>`;
}

function renderPeripheralMotion(seconds, left, boardBottom, intensity = 1) {
  if (theme.quietBackground) return "";
  const palette = theme.motionPalette ?? ["#20d6ed", "#ed59c5", "#65e49c"];
  const margin = 22;
  const strip = Math.max(0, left - margin);
  if (theme.motionArcs) {
    const arcs = Array.from({ length: 3 }, (_, i) => {
      const x = i === 1 ? WIDTH + 125 : -140;
      const y = 540 + i * 220 + Math.sin(seconds * 0.22 + i * 2) * 65;
      const radius = 225 + Math.sin(seconds * 0.16 + i) * 30;
      return `<ellipse cx="${x}" cy="${y}" rx="${radius}" ry="${radius * 1.15}" fill="none" stroke="${i === 1 ? "#c5a4cc" : "#d1b8d5"}" stroke-width="${i === 1 ? 16 : 10}" opacity=".13"/>`;
    }).join("");
    return `<svg class="peripheral-motion" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true"><defs><clipPath id="plum-arc-clip"><rect y="410" width="${strip}" height="${HEIGHT - 510}"/><rect x="${WIDTH - strip}" y="410" width="${strip}" height="${HEIGHT - 510}"/></clipPath></defs><g clip-path="url(#plum-arc-clip)">${arcs}</g></svg>`;
  }
  if (theme.motionRipples) {
    const top = 410;
    const bottom = Math.min(boardBottom, HEIGHT - 100);
    const waves = Array.from({ length: 8 }, (_, i) => {
      const side = i % 2;
      const phase = (seconds / 11 + Math.floor(i / 2) / 4 + side * 0.16) % 1;
      const radius = 130 + phase * 230;
      const x = side ? WIDTH + 115 : -115;
      const y = top + (bottom - top) * (side ? 0.68 : 0.32);
      const opacity = Math.sin(Math.PI * phase) * (theme.rippleOpacity ?? 0.23);
      return `<ellipse cx="${x}" cy="${y}" rx="${radius}" ry="${radius * 1.08}" fill="none" stroke="${theme.rippleColor ?? "#7895a8"}" stroke-width="6" opacity="${opacity.toFixed(3)}"/>`;
    }).join("");
    return `<svg class="peripheral-motion" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true"><defs><clipPath id="ripple-clip"><rect y="${top}" width="${strip}" height="${bottom - top}"/><rect x="${WIDTH - strip}" y="${top}" width="${strip}" height="${bottom - top}"/></clipPath></defs><g clip-path="url(#ripple-clip)">${waves}</g></svg>`;
  }
  if (theme.motionNumbers) {
    const rainTop = 420;
    const rainBottom = Math.min(boardBottom, HEIGHT - 120);
    const travel = Math.max(1, rainBottom - rainTop);
    const words = ["FOCUS", "CALM", "FLOW", "PAUSE", "CLEAR", "EASE"];
    const digits = Array.from({ length: 6 }, (_, i) => {
      const x = i % 2 ? WIDTH - strip / 2 : strip / 2;
      const y = rainTop + ((Math.floor(i / 2) * travel / 3 + seconds * 32 + (i % 2) * 123) % travel);
      const fade = Math.min(1, (y - rainTop) / 110, (rainBottom - y) / 110);
      // Rotate the whole word, preserving normal letter order and spacing.
      // Its short dimension fits the margin without squeezing the typography.
      const angle = i % 2 ? 90 : -90;
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-family="Georgia,Times New Roman,serif" font-size="44" font-style="italic" font-weight="400" letter-spacing="2" fill="#527087" opacity="${(0.23 * fade).toFixed(3)}" transform="rotate(${angle} ${x} ${y})">${words[i]}</text>`;
    }).join("");
    return `<svg class="peripheral-motion" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true"><defs><clipPath id="digit-rain-clip"><rect y="${rainTop}" width="${strip}" height="${travel}"/><rect x="${WIDTH - strip}" y="${rainTop}" width="${strip}" height="${travel}"/></clipPath></defs><g clip-path="url(#digit-rain-clip)">${digits}</g></svg>`;
  }
  if (theme.motionLines) {
    const lines = Array.from({ length: 10 }, (_, i) => {
      const x = i % 2 ? WIDTH - strip / 2 : strip / 2;
      const y = (i * 157 + seconds * 44) % (HEIGHT + 180) - 90;
      return `<path d="M ${x - 15} ${y - 50} Q ${x + 22} ${y} ${x - 8} ${y + 65}" fill="none" stroke="${palette[i % 3]}" stroke-width="3"/>`;
    }).join("");
    return `<svg class="peripheral-motion" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true"><defs><clipPath id="line-clip"><rect width="${strip}" height="${HEIGHT}"/><rect x="${WIDTH - strip}" width="${strip}" height="${HEIGHT}"/><rect y="${boardBottom + margin}" width="${WIDTH}" height="${HEIGHT}"/></clipPath></defs><g clip-path="url(#line-clip)" opacity="${intensity * 0.8}">${lines}</g></svg>`;
  }
  const dots = Array.from({ length: 14 }, (_, i) => {
    const side = i % 2;
    const x = side ? WIDTH - strip / 2 : strip / 2;
    const y = (i * 137 + seconds * (i % 3 === 0 ? -65 : 48) + HEIGHT * 100) % HEIGHT;
    return `<circle cx="${x + Math.sin(seconds * 0.7 + i) * 12}" cy="${y}" r="${8 + i % 4 * 3}" fill="${palette[i % 3]}" opacity=".75"/>`;
  }).join("");
  const bands = [0, 1].map(i => {
    const y = (seconds * 90 + i * HEIGHT / 2) % (HEIGHT + 280) - 140;
    return `<path d="M 0 ${y} Q ${WIDTH / 2} ${y + 180} ${WIDTH} ${y - 40}" fill="none" stroke="${palette[i]}" stroke-width="46" opacity=".32"/>`;
  }).join("");
  return `<svg class="peripheral-motion" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true"><defs><clipPath id="peripheral-clip"><rect width="${strip}" height="${HEIGHT}"/><rect x="${WIDTH - strip}" width="${strip}" height="${HEIGHT}"/><rect y="${boardBottom + margin}" width="${WIDTH}" height="${HEIGHT}"/></clipPath></defs><g clip-path="url(#peripheral-clip)" opacity="${intensity}">${bands}${dots}<path d="M 0 ${HEIGHT - 60} Q ${WIDTH / 2} ${HEIGHT - 160 + Math.sin(seconds * .8) * 70} ${WIDTH} ${HEIGHT - 60}" fill="none" stroke="${palette[0]}" stroke-width="10" opacity=".5"/></g></svg>`;
}

function renderMixedBoard({ grid, size, theme, colorCount, startNumber }) {
  const boardSize = canvas.challenge.boardSize;
  const cellSize = boardSize / size;
  const geometry = getMixedGeometry();

  return `<div class="mixed">${grid
    .map((number, index) => {
      const row = Math.floor(index / size);
      const col = index % size;
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      return `<div class="mixed-cell" style="left:${col * cellSize}px;top:${row * cellSize}px;width:${cellSize}px;height:${cellSize}px;color:${color};font-size:${cellGeometry.fontSize}px;font-weight:${cellGeometry.fontWeight}">${number}</div>`;
    })
    .join("")}</div>`;
}

function renderRadialBoard({ grid, theme, colorCount, startNumber, rotationDeg }) {
  const geometry = getRadialGeometry(grid.length);
  const rings = Array.from(new Set(geometry.map((cell) => cell.ring)));
  const cells = rings
    .map((ring) => {
      const ringCells = grid
        .map((number, index) => {
          const cellGeometry = geometry[index];
          if (cellGeometry.ring !== ring) return "";
          const ringRotation = rotationDeg;
          const rotatedGeometry = rotateRadialGeometry(cellGeometry, ringRotation);
          const point = polarToCartesian(50, rotatedGeometry.labelRadius, rotatedGeometry.labelAngle);
          const color = getNumberColor(theme, number, colorCount, startNumber);
          return `<g>
            <path d="${describeRadialSegment(rotatedGeometry)}"></path>
            <text x="${point.x.toFixed(3)}" y="${(point.y + 0.25).toFixed(3)}" fill="${color}">${number}</text>
          </g>`;
        })
        .join("");
      return `<g class="radial-ring ring-${ring}">${ringCells}</g>`;
    })
    .join("");

  return `<div class="radial">
    <svg viewBox="0 0 100 100" aria-label="圆盘舒尔特数字盘">
      ${cells}
      <circle class="center" cx="50" cy="50" r="8"></circle>
    </svg>
  </div>`;
}

function renderHexBoard({ grid, theme, colorCount, startNumber }) {
  const geometry = getHexGeometry();
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      const fill = theme.glow
        ? [theme.surface, theme.checkerDark, theme.checker][index % 3]
        : theme.surface;
      return `<g>
        <polygon points="${cellGeometry.points}" fill="${fill}"></polygon>
        <text x="${cellGeometry.labelX.toFixed(3)}" y="${cellGeometry.labelY.toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="hex">
    <svg viewBox="0 0 100 104" aria-label="蜂巢舒尔特数字盘">
      ${cells}
    </svg>
  </div>`;
}

function renderMosaicBoard({ grid, theme, colorCount, startNumber, size }) {
  const geometry = getMosaicGeometry(grid.length, grid.length === size * size ? size : 5);
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      const fill = theme.glow
        ? [theme.surface, theme.checkerDark, theme.checker][index % 3]
        : theme.surface;
      return `<g>
        <polygon points="${cellGeometry.points}" fill="${fill}"></polygon>
        <text x="${cellGeometry.labelX.toFixed(3)}" y="${cellGeometry.labelY.toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="mosaic">
    <svg viewBox="0 0 100 104" aria-label="变形舒尔特数字盘">
      ${cells}
    </svg>
  </div>`;
}

function renderPebbleBoard({ grid, theme, colorCount, startNumber, seed, elapsedMs = 0 }) {
  const geometry = getPebbleGeometry(grid.length, seed, elapsedMs);
  const fillPalette = theme.pebblePalette ?? ["#cce5ec", "#d1e6db", "#ecd2cf", "#eddbbd", "#dbd5eb"];
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = theme.pebbleInk ?? "#102435";
      const fill = fillPalette[number % fillPalette.length];
      const stroke = theme.pebbleStroke ?? "#173a4d";
      return `<g>
        <path d="${cellGeometry.path}" fill="${fill}" stroke="${stroke}"></path>
        <text x="${cellGeometry.labelX.toFixed(3)}" y="${(cellGeometry.labelY + 0.35).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="pebble">
    <svg viewBox="0 0 100 100" aria-label="流体舒尔特数字盘">${cells}</svg>
  </div>`;
}

function renderVoronoiBoard({ grid, theme, colorCount, startNumber, seed }) {
  const geometry = getVoronoiGeometry(grid.length, seed);
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      const fill = theme.glow
        ? [theme.surface, theme.checkerDark, theme.checker][index % 3]
        : theme.surface;
      return `<g>
        <polygon points="${cellGeometry.points}" fill="${fill}"></polygon>
        <text x="${cellGeometry.labelX.toFixed(3)}" y="${(cellGeometry.labelY + 0.3).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="voronoi">
    <svg viewBox="0 0 100 100" aria-label="变形舒尔特数字盘">
      <defs>
        <clipPath id="voronoi-circle"><circle cx="50" cy="50" r="47"></circle></clipPath>
      </defs>
      <g clip-path="url(#voronoi-circle)">${cells}</g>
      <circle class="outline" cx="50" cy="50" r="47"></circle>
    </svg>
  </div>`;
}

function renderFloatBoard({ grid, theme, colorCount, startNumber, elapsedMs }) {
  if (grid.length <= 25) {
    const geometry = getBubbleGeometry(elapsedMs, grid.length);
    return `<div class="float"><svg viewBox="0 0 100 100" aria-label="数字气泡舒尔特数字盘">${grid.map((number, i) => {
      const { x, y, radius } = geometry[i];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      const stroke = number === startNumber ? theme.accent : theme.primary;
      return `<g><circle cx="${x}" cy="${y}" r="${radius}" fill="${theme.surface}" style="stroke:${stroke};stroke-opacity:.65;stroke-width:.36;filter:none"/><path d="M ${x-radius*.67} ${y-radius*.22} A ${radius*.7} ${radius*.7} 0 0 1 ${x-radius*.22} ${y-radius*.67}" fill="none" stroke="${stroke}" stroke-width=".3" opacity=".5"/><text x="${x}" y="${y+.25}" fill="${color}">${number}</text></g>`;
    }).join("")}</svg></div>`;
  }
  const geometry = getFloatGeometry(elapsedMs);
  const gridLines = [
    ...Array.from(
      { length: 13 },
      (_, index) =>
        `<line class="grid-line" x1="${(4 + index * 7.7).toFixed(2)}" x2="${(4 + index * 7.7).toFixed(
          2,
        )}" y1="2" y2="84"></line>`,
    ),
    ...Array.from(
      { length: 10 },
      (_, index) =>
        `<line class="grid-line" x1="2" x2="98" y1="${(6 + index * 8.2).toFixed(2)}" y2="${(
          6 + index * 8.2
        ).toFixed(2)}"></line>`,
    ),
  ].join("");
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      const fill = theme.glow
        ? [theme.surface, theme.checkerDark, theme.checker][index % 3]
        : theme.surface;
      const isHighlightedStart = colorCount === 1 && number === startNumber;
      const stroke = isHighlightedStart ? theme.accent : theme.primary;
      const strokeOpacity = isHighlightedStart ? 0.78 : 0.42;
      return `<g>
        <circle cx="${cellGeometry.x.toFixed(3)}" cy="${cellGeometry.y.toFixed(3)}" r="${cellGeometry.radius}" fill="${fill}" stroke="${stroke}" stroke-opacity="${strokeOpacity}"></circle>
        <text x="${cellGeometry.x.toFixed(3)}" y="${(cellGeometry.y + 0.25).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="float">
    <svg viewBox="0 0 100 86" aria-label="浮球舒尔特数字盘">
      <rect class="panel" x="1.5" y="1.5" width="97" height="83" rx="3.8"></rect>
      ${gridLines}
      ${cells}
    </svg>
  </div>`;
}

function renderSpiralBoard({ grid, theme, colorCount, startNumber, rotationDeg, seed }) {
  const geometry = rotateSpiralGeometry(getSpiralGeometry(grid.length, seed), rotationDeg);
  const guide = describeSpiralGuide(geometry, grid.length <= 25);
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      return `<g>
        <circle cx="${cellGeometry.x.toFixed(3)}" cy="${cellGeometry.y.toFixed(3)}" r="${cellGeometry.radius}"></circle>
        <text x="${cellGeometry.x.toFixed(3)}" y="${(cellGeometry.y + 0.28).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="spiral">
    <svg viewBox="0 0 100 100" aria-label="螺旋舒尔特数字盘">
      <path class="guide" d="${guide}"></path>
      ${cells}
    </svg>
  </div>`;
}

function renderMazeBoard({ grid, theme, colorCount, startNumber }) {
  const geometry = getMazeGeometry();
  const guide = describeMazeGuide();
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      return `<g>
        <circle cx="${cellGeometry.x.toFixed(3)}" cy="${cellGeometry.y.toFixed(3)}" r="${cellGeometry.radius}"></circle>
        <text x="${cellGeometry.x.toFixed(3)}" y="${(cellGeometry.y + 0.28).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="maze">
    <svg viewBox="0 0 100 100" aria-label="迷宫舒尔特数字盘">
      <rect class="panel" x="3" y="3" width="94" height="94" rx="5"></rect>
      <path class="corridor" d="${guide}"></path>
      <path class="guide" d="${guide}"></path>
      ${cells}
    </svg>
  </div>`;
}

function renderWaveBoard({ grid, theme, colorCount, startNumber }) {
  const geometry = getWaveGeometry(grid.length);
  const guides = describeWaveGuides(grid.length);
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      return `<g>
        <circle cx="${cellGeometry.x.toFixed(3)}" cy="${cellGeometry.y.toFixed(3)}" r="${cellGeometry.radius}"></circle>
        <text x="${cellGeometry.x.toFixed(3)}" y="${(cellGeometry.y + 0.28).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="wave">
    <svg viewBox="0 0 100 100" aria-label="波浪舒尔特数字盘">
      <rect class="panel" x="3" y="3" width="94" height="94" rx="5"></rect>
      ${guides.map((guide) => `<path class="guide" d="${guide}"></path>`).join("")}
      ${cells}
    </svg>
  </div>`;
}

function renderDualBoard({ grid, theme, colorCount, startNumber }) {
  const geometry = getDualGeometry();
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      return `<g>
        <rect class="dual-grid-cell" x="${cellGeometry.x.toFixed(3)}" y="${cellGeometry.y.toFixed(3)}" width="${cellGeometry.width}" height="${cellGeometry.height}"></rect>
        <text x="${cellGeometry.labelX.toFixed(3)}" y="${cellGeometry.labelY.toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="dual">
    <svg viewBox="0 0 100 100" aria-label="双区舒尔特数字盘">
      <rect class="panel" x="4" y="6" width="42" height="88" rx="4"></rect>
      <rect class="panel" x="54" y="6" width="42" height="88" rx="4"></rect>
      <line class="divider" x1="50" x2="50" y1="8" y2="92"></line>
      ${cells}
    </svg>
  </div>`;
}

function renderBreatheBoard({ grid, theme, colorCount, startNumber, elapsedMs }) {
  const geometry = getBreatheGeometry(elapsedMs);
  const gridLines = [
    ...Array.from({ length: 5 }, (_, index) => {
      const x = 4 + (92 / 6) * (index + 1);
      return `<line class="grid-line" x1="${x.toFixed(3)}" x2="${x.toFixed(3)}" y1="7" y2="93"></line>`;
    }),
    ...Array.from({ length: 5 }, (_, index) => {
      const y = 6 + (88 / 6) * (index + 1);
      return `<line class="grid-line" x1="5" x2="95" y1="${y.toFixed(3)}" y2="${y.toFixed(3)}"></line>`;
    }),
  ].join("");
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      return `<g>
        <circle cx="${cellGeometry.x.toFixed(3)}" cy="${cellGeometry.y.toFixed(3)}" r="${cellGeometry.radius.toFixed(3)}"></circle>
        <text x="${cellGeometry.x.toFixed(3)}" y="${(cellGeometry.y + 0.28).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="breathe">
    <svg viewBox="0 0 100 100" aria-label="呼吸舒尔特数字盘">
      <rect class="panel" x="4" y="6" width="92" height="88" rx="5"></rect>
      ${gridLines}
      ${cells}
    </svg>
  </div>`;
}

function renderStarBoard({ grid, theme, colorCount, startNumber }) {
  const geometry = getStarGeometry(grid.length);
  const nodeRadius = aspect === "9:16" ? (grid.length <= 25 ? 4.2 : 3.9) : null;
  const guides = describeStarGuides();
  const paths = describeStarPaths(grid.length);
  const cells = grid
    .map((number, index) => {
      const cellGeometry = geometry[index];
      const color = getNumberColor(theme, number, colorCount, startNumber);
      return `<g>
        <circle cx="${cellGeometry.x.toFixed(3)}" cy="${cellGeometry.y.toFixed(3)}" r="${nodeRadius ?? cellGeometry.radius}"></circle>
        <text x="${cellGeometry.x.toFixed(3)}" y="${(cellGeometry.y + 0.28).toFixed(3)}" fill="${color}">${number}</text>
      </g>`;
    })
    .join("");

  return `<div class="star">
    <svg viewBox="0 0 100 100" aria-label="星轨舒尔特数字盘">
      <rect class="panel" x="3" y="3" width="94" height="94" rx="5"></rect>
      ${guides
        .map(
          (guide) =>
            `<ellipse class="guide" cx="50" cy="50" rx="${guide.rx}" ry="${guide.ry}" transform="rotate(${guide.rotate} 50 50)"></ellipse>`,
        )
        .join("")}
      ${paths.map((path) => `<path class="path" d="${path}"></path>`).join("")}
      ${cells}
    </svg>
  </div>`;
}

function getRotationDegrees(rotation, elapsedMs, layout = "radial") {
  const slowSpeed = layout === "spiral" ? 4 : 6;
  const fastSpeed = layout === "spiral" ? 7 : 10;
  const direction = layout === "spiral" ? -1 : 1;
  if (rotation === "slow") return (elapsedMs / 1000) * slowSpeed * direction;
  if (rotation === "fast") return (elapsedMs / 1000) * fastSpeed * direction;
  return 0;
}

async function setHtml(client, html) {
  const tree = await client.send("Page.getFrameTree");
  await client.send("Page.setDocumentContent", {
    frameId: tree.frameTree.frame.id,
    html,
  });
  await client.send("Runtime.evaluate", {
    expression: "document.fonts ? document.fonts.ready.then(() => true) : true",
    awaitPromise: true,
  });
}

async function launchChrome(userDataDir) {
  let port;
  let stderr = "";
  const child = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--remote-debugging-port=0",
    `--user-data-dir=${userDataDir}`,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });

  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });

  try {
    port = await waitForChrome(userDataDir, child);
  } catch (error) {
    child.kill("SIGTERM");
    const detail = stderr.trim().split("\n").slice(-3).join("\n");
    throw new Error(`${error.message}${detail ? `\n${detail}` : ""}`);
  }

  return { port, process: child };
}

async function waitForChrome(userDataDir, child) {
  const started = Date.now();
  while (Date.now() - started < 10_000) {
    if (child.exitCode !== null) throw new Error(`Chrome exited with code ${child.exitCode}`);
    try {
      const info = await readFile(resolve(userDataDir, "DevToolsActivePort"), "utf8");
      const port = Number(info.split("\n")[0]);
      if (port > 0 && (await fetch(`http://127.0.0.1:${port}/json/version`)).ok) return port;
    } catch {
      // Chrome writes the port file asynchronously during startup.
    }
    await sleep(100);
  }
  throw new Error("Timed out waiting for Chrome DevTools");
}

async function createPageClient(port) {
  const response = await fetch(`http://127.0.0.1:${port}/json/new`, { method: "PUT" });
  if (!response.ok) throw new Error(`Unable to create Chrome target: ${response.status}`);
  const target = await response.json();
  return createCdpClient(target.webSocketDebuggerUrl);
}

function createCdpClient(url) {
  const socket = new WebSocket(url);
  let nextId = 1;
  const pending = new Map();

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });

  return {
    async send(method, params = {}) {
      if (socket.readyState !== WebSocket.OPEN) {
        await new Promise((resolve, reject) => {
          socket.addEventListener("open", resolve, { once: true });
          socket.addEventListener("error", reject, { once: true });
        });
      }
      const id = nextId;
      nextId += 1;
      socket.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
  };
}

function getChallengeTotal(size, layout) {
  if (layout === "alphabet") return 25;
  if (layout === "redblack") return 25;
  if (layout === "mixed") return size * size;
  if (layout === "star") return size * size;
  if (layout === "breathe") return 36;
  if (layout === "dual") return 36;
  if (layout === "wave") return size * size;
  if (layout === "maze") return 36;
  if (layout === "spiral") return size * size;
  if (layout === "float") return size * size;
  if (layout === "voronoi") return 36;
  if (layout === "pebble") return size * size;
  if (layout === "mosaic") return mosaicGridMode ? size * size : 30;
  return layout === "hex" ? 30 : size * size;
}

function getProjectLabel({ layout, size, total, followMode = false }) {
  if (followMode) return `舒尔特节奏跟练 ${size}×${size}`;
  if (layout === "blink") return `闪隐舒尔特 ${size}×${size}`;
  if (layout === "shift") return `移位舒尔特 ${size}×${size}`;
  if (layout === "missing") return `缺失数字舒尔特 ${size}×${size}`;
  if (layout === "alphabet") return "字母舒尔特 A～Y";
  if (layout === "redblack") return "红黑交替舒尔特 5×5";
  if (layout === "radial") return `圆盘舒尔特 ${total}`;
  if (layout === "hex") return "蜂巢舒尔特 30";
  if (layout === "mosaic") return total === size * size ? `变形舒尔特 ${size}×${size}` : "变形舒尔特 30";
  if (layout === "pebble") return `流体舒尔特 ${size}×${size}`;
  if (layout === "voronoi") return "变形舒尔特 36";
  if (layout === "float") return total <= 25 ? `数字气泡舒尔特 ${total}` : `浮球舒尔特 ${total}`;
  if (layout === "spiral") return `螺旋舒尔特 ${total}`;
  if (layout === "maze") return "迷宫舒尔特 36";
  if (layout === "wave") return `波浪舒尔特 ${total}`;
  if (layout === "dual") return "双区舒尔特 36";
  if (layout === "breathe") return "呼吸舒尔特 36";
  if (layout === "star") return `星轨舒尔特 ${total}`;
  if (layout === "mixed") return `大小混排舒尔特 ${size}×${size}`;
  return `舒尔特方格 ${size}×${size}`;
}

function getProjectLabelHtml({
  layout,
  size,
  total,
  cellStyle,
  redBlackRule,
  rotation = "none",
  shuffleInterval = 0,
  familyMode = false,
  followMode = false,
}) {
  if (followMode) return `舒尔特节奏跟练 <span>${size}×${size}</span>`;
  if (familyMode) return `经典亲子舒尔特 <span>${size}×${size}</span>`;
  if (shuffleInterval > 0) return `动态刷新舒尔特 <span>${size}×${size}</span>`;
  if (layout === "blink") return `闪隐舒尔特 <span>${size}×${size}</span>`;
  if (layout === "shift") return `移位舒尔特 <span>${size}×${size}</span>`;
  if (layout === "missing") return `缺失数字舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "peripheral") return `外围流光舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "distractors") return `干扰符号舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "scattered") return `错落数字舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "borderless") return `无边框舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "tilted") return `倾斜数字舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "outline-mix") return `空心实心舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "checker-dark") return `高难棋盘舒尔特 <span>${size}×${size}</span>`;
  if (layout === "grid" && cellStyle === "checker") return `棋盘舒尔特 <span>${size}×${size}</span>`;
  if (layout === "alphabet") return "字母舒尔特 <span>A～Y</span>";
  if (layout === "redblack") {
    return `${redBlackRule === "advanced" ? "红黑进阶" : "红黑交替"}舒尔特 <span>5×5</span>`;
  }
  if (layout === "radial") return `圆盘舒尔特 <span>${total}</span>`;
  if (layout === "hex") return "蜂巢舒尔特 <span>30</span>";
  if (layout === "mosaic") return total === size * size ? `变形舒尔特 <span>${size}×${size}</span>` : "变形舒尔特 <span>30</span>";
  if (layout === "pebble") return `流体舒尔特 <span>${size}×${size}</span>`;
  if (layout === "voronoi") return "变形舒尔特 <span>1 → 36</span>";
  if (layout === "float") return total <= 25 ? `数字气泡舒尔特 <span>${total}</span>` : `浮球舒尔特 <span>${total}</span>`;
  if (layout === "spiral") {
    return `${rotation === "none" ? "螺旋舒尔特" : "旋转螺旋舒尔特"} <span>${total}</span>`;
  }
  if (layout === "maze") return "迷宫舒尔特 <span>36</span>";
  if (layout === "wave") return `波浪舒尔特 <span>${total}</span>`;
  if (layout === "dual") return "双区舒尔特 <span>36</span>";
  if (layout === "breathe") return "呼吸舒尔特 <span>36</span>";
  if (layout === "star") return `星轨舒尔特 <span>${total}</span>`;
  if (layout === "mixed") return `大小混排舒尔特 <span>${size}×${size}</span>`;
  return `舒尔特方格 <span>${size}×${size}</span>`;
}

function getNarrationText({
  layout,
  total,
  duration,
  order,
  redBlackRule,
  shuffleInterval,
  familyMode,
  followMode,
}) {
  const range = getTargetRange(total, order);
  const timeLimit = `${formatCompactNumber(duration)}秒内`;

  if (followMode) {
    return `跟着节奏，从${range.start}找到${range.end}。准备，开始！`;
  }

  if (familyMode) {
    return `亲子对战，从${range.start}找到${range.end}。准备，开始！`;
  }

  if (layout === "missing") {
    return `${timeLimit}，找出缺失的数字。准备，开始！`;
  }
  if (layout === "blink") {
    return `数字会每${formatCompactNumber(blinkInterval)}秒短暂消失，请凭记忆继续查找。准备，开始！`;
  }
  if (layout === "shift") {
    return `两个数字会每${formatCompactNumber(shiftInterval)}秒交换位置，请持续追踪。准备，开始！`;
  }
  if (layout === "alphabet") {
    return `${timeLimit}，从${getTargetLabel(range.start, layout)}找到${getTargetLabel(range.end, layout)}。准备，开始！`;
  }
  if (layout === "redblack") {
    return redBlackRule === "advanced"
      ? "黑色升序、红色降序，交替查找。准备，开始！"
      : "黑1、红1，交替找到13。准备，开始！";
  }
  if (shuffleInterval > 0) {
    return `每${formatCompactNumber(shuffleInterval)}秒重新洗牌，从${range.start}重新开始。准备，开始！`;
  }

  return `${timeLimit}，从${range.start}找到${range.end}。准备，开始！`;
}

function formatTime(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatCompactNumber(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

function createShiftedGrid(grid, seed) {
  const next = [...grid];
  const indexes = Array.from({ length: next.length }, (_, index) => index);
  const random = mulberry32(Math.trunc(seed) ^ 0x53484946);
  for (let index = indexes.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [indexes[index], indexes[swapIndex]] = [indexes[swapIndex], indexes[index]];
  }
  const first = indexes[0];
  // Swap neighbors so the moving pair never travels through other numbers.
  const columns = Math.round(Math.sqrt(next.length));
  const neighbors = [first - columns, first + columns];
  if (first % columns > 0) neighbors.push(first - 1);
  if (first % columns < columns - 1) neighbors.push(first + 1);
  const validNeighbors = neighbors.filter(index => index >= 0 && index < next.length);
  const second = validNeighbors[Math.floor(random() * validNeighbors.length)];
  [next[first], next[second]] = [next[second], next[first]];
  return next;
}

function getBlinkNumberOpacity({ elapsedSeconds, interval, hiddenSeconds, disabled }) {
  if (disabled) return 1;
  const fadeSeconds = Math.min(0.2, hiddenSeconds / 4);
  const hiddenStart = interval - hiddenSeconds;
  const phase = elapsedSeconds % interval;
  if (phase < hiddenStart - fadeSeconds) return 1;
  if (phase < hiddenStart) return 1 - (phase - (hiddenStart - fadeSeconds)) / fadeSeconds;
  if (phase < interval - fadeSeconds) return 0;
  return (phase - (interval - fadeSeconds)) / fadeSeconds;
}

function getTargetRange(total, order) {
  return order === "desc" ? { start: total, end: 1 } : { start: 1, end: total };
}

function getTargetLabel(value, layout) {
  return layout === "alphabet" ? String.fromCharCode(64 + value) : String(value);
}

function getSeededMissingNumber(seed, total) {
  const random = mulberry32(Math.trunc(seed) ^ 0x4d495353);
  return Math.floor(random() * total) + 1;
}

function getCellBackground(theme, cellStyle, row, col) {
  if ((row + col) % 2 !== 1) return theme.surface;
  if (cellStyle === "checker-dark") return theme.checkerDark;
  if (cellStyle === "checker") return theme.checker;
  return theme.surface;
}

function getGridCellTextColor(theme, cellStyle, row, col, number, colorCount, startNumber) {
  if (number === startNumber) {
    return cellStyle === "checker-dark" && (row + col) % 2 === 1 ? "#ff9b73" : (theme.startColor ?? theme.accent);
  }
  if (cellStyle === "checker-dark") return (row + col) % 2 === 1 ? "white" : theme.ink;
  return getNumberColor(theme, number, colorCount, startNumber);
}

function getNumberColor(theme, number, colorCount, startNumber) {
  if (colorCount === 1 && number === startNumber) return theme.startColor ?? theme.accent;
  return theme.colors[number % colorCount];
}

function mixHexColors(base, accent, accentRatio) {
  const parse = (value) => {
    const hex = value.replace("#", "");
    return [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
  };
  const baseRgb = parse(base);
  const accentRgb = parse(accent);
  const mixed = baseRgb.map((channel, index) =>
    Math.round(channel * (1 - accentRatio) + accentRgb[index] * accentRatio)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${mixed.join("")}`;
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) continue;
    const [key, value] = arg.slice(2).split("=");
    const next = argv[index + 1];
    if (value !== undefined) {
      parsed[key] = value;
    } else if (next && !next.startsWith("--")) {
      parsed[key] = next;
      index += 1;
    } else {
      parsed[key] = true;
    }
  }
  return parsed;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function cleanupTempDir(path) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await rm(path, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 2) throw error;
      await sleep(250);
    }
  }
}

function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();

  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, timeoutMs);
    child.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with code ${code}`));
    });
  });
}

function runCapture(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "inherit"] });
    let output = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.on("exit", (code) => {
      if (code === 0) resolve(output.trim());
      else reject(new Error(`${command} exited with code ${code}`));
    });
  });
}
