// Check the accessible table against both the SVG labels and the actual plotted lines.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../public/history/index.html", import.meta.url), "utf8");
const svg = page.match(/class="regular-chart-scroll">\s*(<svg[\s\S]+?<\/svg>)/)?.[1];
const table = page.match(/class="regular-table-scroll">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/)?.[1];
assert(svg && table, "団体成績のグラフと年別表が必要です");
const rows = Array.from(table.matchAll(/<tr>([\s\S]*?)<\/tr>/g), ([, row]) => {
  const cells = Array.from(row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g), ([, v]) => v.split("<")[0].trim());
  assert.equal(cells.length, 4, row);
  return cells;
});
assert(rows.length >= 31, "1996〜2026年の年別記録を確認してください");
rows.forEach(([year], index) => assert.equal(Number(year), 1996 + index, "年の重複・抜けがあります"));

const dots = [];
const lines = [];
for (const [season, column, color] of [["春", 1, "#16304f"], ["秋", 3, "#b68231"]]) {
  let segment = [];
  const finish = () => {
    if (segment.length > 1) lines.push(color + " " + segment.join(" "));
    segment = [];
  };
  rows.forEach((row, i) => {
    const result = row[column].match(/^(?:同率)?(\d+)位/);
    if (!result) return finish(); // Do not bridge unknown ranks or non-participation.
    // The chart spans x = 95–1135 and y = 44–253.3 for ranks 1–24.
    const x = (95 + i * 1040 / (rows.length - 1)).toFixed(1);
    const y = (44 + (Number(result[1]) - 1) * 9.1).toFixed(1);
    segment.push(x + "," + y);
    dots.push([row[0] + "年", season, result[0], color, x, y].join(" "));
  });
  finish();
}
const chartDots = Array.from(svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"[^>]*fill="([^"]+)"[^>]*>\s*<title>([^<]+)<\/title>/g),
  ([, x, y, color, title]) => [title, color, x, y].join(" "));
const chartLines = Array.from(svg.matchAll(/<polyline [^>]*stroke="([^"]+)"[^>]*points="([^"]+)"/g),
  ([, color, points]) => color + " " + points.trim().replace(/\s+/g, " "));
assert.deepEqual(chartDots.sort(), dots.sort(), "年別表とグラフの順位・位置が一致しません");
assert.deepEqual(chartLines.sort(), lines.sort(), "折れ線の座標や欠測年の処理を確認してください");
console.log("東部団体戦", rows.length, "年分の年別表とグラフを照合しました。", dots.length, "件の順位、折れ線", lines.length, "本");
