import { describe, expect, it, vi } from "vite-plus/test";
import { ACH, RANKS, createAch, rankOf, titleName } from "../src/client/achievements.js";

const RANT = ["我跟你講齁……", "重點是…", "還有一件事"];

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
		const total = ACH.length;
		expect(rankOf(0, total)).toBe(0);
		expect(rankOf(1, total)).toBe(1);
		expect(rankOf(total - 1, total)).toBe(RANKS.length - 2);
		expect(rankOf(total, total)).toBe(RANKS.length - 1);
		expect(titleName(RANKS.length - 1)).toBe("董事長");
	});

	it("職稱只會隨解鎖數增加，不會往下掉", () => {
		const total = ACH.length;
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

describe("解鎖", () => {
	it("解鎖一次就存檔並通知，重複解鎖沒有作用", () => {
		const store = memStore();
		const onUnlock = vi.fn();
		const ach = createAch({ store, rantLines: RANT, onUnlock });
		expect(ach.unlock("first")).toBe(true);
		expect(ach.unlock("first")).toBe(false);
		expect(ach.count()).toBe(1);
		expect(onUnlock).toHaveBeenCalledTimes(1);
		expect(onUnlock.mock.calls[0][1]).toBe(0); // 解鎖前：實習生
		expect(onUnlock.mock.calls[0][2]).toBe(1); // 解鎖後：試用期員工
		expect(store.save).toHaveBeenCalledTimes(1);
	});

	it("不存在的成就不會解鎖", () => {
		const ach = createAch({ store: memStore(), rantLines: RANT });
		expect(ach.unlock("nope")).toBe(false);
		expect(ach.count()).toBe(0);
	});

	it("存檔壞掉時從頭開始，不會出錯", () => {
		const ach = createAch({ store: { load: () => "壞掉了", save: () => {} }, rantLines: RANT });
		expect(ach.count()).toBe(0);
		expect(ach.unlock("first")).toBe(true);
	});

	it("重新載入後進度還在", () => {
		const store = memStore();
		const a1 = createAch({ store, rantLines: RANT });
		a1.unlock("hat");
		for (let i = 0; i < 3; i++) a1.interrupt("marketer", "不在清單裡的話");
		a1.flush();
		const a2 = createAch({ store, rantLines: RANT });
		expect(a2.has("hat")).toBe(true);
		expect(a2.progress().cuts).toBe(3);
	});
});

describe("KO 結局", () => {
	const KOS = ["rocket", "bolt", "truck", "kb"];

	it("清單上的結局都看過才解鎖，重複看同一種不算", () => {
		const ach = createAch({ store: memStore(), rantLines: RANT, koTypes: KOS });
		for (const t of ["rocket", "rocket", "bolt", "truck"]) ach.sawKO(t);
		expect(ach.has("allKO")).toBe(false);
		expect(ach.progress()).toMatchObject({ kos: 3, koTotal: 4 });
		ach.sawKO("kb");
		expect(ach.has("allKO")).toBe(true);
	});

	it("存檔裡不在清單上的舊結局不算數", () => {
		const store = memStore({
			got: {},
			cuts: 0,
			lines: [],
			kos: ["rocket", "bolt", "舊結局", "另一個舊結局"],
		});
		const ach = createAch({ store, rantLines: RANT, koTypes: KOS });
		ach.sawKO("truck");
		expect(ach.has("allKO")).toBe(false);
		expect(ach.progress().kos).toBe(3);
	});
});

describe("打斷講話", () => {
	it("打斷古菇顧 10 次解鎖「有效溝通」，第 9 次還不會", () => {
		const ach = createAch({ store: memStore(), rantLines: RANT });
		for (let i = 0; i < 9; i++) ach.interrupt("marketer", "不夠 wow");
		expect(ach.has("talk")).toBe(false);
		ach.interrupt("marketer", "不夠 wow");
		expect(ach.has("talk")).toBe(true);
	});

	it("每一句訓話都打斷過才解鎖「本日工作效率提升 100%」", () => {
		const ach = createAch({ store: memStore(), rantLines: RANT });
		ach.interrupt("marketer", RANT[0]);
		ach.interrupt("marketer", RANT[0]);
		ach.interrupt("marketer", RANT[1]);
		expect(ach.has("allRant")).toBe(false);
		ach.interrupt("marketer", RANT[2]);
		expect(ach.has("allRant")).toBe(true);
	});

	it("打斷羊駝和柿子的特定台詞", () => {
		const ach = createAch({ store: memStore(), rantLines: RANT });
		ach.interrupt("alpaca", "明天早上給我");
		ach.interrupt("persimmon", "這邊沒有收到你的工單");
		expect(ach.count()).toBe(0);
		ach.interrupt("alpaca", "我沒有要聽你的理由");
		ach.interrupt("persimmon", "工單呢？");
		expect(ach.has("reason") && ach.has("ticket")).toBe(true);
	});

	it("計數器平常不寫存檔，flush 時才寫", () => {
		const store = memStore();
		const ach = createAch({ store, rantLines: RANT });
		for (let i = 0; i < 5; i++) ach.interrupt("marketer", "不夠 wow");
		expect(store.save).not.toHaveBeenCalled();
		ach.flush();
		expect(store.save).toHaveBeenCalledTimes(1);
		ach.flush();
		expect(store.save).toHaveBeenCalledTimes(1);
	});
});
