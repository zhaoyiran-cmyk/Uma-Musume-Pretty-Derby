#!/usr/bin/env node
/**
 * 三匹马各跑 N 局（独立随机），对三对组合各做 N×N 完赛时间比较。
 * 与 compare-two.mjs 相同前提：模拟器为单马计时，非同场对决。
 *
 * Usage:
 *   node compare-three.mjs a.json b.json c.json [--epochs 80]
 */

import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const files = [];
  let epochs = 80;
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

function pairwise(timesA, timesB) {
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
  return {
    firstWins: aFaster,
    secondWins: bFaster,
    ties: tie,
    pairsCompared: total,
    firstWinRate: total ? aFaster / total : 0,
    secondWinRate: total ? bFaster / total : 0,
  };
}

function main() {
  const { files, epochs } = parseArgs(process.argv);
  if (files.length < 3) {
    console.error(`Usage: node compare-three.mjs <a.json> <b.json> <c.json> [--epochs 80]`);
    process.exit(1);
  }
  const [aPath, bPath, cPath] = files;
  for (const p of [aPath, bPath, cPath]) {
    if (!fs.existsSync(p)) {
      console.error(`Not found: ${p}`);
      process.exit(1);
    }
  }

  const nameA = path.basename(aPath, ".json");
  const nameB = path.basename(bPath, ".json");
  const nameC = path.basename(cPath, ".json");

  const outs = [];
  for (const [p, label] of [
    [aPath, nameA],
    [bPath, nameB],
    [cPath, nameC],
  ]) {
    console.error(`Running ${epochs} epochs: ${label} ...`);
    outs.push({ name: label, path: p, out: runSim(p, epochs) });
  }

  const times = outs.map((o) => o.out.summary.samples.map((s) => s.raceTime));

  const meanRaceTime = Object.fromEntries(
    outs.map((o, i) => [o.name, times[i].reduce((s, t) => s + t, 0) / times[i].length])
  );

  const sortedByMean = [...outs]
    .map((o, i) => ({ name: o.name, mean: meanRaceTime[o.name] }))
    .sort((x, y) => x.mean - y.mean);

  const pair = (i, j, labelFirst, labelSecond) => {
    const p = pairwise(times[i], times[j]);
    return {
      pair: `${labelFirst} vs ${labelSecond}`,
      [labelFirst]: {
        winsInPairwise: p.firstWins,
        winRateInPairs: p.firstWinRate,
      },
      [labelSecond]: {
        winsInPairwise: p.secondWins,
        winRateInPairs: p.secondWinRate,
      },
      ties: p.ties,
      pairsCompared: p.pairsCompared,
    };
  };

  const report = {
    note:
      "uma-clock-emu 为单马计时；每匹马独立跑 N 局，三对组合各用 N×N 时间对比较。未建模同场交互；hasSkillIds 等与各 JSON 一致（本例与另两马同为空，仅固有+面板）。",
    epochsEach: epochs,
    horses: [nameA, nameB, nameC],
    meanRaceTime,
    rankingByMeanTime: sortedByMean.map((x) => x.name),
    pairwise: [pair(0, 1, nameA, nameB), pair(0, 2, nameA, nameC), pair(1, 2, nameB, nameC)],
  };

  console.log(JSON.stringify(report, null, 2));
}

main();
