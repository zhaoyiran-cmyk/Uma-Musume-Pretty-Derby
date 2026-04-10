#!/usr/bin/env node
/**
 * 同场多马（1～9）：依赖已打补丁的 uma-clock-emu — 每回合共用一次天候抽取，再依次跑满每匹马。
 * 须重新 build dist 后使用。
 *
 * Usage:
 *   node simulate-same-field.mjs examples/chukyo-1200-samefield-3.json [--epochs 30] [--out result.json]
 *
 * 输入 JSON（version 1）:
 *   { "version": 1, "epochs": 50, "horses": [ { version:2, status, track, ... }, ... ] }
 *   所有 horse 的 track 必须一致。
 */

import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIST = path.resolve(__dirname, "../uma-clock-emu/dist");

const ROUTES = new Set(["champions-meeting", "team-race"]);

function parseArgs(argv) {
  const out = {
    epochs: null,
    port: 8765,
    input: null,
    dist: DEFAULT_DIST,
    route: "champions-meeting",
    outFile: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--epochs" && argv[i + 1]) out.epochs = parseInt(argv[++i], 10);
    else if (a === "--port" && argv[i + 1]) out.port = parseInt(argv[++i], 10);
    else if (a === "--out" && argv[i + 1]) out.outFile = path.resolve(argv[++i]);
    else if (a === "--dist" && argv[i + 1]) out.dist = path.resolve(argv[++i]);
    else if (a === "--route" && argv[i + 1]) {
      const r = argv[++i];
      if (ROUTES.has(r)) out.route = r;
    } else if (!a.startsWith("-") && !out.input) {
      out.input = path.resolve(a);
    }
  }
  return out;
}

async function startServe(distDir, port) {
  const serveBin = path.join(__dirname, "node_modules", "serve", "build", "main.js");
  const proc = fs.existsSync(serveBin)
    ? spawn(process.execPath, [serveBin, "-s", distDir, "-l", String(port)], {
        stdio: ["ignore", "pipe", "pipe"],
      })
    : spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["serve", "-s", distDir, "-l", String(port)], {
        cwd: __dirname,
        shell: process.platform === "win32",
        stdio: ["ignore", "pipe", "pipe"],
      });

  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("serve start timeout")), 30000);
    const onData = (buf) => {
      const s = buf.toString();
      if (/Accepting connections|Local:/i.test(s)) {
        clearTimeout(t);
        proc.stdout?.off("data", onData);
        resolve();
      }
    };
    proc.stdout?.on("data", onData);
    proc.stderr?.on("data", onData);
    proc.on("error", reject);
    proc.on("exit", (code) => {
      clearTimeout(t);
      if (code !== 0 && code != null) reject(new Error(`serve exited ${code}`));
    });
  });
  return proc;
}

function stripHorseForMulti(h) {
  const o = JSON.parse(JSON.stringify(h));
  if (o.version !== 2) {
    throw new Error("each horse must be uma import v2 (version: 2)");
  }
  o.emulations = [];
  return o;
}

