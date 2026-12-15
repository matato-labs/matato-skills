import { Type } from "typebox";

export const label = Type.String({ pattern: "\\S" });
export const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

export const review = { note: label, source: label, evidence: label };

export function renderFilters(
  labels: Record<string, string>,
  groups: Array<string>,
) {
  return Object.entries(labels)
    .map(([key, title]) => {
      const count =
        key === "all"
          ? groups.length
          : groups.filter((group) => group === key).length;
      if (!count) return "";
      return `<button value="${key}" aria-pressed="${key === "all"}">${title} <b>${count}</b></button>`;
    })
    .join("");
}
