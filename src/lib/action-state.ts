export type ActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  /** произвольные данные для клиента (например, шаг формы входа) */
  data?: Record<string, string | boolean | number | null>;
} | null;

export const fail = (error: string): ActionState => ({ ok: false, error });
export const done = (message?: string, data?: NonNullable<ActionState>["data"]): ActionState => ({ ok: true, message, data });

export function str(fd: FormData, key: string, max = 1000): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
