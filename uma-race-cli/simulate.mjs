#!/usr/bin/env node
/**
 * Serves uma-clock-emu/dist locally and drives the Vue app headlessly
 * to run N race emulations, then prints JSON results to stdout.
 *
 * Usage:
 *   node simulate.mjs path/to/input.json [--epochs 50] [--port 8765]
 *   node simulate.mjs --help
 *
 * input.json: same shape as wf-calc 「このツールから」import (version 2).
 *
 * --curve  导出最后一局模拟的帧序列：时间、位置、速度，以及 a=dv/dt（步长=frameLength）。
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
    epochs: 50,
    port: 8765,
    input: null,
    dist: DEFAULT_DIST,
    route: "champions-meeting",
    curve: false,
    curveOut: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") out.help = true;
    else if (a === "--epochs" && argv[i + 1]) {
      out.epochs = parseInt(argv[++i], 10);
    } else if (a === "--port" && argv[i + 1]) {
      out.port = parseInt(argv[++i], 10);
    } else if (a === "--dist" && argv[i + 1]) {
      out.dist = path.resolve(argv[++i]);
    } else if (a === "--route" && argv[i + 1]) {
      const r = argv[++i];
      if (ROUTES.has(r)) out.route = r;
      else console.error(`Ignoring unknown --route ${r} (use champions-meeting | team-race)`);
    } else if (a === "--curve") {
      out.curve = true;
    } else if (a === "--curve-out" && argv[i + 1]) {
      out.curveOut = path.resolve(argv[++i]);
      out.curve = true;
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
    : spawn(
        process.platform === "win32" ? "npx.cmd" : "npx",
        ["serve", "-s", distDir, "-l", String(port)],
        { cwd: __dirname, shell: process.platform === "win32", stdio: ["ignore", "pipe", "pipe"] }
      );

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

async function main() {
  const args = parseArgs(process.argv);
  if (args.help || !args.input) {
    console.error(`uma-race-cli — headless uma-clock-emu

Usage:
  node simulate.mjs <input.json> [--epochs 50] [--port 8765] [--dist ../uma-clock-emu/dist] [--route champions-meeting|team-race] [--curve [--curve-out file.json]]

Build dist first (Node 17+ needs legacy OpenSSL):
  cd ../uma-clock-emu
  $env:NODE_OPTIONS='--openssl-legacy-provider'   # PowerShell
  npx vue-cli-service build --mode production
`);
    process.exit(args.help ? 0 : 1);
  }

  if (!fs.existsSync(args.dist)) {
    console.error(`dist not found: ${args.dist}\nBuild uma-clock-emu first (see --help).`);
    process.exit(1);
  }

  const raw = fs.readFileSync(args.input, "utf8");
  const umaData = JSON.parse(raw);
  if (umaData.version !== 2) {
    console.error("input.json must have version: 2");
    process.exit(1);
  }

  let serveProc;
  try {
    serveProc = await startServe(args.dist, args.port);
  } catch (e) {
    console.error("Failed to start static server:", e.message);
    process.exit(1);
  }

  const base = `http://127.0.0.1:${args.port}`;
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(`${base}/#/${args.route}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    // Element wrappers can be in DOM but not "visible" to strict a11y checks; attached is enough.
    await page.waitForSelector(".main-frame .el-input", { state: "attached", timeout: 90000 });

    const loaded = await page.evaluate((data) => {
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
      if (!cm) return { ok: false, err: "race view (loadUmaFromObject + executeBlock) not found" };
      const ok = cm.loadUmaFromObject(data);
      return { ok, err: ok ? null : "loadUmaFromObject returned false" };
    }, umaData);

    if (!loaded.ok) {
      throw new Error(loaded.err || "load failed");
    }

    await page.evaluate(
      (epochs) => {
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
        const eb = cm.$refs.executeBlock;
        eb.runMaxEpoch = epochs;
        eb.indicatedMaxEpoch = epochs;
        eb.execute();
      },
      args.epochs
    );

    await page.waitForFunction(
      (expected) => {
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
        if (!cm || !cm.$refs.executeBlock) return false;
        return !cm.$refs.executeBlock.emulating && cm.emulations.length >= expected;
      },
      args.epochs,
      { timeout: 120000 }
    );

    const summary = await page.evaluate((epochs) => {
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
      const slice = cm.emulations.slice(-epochs);
      const avg = (arr, f) => (arr.length ? arr.reduce((a, b) => a + b[f], 0) / arr.length : 0);
      const maxSp = slice.filter((e) => e.maxSpurt);
      const notMax = slice.filter((e) => !e.maxSpurt);
      return {
        epochs: slice.length,
        raceTime: {
          avg: avg(slice, "raceTime"),
          avgMaxSpurt: avg(maxSp, "raceTime"),
          avgNotMaxSpurt: avg(notMax, "raceTime"),
          best: Math.min(...slice.map((e) => e.raceTime)),
          worst: Math.max(...slice.map((e) => e.raceTime)),
        },
        raceTimeDelta: {
          avg: avg(slice, "raceTimeDelta"),
        },
        maxSpurtRate: slice.length ? maxSp.length / slice.length : 0,
        samples: slice,
      };
    }, args.epochs);

    let curve = null;
    if (args.curve) {
      curve = await page.evaluate(() => {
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
        if (!cm || !Array.isArray(cm.frames)) {
          return { ok: false, err: "no frames on race view" };
        }
        const dt = cm.frameLength;
        const frames = cm.frames;
        const timeSec = [];
        const positionM = [];
        const speed = [];
        for (let i = 0; i < frames.length; i++) {
          const f = frames[i];
          if (typeof f.speed !== "number") continue;
          timeSec.push(i * dt);
          speed.push(f.speed);
          positionM.push(typeof f.startPosition === "number" ? f.startPosition : 0);
        }
        const accel = [];
        const accelTimeSec = [];
        for (let j = 0; j < speed.length - 1; j++) {
          accel.push((speed[j + 1] - speed[j]) / dt);
          accelTimeSec.push((j + 0.5) * dt);
        }
        return {
          ok: true,
          note:
            "uma-clock-emu internal units: positionM matches course meters; speed is simulator speed used in position += speed*dt; accel = forward difference dv/dt between frames (15 fps).",
          frameLengthSec: dt,
          frameCount: speed.length,
          courseLengthM: cm.courseLength,
          timeSec,
          positionM,
          speed,
          accelTimeSec,
          accel,
        };
      });
      if (!curve.ok) {
        throw new Error(curve.err || "curve export failed");
      }
      if (args.curveOut) {
        fs.writeFileSync(args.curveOut, JSON.stringify(curve, null, 2), "utf8");
      }
    }

    const payload = {
      ok: true,
      route: args.route,
      summary,
      track: umaData.track,
      status: umaData.status,
    };
    if (curve) {
      payload.curve = args.curveOut ? { ...curve, writtenTo: args.curveOut } : curve;
    }
    console.log(JSON.stringify(payload, null, 2));
  } finally {
    await browser.close();
    serveProc.kill("SIGTERM");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
