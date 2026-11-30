import { describe, expect, it, vi } from "vite-plus/test";
import {
	ACH,
	RANKS,
	createAch,
	createSpeed,
	rankOf,
	titleName,
} from "../src/client/achievements.js";

// 算職稱的成就（不含彩蛋）
const RANKED = ACH.filter((a) => !a.egg);
const EGGS = ACH.filter((a) => a.egg);

function memStore(initial: unknown = null) {
	let saved: unknown = initial;
	return {
		load: () => (saved === null ? null : JSON.parse(JSON.stringify(saved))),
		save: vi.fn((d: unknown) => {
			saved = JSON.parse(JSON.stringify(d));
		}),
		get saved() {
			return saved as Record<string, unknown> | null;
		},
	};
}

describe("職稱", () => {
	it("照解鎖比例升官：0 個是實習生、1 個是試用期、全解鎖是董事長", () => {
		const total = RANKED.length;
		expect(rankOf(0, total)).toBe(0);
		expect(rankOf(1, total)).toBe(1);
		expect(rankOf(total - 1, total)).toBe(RANKS.length - 2);
		expect(rankOf(total, total)).toBe(RANKS.length - 1);
		expect(titleName(RANKS.length - 1)).toBe("董事長");
	});

	it("每個職稱都升得到，不會有哪一級被跳過", () => {
		const total = RANKED.length;
		const reached = new Set(Array.from({ length: total + 1 }, (_, n) => rankOf(n, total)));
		expect(reached.size).toBe(RANKS.length);
	});

	it("職稱只會隨解鎖數增加，不會往下掉", () => {
		const total = RANKED.length;
		let last = 0;
		for (let n = 0; n <= total; n++) {
			const r = rankOf(n, total);
			expect(r).toBeGreaterThanOrEqual(last);
			last = r;
		}
	});

	it("職稱最多到 8，跟伺服器的 title 上限一致", () => {
		expect(RANKS.length - 1).toBe(8);
	});

	it("每個成就都有不重複的 id、名稱、說明、提示", () => {
		const ids = new Set(ACH.map((a) => a.id));
		expect(ids.size).toBe(ACH.length);
		for (const a of ACH) expect(a.name && a.desc && a.hint).toBeTruthy();
	});
});

describe("彩蛋", () => {
	it("彩蛋不算進職稱", () => {
		const onUnlock = vi.fn();
		const ach = createAch({ store: memStore(), onUnlock });
		expect(ach.unlock(EGGS[0].id)).toBe(true);
		expect(ach.count()).toBe(0);
		expect(ach.eggCount()).toBe(1);
		expect(ach.rank()).toBe(0);
		expect(onUnlock.mock.calls[0].slice(1)).toEqual([0, 0]); // 解鎖前後都是實習生
	});

	it("成就全解鎖是董事長，但要連彩蛋都集滿才算全部集滿（黃金拖）", () => {
		const ach = createAch({ store: memStore() });
		for (const a of RANKED) ach.unlock(a.id);
		expect(ach.rank()).toBe(RANKS.length - 1);
		expect(ach.all()).toBe(false);
		for (const a of EGGS) ach.unlock(a.id);
		expect(ach.all()).toBe(true);
	});

	it("舊存檔裡已經拿掉的成就（打斷台詞那幾個）不算數", () => {
		const store = memStore({
			got: {
				first: "2026-11-01",
				talk: "2026-11-01",
				allRant: "2026-11-02",
				reason: "2026-11-03",
				ticket: "2026-11-03",
			},
			cuts: 12,
			lines: ["我跟你講齁……"],
			kos: [],
		});
		const ach = createAch({ store });
		expect(ach.count()).toBe(1);
		expect(ach.rank()).toBe(1);
		expect(ach.has("first")).toBe(true);
	});
});

