import { describe, expect, it } from "vite-plus/test";
import { SCENE_H, SCENE_W, buildScene } from "../src/client/scene.js";

const at = (h: number, m = 0) => new Date(2026, 10, 28, h, m);
// 窗戶左上角附近的天空（格子座標）
const skyPixel = (h: number) => buildScene(at(h)).get(95, 20);

describe("背景", () => {
	it("一天 24 小時都畫得出來，大小固定", () => {
		for (let h = 0; h < 24; h++) {
			const g = buildScene(at(h, 30));
			expect([g.w, g.h]).toEqual([SCENE_W, SCENE_H]);
		}
	});

	it("窗外天色跟著時間變：白天和半夜不一樣", () => {
		expect(skyPixel(12)).not.toBe(skyPixel(23));
		expect(skyPixel(12)).toBe(skyPixel(10));
	});
});
