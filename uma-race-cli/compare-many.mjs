#!/usr/bin/env node
/**
 * 2～9 匹马各跑 N 局（独立随机），输出：
 * - 平均完赛时间排序
 * - 全部两两组合的 N×N 时间对胜率
 * - winRateMatrix[row][col] = row 马在 N×N 对中完赛时间更短的比例（非同场）
 *
 * uma-clock-emu 本体为单马计时；若要「真·同场」需另建多体模型或改 fork 模拟器。
 *
 * Usage:
 *   node compare-many.mjs a.json b.json [c.json ...] [--epochs 80]
 *   最少 2 个、最多 9 个 JSON
 */

import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIN_HORSES = 2;
const MAX_HORSES = 9;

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
  const n = files.length;
  if (n < MIN_HORSES || n > MAX_HORSES) {
    console.error(
      `Usage: node compare-many.mjs <a.json> <b.json> [more.json ...] [--epochs 80]\n` +
        `  Requires ${MIN_HORSES}–${MAX_HORSES} input files (got ${n}).`
    );
    process.exit(1);
  }
  for (const p of files) {
    if (!fs.existsSync(p)) {
      console.error(`Not found: ${p}`);
      process.exit(1);
    }
  }

  const names = files.map((p) => path.basename(p, ".json"));
  const outs = [];
  for (let i = 0; i < n; i++) {
    console.error(`Running ${epochs} epochs: ${names[i]} ...`);
    outs.push(runSim(files[i], epochs));
  }

  const times = outs.map((o) => o.summary.samples.map((s) => s.raceTime));

  const meanRaceTime = Object.fromEntries(
    names.map((name, i) => [name, times[i].reduce((s, t) => s + t, 0) / times[i].length])
  );

  const rankingByMeanTime = [...names]
    .map((name) => ({ name, mean: meanRaceTime[name] }))
    .sort((x, y) => x.mean - y.mean)
    .map((x) => x.name);

  const pairwiseList = [];
  const winRateMatrix = Object.fromEntries(names.map((ni) => [ni, {}]));

  for (let i = 0; i < n; i++) {
    winRateMatrix[names[i]][names[i]] = null;
    for (let j = i + 1; j < n; j++) {
      const p = pairwise(times[i], times[j]);
      pairwiseList.push({
        pair: `${names[i]} vs ${names[j]}`,
        [names[i]]: {
          winsInPairwise: p.firstWins,
          winRateInPairs: p.firstWinRate,
        },
        [names[j]]: {
          winsInPairwise: p.secondWins,
          winRateInPairs: p.secondWinRate,
        },
        ties: p.ties,
        pairsCompared: p.pairsCompared,
      });
      winRateMatrix[names[i]][names[j]] = p.firstWinRate;
      winRateMatrix[names[j]][names[i]] = p.secondWinRate;
    }
  }

  const condorcetWins = Object.fromEntries(
    names.map((ni) => {
      let w = 0;
      for (const nj of names) {
        if (ni === nj) continue;
        const rate = winRateMatrix[ni][nj];
        if (rate > 0.5) w++;
      }
      return [ni, w];
    })
  );

  const rankingByCondorcet = [...names].sort((a, b) => {
    const dw = condorcetWins[b] - condorcetWins[a];
    if (dw !== 0) return dw;
    return meanRaceTime[a] - meanRaceTime[b];
  });

  const report = {
    note:
      "uma-clock-emu 为单马计时：无多马同场、无交互阻塞。每匹马独立随机天候等跑 N 局；两两比较为 N×N 完赛时间对。winRateMatrix[A][B]=A 时间更短的比例。Condorcet 为「 pairwise 胜率过半的对手数」。真同场需改模拟器或自建群体模型。",
    simulatorModel:
      "单积分器：position/speed/sp 仅一套；技能触发用 randomPosition 等近似「在队伍中靠前/靠后」区间，非真实 18 匹马位置。",
    epochsEach: epochs,
    horseCount: n,
    horses: names,
    meanRaceTime,
    rankingByMeanTime,
    condorcetWins,
    rankingByCondorcet,
    winRateMatrix,
    pairwise: pairwiseList,
  };

  console.log(JSON.stringify(report, null, 2));
}

main();