describe("解鎖", () => {
	it("解鎖一次就存檔並通知，重複解鎖沒有作用", () => {
		const store = memStore();
		const onUnlock = vi.fn();
		const ach = createAch({ store, onUnlock });
		expect(ach.unlock("first")).toBe(true);
		expect(ach.unlock("first")).toBe(false);
		expect(ach.count()).toBe(1);
		expect(onUnlock).toHaveBeenCalledTimes(1);
		expect(onUnlock.mock.calls[0][1]).toBe(0); // 解鎖前：實習生
		expect(onUnlock.mock.calls[0][2]).toBe(1); // 解鎖後：試用期員工
		expect(store.save).toHaveBeenCalledTimes(1);
	});

	it("不存在的成就不會解鎖", () => {
		const ach = createAch({ store: memStore() });
		expect(ach.unlock("nope")).toBe(false);
		expect(ach.count()).toBe(0);
	});

	it("存檔壞掉時從頭開始，不會出錯", () => {
		const ach = createAch({ store: { load: () => "壞掉了", save: () => {} } });
		expect(ach.count()).toBe(0);
		expect(ach.unlock("first")).toBe(true);
	});

	it("重新載入後進度還在", () => {
		const store = memStore();
		const a1 = createAch({ store, koTypes: ["rocket", "bolt"] });
		a1.unlock("hat");
		a1.sawKO("rocket");
		a1.flush();
		const a2 = createAch({ store, koTypes: ["rocket", "bolt"] });
		expect(a2.has("hat")).toBe(true);
		expect(a2.progress().kos).toBe(1);
	});
});

describe("手速", () => {
	const SPEEDS = ACH.filter((a) => a.speed).map((a) => a.speed as number);

	it("算的是最近 1 秒內打幾下，超過 1 秒的不算", () => {
		const sp = createSpeed();
		expect(sp.hit(0)).toBe(1);
		expect(sp.hit(400)).toBe(2);
		expect(sp.hit(999)).toBe(3);
		expect(sp.hit(1000)).toBe(3); // 第 0 毫秒那一下剛好滿 1 秒，不算
		expect(sp.rate(1500)).toBe(2); // 停手之後慢慢掉
		expect(sp.rate(3000)).toBe(0);
	});

	it("門檻打得到：遊戲裡兩下最少隔 55 毫秒（main.js 的 slap），1 秒最多 19 下", () => {
		const sp = createSpeed();
		let best = 0;
		for (let t = 0; t < 2000; t += 55) best = Math.max(best, sp.hit(t));
		expect(best).toBe(19);
		for (const n of SPEEDS) expect(n).toBeLessThan(best);
	});

	it("打到門檻就解鎖，並記下最快的紀錄", () => {
		const store = memStore();
		const ach = createAch({ store });
		ach.speed(9);
		expect(ach.has("speed10")).toBe(false);
		expect(ach.progress().speed).toBe(9);
		ach.speed(12);
		expect(ach.has("speed10")).toBe(true);
		expect(ach.has("speed15")).toBe(false);
		ach.speed(5); // 慢下來不會蓋掉紀錄
		expect(ach.progress().speed).toBe(12);
		ach.speed(15);
		expect(ach.has("speed15")).toBe(true);
	});

	it("最快紀錄存在存檔裡，重新載入還在；壞掉的值當成 0", () => {
		const store = memStore();
		const a1 = createAch({ store });
		a1.speed(7);
		a1.flush();
		expect(createAch({ store }).progress().speed).toBe(7);
		const bad = createAch({ store: memStore({ got: {}, kos: [], speed: "很快" }) });
		expect(bad.progress().speed).toBe(0);
	});
});

describe("KO 結局", () => {
	const KOS = ["rocket", "bolt", "truck", "kb"];

	it("清單上的結局都看過才解鎖，重複看同一種不算", () => {
		const ach = createAch({ store: memStore(), koTypes: KOS });
		for (const t of ["rocket", "rocket", "bolt", "truck"]) ach.sawKO(t);
		expect(ach.has("allKO")).toBe(false);
		expect(ach.progress()).toMatchObject({ kos: 3, koTotal: 4 });
		ach.sawKO("kb");
		expect(ach.has("allKO")).toBe(true);
	});

	it("存檔裡不在清單上的舊結局不算數", () => {
		const store = memStore({
			got: {},
			kos: ["rocket", "bolt", "舊結局", "另一個舊結局"],
		});
		const ach = createAch({ store, koTypes: KOS });
		ach.sawKO("truck");
		expect(ach.has("allKO")).toBe(false);
		expect(ach.progress().kos).toBe(3);
	});

	it("看過的結局平常不寫存檔，flush 時才寫", () => {
		const store = memStore();
		const ach = createAch({ store, koTypes: KOS });
		ach.sawKO("rocket");
		ach.sawKO("bolt");
		expect(store.save).not.toHaveBeenCalled();
		ach.flush();
		expect(store.save).toHaveBeenCalledTimes(1);
		ach.flush();
		expect(store.save).toHaveBeenCalledTimes(1);
	});
});
