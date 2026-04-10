#!/usr/bin/env node
/**
 * 两匹马各跑 N 局（独立随机），用 N×N 对完赛时间比较估计「谁更快」的概率。
 * 注意：不是同一随机种子下的同场 100 次对决；模拟器本身为单马计时。
 *
 * Usage:
 *   node compare-two.mjs a.json b.json [--epochs 100]
 */

import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const files = [];
  let epochs = 100;
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--epochs" && argv[i + 1]) epochs = parseInt(argv[++i], 10);
    else if (!argv[i].startsWith("-")) files.push(path.resolve(argv[i]));
  }
  return { files, epochs };
}

function runSim(jsonPath, epochs) {
  const r = spawnSync(process.execPath, ["simulate.mjs", jsonPath, "--epochs", String(epochs)], {
    cwd: __dirname,
    encoding: "utf8",
    maxBuffer: 80 * 1024 * 1024,
    windowsHide: true,
  });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    throw new Error(r.stderr || r.stdout || `exit ${r.status}`);
  }
  return JSON.parse(r.stdout);
}

function main() {
  const { files, epochs } = parseArgs(process.argv);
  if (files.length < 2) {
    console.error(`Usage: node compare-two.mjs <a.json> <b.json> [--epochs 100]`);
    process.exit(1);
  }
  const [aPath, bPath] = files;
  for (const p of [aPath, bPath]) {
    if (!fs.existsSync(p)) {
      console.error(`Not found: ${p}`);
      process.exit(1);
    }
  }

  const nameA = path.basename(aPath, ".json");
  const nameB = path.basename(bPath, ".json");

  console.error(`Running ${epochs} epochs: ${nameA} ...`);
  const outA = runSim(aPath, epochs);
  console.error(`Running ${epochs} epochs: ${nameB} ...`);
  const outB = runSim(bPath, epochs);

  const timesA = outA.summary.samples.map((s) => s.raceTime);
  const timesB = outB.summary.samples.map((s) => s.raceTime);

  let aFaster = 0;
  let bFaster = 0;
  let tie = 0;
  for (const ta of timesA) {
    for (const tb of timesB) {
      if (ta < tb) aFaster++;
      else if (tb < ta) bFaster++;
      else tie++;
    }
  }
  const total = aFaster + bFaster + tie;

  const report = {
    note:
      "uma-clock-emu 为单马计时；此处两马独立各跑 N 局，用全部 N×N 时间对比较快慢。不是同场同随机种子的 1v1。季节/天候每局仍随机。",
    epochsEach: epochs,
    pairsCompared: total,
    [nameA]: { winsInPairwise: aFaster, winRateInPairs: total ? aFaster / total : 0 },
    [nameB]: { winsInPairwise: bFaster, winRateInPairs: total ? bFaster / total : 0 },
    ties: tie,
    meanRaceTime: {
      [nameA]: timesA.reduce((s, t) => s + t, 0) / timesA.length,
      [nameB]: timesB.reduce((s, t) => s + t, 0) / timesB.length,
    },
  };

  console.log(JSON.stringify(report, null, 2));
}

main();
