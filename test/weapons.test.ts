import { describe, expect, it } from "vite-plus/test";
import { build } from "../src/client/sprites.js";
import {
	CUT_MAX,
	DOVE_FEATHERS,
	FIN_LINE,
	KO_TYPES,
	WEAPONS,
	cutLevel,
	decorate,
	garble,
	peel,
	pluck,
} from "../src/client/weapons.js";

type G = { w: number; h: number; p: (string | null)[] };
const count = (g: G, colors: Iterable<string>) => {
	const set = new Set(colors);
	return g.p.filter((c) => c !== null && set.has(c)).length;
};

describe("武器與 KO 結局", () => {
	it("每把武器都有固定的結局，而且結局有對應的台詞", () => {
		expect(new Set(WEAPONS.map((w) => w.id)).size).toBe(WEAPONS.length);
		for (const w of WEAPONS) expect(Object.keys(FIN_LINE)).toContain(w.ko);
	});

	it("不用黃金拖也能看完所有要看的結局（黃金拖要全成就才拿得到）", () => {
		const free = new Set(WEAPONS.filter((w) => !w.reward).map((w) => w.ko));
		expect(new Set(KO_TYPES)).toEqual(free);
		for (const w of WEAPONS.filter((x) => x.reward)) expect(free.has(w.ko)).toBe(true);
	});

	it("每把武器的圖示都畫得出來", () => {
		for (const w of WEAPONS) expect(() => build(w.icon)).not.toThrow();
	});
});

describe("鍵盤亂碼", () => {
	it("有時整句換成亂打的字", () => {
		expect(garble("我沒有要聽你的理由", () => 0)).toBe("asdfghjkl;");
	});

	it("有時把常用字打成注音錯字，其他字照舊", () => {
		expect(garble("我是你的主管", () => 0.99)).toBe("偶4ㄋㄉ主管");
	});
});

describe("菜刀", () => {
	it("每 3 刀處理一級，最多 4 級", () => {
		expect([0, 2, 3, 6, 12, 99].map(cutLevel)).toEqual([0, 0, 1, 2, 4, CUT_MAX]);
	});

	it("沒有刀數就當成 0 刀，不會算出 NaN（排行榜的羊駝曾因此變成一塊白色方塊）", () => {
		expect([undefined, null, NaN].map((n) => cutLevel(n))).toEqual([0, 0, 0]);
	});

	it("柿子：一級一級往下削，削完就沒有橘色的皮", () => {
		const skin = ["O", "q", "y"];
		const left = [0, 1, 2, 3, 4].map((lv) => count(peel(build("persimmon") as G, lv), skin));
		for (let i = 1; i < left.length; i++) expect(left[i]).toBeLessThan(left[i - 1]);
		expect(left[4]).toBe(0);
	});

	it("古菇顧：羽毛顏色跟角色圖對得上，剃完就沒有羽毛", () => {
		const dove = build("marketer") as G;
		for (const group of DOVE_FEATHERS) expect(count(dove, group)).toBeGreaterThan(0);
		const left = [0, 1, 2, 3, 4].map((lv) =>
			count(pluck(build("marketer") as G, lv), DOVE_FEATHERS.flat()),
		);
		for (let i = 1; i < left.length; i++) expect(left[i]).toBeLessThan(left[i - 1]);
		expect(left[4]).toBe(0);
	});

	it("X 光和被輾扁的圖不處理", () => {
		const xray = build("persimmon", { xray: true }) as G;
		const before = [...xray.p];
		decorate(xray, "persimmon", { xray: true, peel: 4 });
		expect(xray.p).toEqual(before);
	});
});
