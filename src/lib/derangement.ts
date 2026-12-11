import { randomInt } from "node:crypto";

/**
 * Возвращает случайное «беспорядочное» перестановку (derangement) длины n:
 * result[i] — индекс получателя для участника i, при этом result[i] !== i.
 *
 * Используется перемешивание Фишера–Йетса с криптостойким ГСЧ и отбраковкой
 * перестановок с неподвижными точками. Это даёт равномерное распределение
 * среди всех derangement'ов (в среднем ≈ e ≈ 2.72 попытки).
 */
export function randomDerangement(n: number, rand: (max: number) => number = (max) => randomInt(max)): number[] {
  if (!Number.isInteger(n) || n < 2) {
    throw new Error("Для жеребьёвки нужно минимум 2 участника");
  }
  for (let attempt = 0; attempt < 10_000; attempt++) {
    const perm = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = rand(i + 1);
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    if (perm.every((v, i) => v !== i)) return perm;
  }
  throw new Error("Не удалось построить распределение");
}

/** Сопоставляет участников по derangement: [{ giver, receiver }]. */
export function drawPairs<T>(people: T[]): { giver: T; receiver: T }[] {
  const perm = randomDerangement(people.length);
  return people.map((giver, i) => ({ giver, receiver: people[perm[i]] }));
}
