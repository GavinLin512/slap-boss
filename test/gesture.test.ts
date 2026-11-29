import { describe, expect, it } from "vite-plus/test";
import {
	DEAD_R,
	DRAG_PX,
	LONG_MS,
	clampPos,
	createPress,
	fromFrac,
	pressEnd,
	pressMove,
	pressTick,
	ringHit,
	ringLayout,
	toFrac,
} from "../src/client/gesture.js";

describe("按壓分類", () => {
	it("很快放開、沒移動是點一下", () => {
		const p = createPress(100, 100, 0);
		pressMove(p, 103, 102, 120);
		expect(pressEnd(p, 150)).toBe("tap");
	});

	it("長按之前移動超過門檻是拖曳，之後就不會變成長按", () => {
		const p = createPress(100, 100, 0);
		expect(pressMove(p, 100 + DRAG_PX + 1, 100, 100)).toBe("drag");
		expect(pressTick(p, LONG_MS + 500)).toBe("drag");
		expect(pressEnd(p, LONG_MS + 500)).toBe("drag");
	});

	it("按住不動到時間就是長按，之後移動也不會變成拖曳", () => {
		const p = createPress(100, 100, 0);
		expect(pressTick(p, LONG_MS - 1)).toBe("pending");
		expect(pressTick(p, LONG_MS)).toBe("long");
		expect(pressMove(p, 200, 200, LONG_MS + 50)).toBe("long");
	});

	it("計時器還沒觸發，但移動時已經超過長按時間，算長按不算拖曳", () => {
		const p = createPress(100, 100, 0);
		expect(pressMove(p, 150, 100, LONG_MS + 10)).toBe("long");
	});
});

describe("按鈕位置", () => {
	const view = { w: 360, h: 640, inset: { t: 20, r: 0, b: 30, l: 0 }, size: 58, m: 8 };

	it("夾在畫面和安全範圍裡", () => {
		expect(clampPos(-50, -50, view)).toEqual({ x: 37, y: 57 });
		expect(clampPos(999, 999, view)).toEqual({ x: 323, y: 573 });
		expect(clampPos(180, 300, view)).toEqual({ x: 180, y: 300 });
	});

	it("存成比例，換尺寸後還原到相對同樣的位置", () => {
		const f = toFrac({ x: 300, y: 480 }, 360, 640);
		expect(fromFrac(f, 720, 1280)).toEqual({ x: 600, y: 960 });
	});
});

describe("環狀選單", () => {
	const view = { w: 360, h: 640, r: 92, item: 54, m: 8 };

	it("第一格在正上方，順時針排", () => {
		const ring = ringLayout(4, 180, 320, view);
		const [top, right, bottom, left] = ring.items;
		expect(top.y).toBeLessThan(ring.cy);
		expect(right.x).toBeGreaterThan(ring.cx);
		expect(bottom.y).toBeGreaterThan(ring.cy);
		expect(left.x).toBeLessThan(ring.cx);
	});

	it("按鈕在角落時，整圈往內移，每一格都在畫面裡", () => {
		for (const [x, y] of [
			[0, 0],
			[360, 0],
			[0, 640],
			[360, 640],
		]) {
			const ring = ringLayout(7, x, y, view);
			for (const it of ring.items) {
				expect(it.x - 27).toBeGreaterThanOrEqual(0);
				expect(it.x + 27).toBeLessThanOrEqual(360);
				expect(it.y - 27).toBeGreaterThanOrEqual(0);
				expect(it.y + 27).toBeLessThanOrEqual(640);
			}
		}
	});

	it("看手指的方向選格子，中心那一圈不選", () => {
		const ring = ringLayout(4, 180, 320, view);
		expect(ringHit(180, 320 - 60, ring)).toBe(0);
		expect(ringHit(180 + 60, 320, ring)).toBe(1);
		expect(ringHit(180 - 200, 320 + 10, ring)).toBe(3);
		expect(ringHit(180 + DEAD_R - 1, 320, ring)).toBe(-1);
	});
});
