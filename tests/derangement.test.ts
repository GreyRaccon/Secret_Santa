import { describe, expect, it } from "vitest";
import { drawPairs, randomDerangement } from "../src/lib/derangement";

function check(perm: number[], n: number) {
  expect(perm).toHaveLength(n);
  expect([...perm].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
  perm.forEach((v, i) => expect(v).not.toBe(i));
}

describe("randomDerangement", () => {
  it.each([2, 3, 20, 100])("N=%i: перестановка без неподвижных точек", (n) => {
    for (let k = 0; k < 200; k++) check(randomDerangement(n), n);
  });

  it("N=2 всегда меняет местами", () => {
    expect(randomDerangement(2)).toEqual([1, 0]);
  });

  it("N=3 выдаёт оба возможных цикла", () => {
    const seen = new Set<string>();
    for (let k = 0; k < 200; k++) seen.add(randomDerangement(3).join(","));
    expect(seen).toEqual(new Set(["1,2,0", "2,0,1"]));
  });

  it("бросает ошибку при N<2", () => {
    expect(() => randomDerangement(1)).toThrow();
    expect(() => randomDerangement(0)).toThrow();
    expect(() => randomDerangement(-3)).toThrow();
    expect(() => randomDerangement(2.5)).toThrow();
  });

  it("drawPairs: каждый дарит ровно одному и получает ровно от одного", () => {
    const people = Array.from({ length: 15 }, (_, i) => `u${i}`);
    const pairs = drawPairs(people);
    expect(new Set(pairs.map((p) => p.giver)).size).toBe(15);
    expect(new Set(pairs.map((p) => p.receiver)).size).toBe(15);
    pairs.forEach((p) => expect(p.giver).not.toBe(p.receiver));
  });
});
