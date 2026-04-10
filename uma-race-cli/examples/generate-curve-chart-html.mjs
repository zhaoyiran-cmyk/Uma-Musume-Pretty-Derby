/**
 * Reads a uma-race-cli curve JSON and writes a self-contained HTML with Chart.js.
 * Usage: node generate-curve-chart-html.mjs aston-chukyo-1200-curve.json
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const inName = process.argv[2] || "aston-chukyo-1200-curve.json";
const inPath = path.isAbsolute(inName) ? inName : path.join(__dirname, inName);
const base = path.basename(inPath, ".json");
const outPath = path.join(path.dirname(inPath), `${base}-chart.html`);

const j = JSON.parse(fs.readFileSync(inPath, "utf8"));
const payload = {
  note: j.note,
  courseLengthM: j.courseLengthM,
  frameLengthSec: j.frameLengthSec,
  frameCount: j.frameCount,
  timeSec: j.timeSec,
  positionM: j.positionM,
  speed: j.speed,
  accelTimeSec: j.accelTimeSec,
  accel: j.accel,
};

const dataJson = JSON.stringify(payload);

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${base} — 赛道曲线</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    :root {
      --bg: #0f1419;
      --card: #1a2332;
      --text: #e7ecf3;
      --muted: #8b9cb3;
      --accent: #5b9fd4;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 1.25rem;
    }
    h1 { font-size: 1.35rem; font-weight: 600; margin: 0 0 0.5rem; }
    .meta {
      color: var(--muted);
      font-size: 0.875rem;
      max-width: 56rem;
      margin-bottom: 1rem;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0.75rem;
      max-width: 56rem;
      margin-bottom: 1.25rem;
    }
    .stat {
      background: var(--card);
      border-radius: 8px;
      padding: 0.75rem 1rem;
      border: 1px solid rgba(255,255,255,.06);
    }
    .stat b { display: block; color: var(--accent); font-size: 1.1rem; }
    .stat span { color: var(--muted); font-size: 0.8rem; }
    .chart-wrap {
      background: var(--card);
      border-radius: 10px;
      padding: 1rem 1rem 0.5rem;
      margin-bottom: 1.25rem;
      border: 1px solid rgba(255,255,255,.06);
      max-width: 56rem;
    }
    .chart-wrap h2 {
      margin: 0 0 0.75rem;
      font-size: 1rem;
      font-weight: 600;
      color: var(--muted);
    }
    .chart-box { height: 220px; position: relative; }
    .note { font-size: 0.8rem; color: var(--muted); margin-top: 0.5rem; }
  </style>
</head>
<body>
  <h1 id="title"></h1>
  <p class="meta" id="subtitle"></p>
  <div class="stats" id="stats"></div>
  <div class="chart-wrap">
    <h2>位置 — 沿赛道走了多少米（纵轴：米）</h2>
    <div class="chart-box"><canvas id="cPos"></canvas></div>
    <p class="note">横轴为比赛经过时间（秒）。曲线变陡表示这一段在同样时间里跑得更多，即更快。</p>
  </div>
  <div class="chart-wrap">
    <h2>速度 — 模拟器里用于位移的速度（纵轴：与 JSON 中 speed 相同）</h2>
    <div class="chart-box"><canvas id="cSpeed"></canvas></div>
  </div>
  <div class="chart-wrap">
    <h2>加速度 — 相邻两帧速度差 / 时间（纵轴：与 JSON 中 accel 相同）</h2>
    <div class="chart-box"><canvas id="cAccel"></canvas></div>
    <p class="note">时间点为两帧之间的中点（accelTimeSec），与导出说明一致。</p>
  </div>
  <script id="curve-data" type="application/json">${dataJson.replace(/</g, "\\u003c")}</script>
  <script>
    const D = JSON.parse(document.getElementById("curve-data").textContent);
    const t = D.timeSec;
    const lastT = t[t.length - 1];
    const pos = D.positionM;
    const spd = D.speed;
    const course = D.courseLengthM;
    document.getElementById("title").textContent = ${JSON.stringify(base.replace(/-/g, " "))} + " — 赛道曲线图";
    document.getElementById("subtitle").textContent =
      "数据来源：uma-clock-emu 导出 · 帧长 " + (D.frameLengthSec * 1000).toFixed(2) + " ms · 共 " + D.frameCount + " 帧";

    const fmt = (n, u) => (n == null || !isFinite(n) ? "—" : n.toFixed(2) + u);
    const stats = document.getElementById("stats");
    const items = [
      ["赛道总长", course + " m"],
      ["模拟时长", fmt(lastT, " s")],
      ["终点位置", fmt(pos[pos.length - 1], " m")],
      ["峰值速度", fmt(Math.max(...spd), "")],
    ];
    stats.innerHTML = items.map(([k, v]) =>
      '<div class="stat"><span>' + k + '</span><b>' + v + '</b></div>'
    ).join("");

    const grid = { color: "rgba(255,255,255,.08)" };
    const ticks = { color: "#8b9cb3", maxTicksLimit: 8 };
    const common = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "rgba(15,20,25,.92)",
          titleColor: "#e7ecf3",
          bodyColor: "#c5d0e0",
        },
      },
      scales: {
        x: { grid, ticks, title: { display: true, text: "时间 (秒)", color: "#6b7d95" } },
        y: { grid, ticks, title: { display: true, text: "", color: "#6b7d95" } },
      },
    };

    const xy = (xs, ys) => xs.map((x, i) => ({ x, y: ys[i] }));
    new Chart(document.getElementById("cPos"), {
      type: "line",
      data: {
        datasets: [{
          label: "位置 (m)",
          data: xy(t, pos),
          borderColor: "#5b9fd4",
          backgroundColor: "rgba(91,159,212,.15)",
          fill: true,
          tension: 0.15,
          pointRadius: 0,
          borderWidth: 2,
        }],
      },
      options: {
        ...common,
        scales: {
          ...common.scales,
          x: { ...common.scales.x, type: "linear", title: { display: true, text: "时间 (秒)", color: "#6b7d95" } },
          y: { ...common.scales.y, title: { display: true, text: "距起点 (米)", color: "#6b7d95" } },
        },
      },
    });

    new Chart(document.getElementById("cSpeed"), {
      type: "line",
      data: {
        datasets: [{
          label: "速度",
          data: xy(t, spd),
          borderColor: "#7dd87d",
          backgroundColor: "rgba(125,216,125,.12)",
          fill: true,
          tension: 0.15,
          pointRadius: 0,
          borderWidth: 2,
        }],
      },
      options: {
        ...common,
        scales: {
          ...common.scales,
          x: { ...common.scales.x, type: "linear", title: { display: true, text: "时间 (秒)", color: "#6b7d95" } },
          y: { ...common.scales.y, title: { display: true, text: "速度（模拟单位）", color: "#6b7d95" } },
        },
      },
    });

    new Chart(document.getElementById("cAccel"), {
      type: "line",
      data: {
        datasets: [{
          label: "加速度",
          data: xy(D.accelTimeSec, D.accel),
          borderColor: "#e8a87c",
          backgroundColor: "rgba(232,168,124,.12)",
          fill: true,
          tension: 0.1,
          pointRadius: 0,
          borderWidth: 1.5,
        }],
      },
      options: {
        ...common,
        scales: {
          ...common.scales,
          x: { ...common.scales.x, type: "linear", title: { display: true, text: "时间 (秒，帧间中点)", color: "#6b7d95" } },
          y: { ...common.scales.y, title: { display: true, text: "加速度", color: "#6b7d95" } },
        },
      },
    });
  </script>
</body>
</html>
`;

fs.writeFileSync(outPath, html, "utf8");
console.log("Wrote", outPath);
