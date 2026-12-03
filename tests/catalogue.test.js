import test from "node:test";
import assert from "node:assert/strict";
import { formatCount, formatProductCount } from "../src/lib/format.js";
import { pageWindow } from "../src/lib/pagination.js";
import { normalizeSearch } from "../src/lib/search.js";

test("formatProductCount formats and pluralizes", () => {
  assert.equal(formatProductCount(0), "0 products found");
  assert.equal(formatProductCount(1), "1 product found");
  assert.equal(formatProductCount(9), "9 products found");
  assert.equal(formatProductCount(1000), "1,000 products found");
  assert.equal(formatCount(1284), "1,284");
});

test("pageWindow keeps first, last, current, and neighbours", () => {
  assert.deepEqual(pageWindow(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(pageWindow(1, 112), [1, 2, 3, 4, 112]);
  assert.deepEqual(pageWindow(56, 112), [1, 55, 56, 57, 112]);
  assert.deepEqual(pageWindow(112, 112), [1, 109, 110, 111, 112]);
  assert.deepEqual(pageWindow(1, 1), [1]);
  assert.deepEqual(pageWindow(1, 0), []);
});

test("pageWindow output is sorted, unique, and in range", () => {
  for (let total = 1; total <= 220; total += 7) {
    for (const current of [1, 2, 3, Math.ceil(total / 2), total - 1, total]) {
      const pages = pageWindow(current, total);
      assert.deepEqual(pages, [...new Set(pages)].sort((a, b) => a - b));
      assert.ok(pages.length <= 7, `too many pages for ${current}/${total}`);
      assert.ok(pages.every((page) => page >= 1 && page <= total));
      assert.ok(pages.includes(1) && pages.includes(total));
    }
  }
});

test("normalizeSearch folds accents and stroked letters", () => {
  assert.equal(normalizeSearch("Đặng Thị Ngọc Hân"), "dang thi ngoc han");
  assert.equal(normalizeSearch("Wohnzimmermöbelkollektion"), "wohnzimmermobelkollektion");
  assert.equal(normalizeSearch("Łódź"), "lodz");
  assert.equal(normalizeSearch("  "), "");
});
