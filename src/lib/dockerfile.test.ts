import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// next start reads images.remotePatterns from next.config.mjs at run time. When the file was missing from the
// running image, every doctor's photo was refused on the live site while it worked everywhere else.
describe("the image the site runs from", () => {
  it("includes next.config.mjs", () => {
    const runner = readFileSync("Dockerfile", "utf8").split(/^FROM .* AS runner$/m)[1];
    expect(runner).toMatch(/^COPY --from=builder \/app\/next\.config\.mjs /m);
  });
});
