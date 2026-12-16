import assert from "node:assert/strict";
import test from "node:test";
import { createGrid, createSeededGrid } from "../shared/grid.mjs";
import { getMazeGeometry, getRadialGeometry, rotateRadialGeometry } from "../shared/layouts.mjs";
import { getPebbleGeometry, getVoronoiGeometry } from "./video/geometry.mjs";

test("video and print seeds reproduce existing boards", () => {
  assert.deepEqual(createSeededGrid(16, 101), [15, 7, 10, 11, 4, 16, 1, 2, 13, 6, 14, 5, 9, 8, 12, 3]);
});

for (const size of [4, 5, 6]) {
  const total = size * size;
  test(`${size}×${size} boards contain each number exactly once`, () => {
    for (const board of [createGrid(size), createSeededGrid(total, 101)]) {
      assert.deepEqual(board.sort((a, b) => a - b), Array.from({ length: total }, (_, i) => i + 1));
    }
  });
  test(`${total} cells survive layout and rotation`, () => {
    const rings = getRadialGeometry(total);
    assert.equal(rings.length, total);
    for (const cell of rings) {
      const turned = rotateRadialGeometry(cell, 45);
      assert.equal(turned.labelAngle, cell.labelAngle + 45);
      assert.equal(turned.labelRadius, cell.labelRadius);
    }
    assert.equal(getPebbleGeometry(total, 101, 1200).length, total);
    assert.equal(getVoronoiGeometry(total, 101).length, total);
  });
}

test("maze turns at the end of each row", () => {
  const cells = getMazeGeometry();
  assert.equal(cells.length, 36);
  for (let i = 6; i < cells.length; i += 6) assert.equal(cells[i].x, cells[i - 1].x);
});