function summarizeSameField(samples, horseCount, names) {
  const sums = Array(horseCount).fill(0);
  const bests = Array(horseCount).fill(Infinity);
  const worsts = Array(horseCount).fill(0);
  const firstPlace = Array(horseCount).fill(0);

  for (const round of samples) {
    let bestIdx = 0;
    let bestT = round[0].raceTime;
    for (let i = 1; i < horseCount; i++) {
      if (round[i].raceTime < bestT) {
        bestT = round[i].raceTime;
        bestIdx = i;
      }
    }
    firstPlace[bestIdx]++;

    for (let i = 0; i < horseCount; i++) {
      const t = round[i].raceTime;
      sums[i] += t;
      bests[i] = Math.min(bests[i], t);
      worsts[i] = Math.max(worsts[i], t);
    }
  }

  const epochs = samples.length;
  const avgRaceTime = sums.map((s) => s / epochs);
  const rankingByMean = Array.from({ length: horseCount }, (_, i) => i);
  rankingByMean.sort((a, b) => avgRaceTime[a] - avgRaceTime[b]);

  return {
    epochs,
    horseCount,
    names,
    avgRaceTime: Object.fromEntries(names.map((n, i) => [n, avgRaceTime[i]])),
    bestRaceTime: Object.fromEntries(names.map((n, i) => [n, bests[i]])),
    worstRaceTime: Object.fromEntries(names.map((n, i) => [n, worsts[i]])),
    roundsWonByLowestTime: Object.fromEntries(names.map((n, i) => [n, firstPlace[i]])),
    roundsWonRate: Object.fromEntries(names.map((n, i) => [n, epochs ? firstPlace[i] / epochs : 0])),
    rankingByMeanTime: rankingByMean.map((i) => names[i]),
  };
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.input) {
    console.error(`Usage: node simulate-same-field.mjs <bundle.json> [--epochs N] [--port 8765] [--dist path]`);
    process.exit(1);
  }
  if (!fs.existsSync(args.dist)) {
    console.error(`dist not found: ${args.dist}\nBuild patched uma-clock-emu first.`);
    process.exit(1);
  }

  const bundle = JSON.parse(fs.readFileSync(args.input, "utf8"));
  if (bundle.version !== 1 || !Array.isArray(bundle.horses)) {
    console.error("bundle.json must be { version: 1, horses: [ ... v2 uma ... ], epochs?: number }");
    process.exit(1);
  }
  const horses = bundle.horses.map(stripHorseForMulti);
  if (horses.length < 1 || horses.length > 9) {
    console.error("horses length must be 1–9");
    process.exit(1);
  }
  const epochs = args.epochs != null ? args.epochs : bundle.epochs != null ? bundle.epochs : 50;

  const names = bundle.names && bundle.names.length === horses.length ? bundle.names : horses.map((_, i) => `horse_${i}`);

  let serveProc;
  try {
    serveProc = await startServe(args.dist, args.port);
  } catch (e) {
    console.error("Failed to start static server:", e.message);
    process.exit(1);
  }

  const base = `http://127.0.0.1:${args.port}`;
  const browser = await chromium.launch({ headless: true });
  const timeoutMs = Math.min(3600000, 120000 + epochs * horses.length * 4000);

  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(timeoutMs);
    await page.goto(`${base}/#/${args.route}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForSelector(".main-frame .el-input", { state: "attached", timeout: 90000 });

    const result = await page.evaluate(({ horses: h, epochs: ep }) => {
        const root = document.querySelector("#app").__vue__;
        function findRaceView(vm) {
          if (!vm) return null;
          if (typeof vm.loadUmaFromObject === "function" && vm.$refs && vm.$refs.executeBlock) {
            return vm;
          }
          for (const c of vm.$children || []) {
            const r = findRaceView(c);
            if (r) return r;
          }
          return null;
        }
        const cm = findRaceView(root);
        if (!cm) return { ok: false, err: "race view not found" };
        if (typeof cm.runMultiFieldEpochs !== "function") {
          return {
            ok: false,
            err: "runMultiFieldEpochs missing — use patched uma-clock-emu and rebuild dist",
          };
        }
        try {
          return cm.runMultiFieldEpochs(h, ep);
        } catch (e) {
          return { ok: false, err: String(e && e.message ? e.message : e) };
        }
      }, { horses, epochs });

    if (!result.ok) {
      throw new Error(result.err || "multi-field run failed");
    }

    const summary = summarizeSameField(result.samples, horses.length, names);
    const payload = {
      ok: true,
      note:
        "同场：共享天候 + 全局帧交错步进；每帧注入名次 order/order_rate，以及由 position 差估算的 bashin_diff_*（约2.5m/马身）、near_count、blocked_front、blocked_side_continuetime、change_order_onetime（顺位变差时为负）。无真实互阻。无注入时技能条件仍视为满足。",
      route: args.route,
      track: horses[0].track,
      bundle: path.basename(args.input),
      raw: result,
      summary,
    };
    const json = JSON.stringify(payload, null, 2);
    console.log(json);
    if (args.outFile) {
      fs.writeFileSync(args.outFile, json, "utf8");
    }
  } finally {
    await browser.close();
    serveProc.kill("SIGTERM");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
