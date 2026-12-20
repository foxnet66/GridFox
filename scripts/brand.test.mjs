import test from "node:test";
import assert from "node:assert/strict";
import { editions, editionFor } from "../shared/brand.mjs";
import { renderPorcelain } from "./video/porcelain.mjs";

const grid = Array.from({length:25}, (_, i) => i === 17 ? 0 : i + 1);
const options = { grid, size:5, answer:18, start:3, duration:30, layout:"missing", order:"asc" };

for (const [id, edition] of Object.entries(editions)) {
  test(id + " hides the puzzle before play and reveals the answer after 30s", () => {
    for (const aspect of ["3:4", "9:16"]) {
      const render = second => renderPorcelain({ ...options, edition, aspect, second });
      assert.equal(render(1).match(/tile ghost/g).length, 25);
      assert.match(render(1), /准备开始<strong><span>2/);
      assert.match(render(3), /tile signal"[^>]*>\?<\/div>/);
      assert.doesNotMatch(render(32.99), /答案是/);
      assert.match(render(33), /tile signal"[^>]*>18<\/div>/);
    }
  });
}

test("legacy midnight preset stays separate", () => {
  assert.equal(editionFor("midnight"), undefined);
  assert.equal(editionFor("midnight-blue"), editions["midnight-blue"]);
});

test("reverse checker and alphabet start on the right tile", () => {
  const puzzle = {...options, grid:grid.map(n=>n||18), second:4, edition:editions.forest, order:"desc"};
  const checker = renderPorcelain({...puzzle, layout:"grid", cellStyle:"checker"});
  assert.match(checker, /tile signal"[^>]*>25<\/div>/);
  assert.equal(checker.match(/tile alternate/g).length,12);
  assert.match(renderPorcelain({...puzzle,layout:"alphabet"}), /tile signal"[^>]*>Y<\/div>/);
});
