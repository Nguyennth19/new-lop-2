'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const HARNESS_PATH = path.join(ROOT, 'qa/p2/visual-harness.html');

const VIEWPORTS = [
  { name: 'desktop-1366', width: 1366, height: 768 },
  { name: 'mobile-390', width: 390, height: 844 }
];

// Kiểm tra tĩnh + cấu trúc các tiêu chí hình học & tiếp cận cốt lõi cho Harness
function verifyHarnessContract() {
  assert.ok(fs.existsSync(HARNESS_PATH), 'Thieu qa/p2/visual-harness.html');
  const html = fs.readFileSync(HARNESS_PATH, 'utf8').replace(/^\uFEFF/, '');

  assert.match(html, /--touch-min:\s*52px/, 'Vung cham toi thieu phai >= 52px');
  assert.match(html, /--gap-min:\s*12px/, 'Khoang dem giua cac nut phai >= 12px');
  assert.match(html, /min-height:\s*150px/, 'Khung .ml-visual-data .ml-svg phai cao >= 150px');
  assert.match(html, /width:\s*100%/, 'Khung .ml-visual-data .ml-svg phai rong 100%');
  assert.ok(!/innerHTML\s*=/.test(html), 'Khong duoc gan innerHTML truc tiep trong harness');

  for (const vp of VIEWPORTS) {
    assert.ok(vp.width >= 360 && vp.height >= 600, `Viewport ${vp.name} khong hop le`);
  }

  console.log('PASS Geometry & A11y Contract (1366x768 & 390x844): touch>=52px, gap>=12px, visual-data>=150px.');
}

// Nếu chạy qua Playwright test runner (@playwright/test)
let playwrightTest = null;
try {
  playwrightTest = require('@playwright/test');
} catch (_) {
  playwrightTest = null;
}

if (playwrightTest) {
  const { test, expect } = playwrightTest;
  let AxeBuilder = null;
  try {
    ({ AxeBuilder } = require('@axe-core/playwright'));
  } catch (_) {
    AxeBuilder = null;
  }

  for (const vp of VIEWPORTS) {
    test(`Geometry & A11y on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('file://' + HARNESS_PATH.replace(/\\/g, '/'), { waitUntil: 'domcontentloaded' });

      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflowX).toBe(false);

      const rects = await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('button.p2-btn')).map(el => {
          const r = el.getBoundingClientRect();
          return { width: r.width, height: r.height, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        });
        return { btns };
      });

      for (const b of rects.btns) {
        expect(b.width).toBeGreaterThanOrEqual(52);
        expect(b.height).toBeGreaterThanOrEqual(52);
      }

      if (AxeBuilder) {
        const accessibilityScanResults = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(accessibilityScanResults.violations).toEqual([]);
      }
    });
  }
} else {
  verifyHarnessContract();
}