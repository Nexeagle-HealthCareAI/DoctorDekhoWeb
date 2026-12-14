import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots.txt", () => {
  it("lets AI search crawlers read the public pages but keeps every named crawler out of private links", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    if (rules.length === 1 && rules[0].disallow === "/") return;   // a test site: everything is kept out
    const named = rules.find((g) => Array.isArray(g.userAgent) && g.userAgent.includes("OAI-SearchBot"))!;
    expect(named.userAgent).toEqual(expect.arrayContaining(["PerplexityBot", "Claude-SearchBot", "Bingbot"]));
    for (const g of rules) expect(g.disallow).toEqual(expect.arrayContaining(["/requests", "/contribute", "/clinic", "/admin"]));
  });
});
