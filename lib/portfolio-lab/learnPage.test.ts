// Run with:  npx vitest run lib/portfolio-lab/learnPage.test.ts
// (run it from the project root: it reads the source files)

import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { getTopic } from "./learn";

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

describe("the Learn page", () => {
  it("exists, shows the guides, and has the disclaimer and a way back", () => {
    const file = "app/portfolio-lab/learn/page.tsx";
    assert.ok(existsSync(path.join(root, file)), `${file} is missing`);

    const page = read(file);
    assert.match(page, /<LearnSection\b/);
    assert.match(page, /<Disclaimer \/>/);
    assert.match(page, /Back to Portfolio Lab/);
    assert.match(page, /href="\/portfolio-lab"/);
  });
});

describe("the Portfolio Lab page", () => {
  const page = read("app/portfolio-lab/page.tsx");

  it("no longer carries the guides, and links to the Learn page", () => {
    assert.doesNotMatch(page, /<LearnSection\b/);
    assert.match(page, /href="\/portfolio-lab\/learn"/);
  });

  it("still shows the disclaimer", () => {
    assert.ok(page.includes("<Disclaimer />"));
  });
});

describe("links from Portfolio Lab to the guides", () => {
  const source = read("components/portfolio-lab/PortfolioLab.tsx");
  const lists = [...source.matchAll(/<LearnMore\s+topicIds=\{\[([^\]]*)\]\}/g)];

  it("each of the four tabs has a row of links", () => {
    assert.equal(lists.length, 4);
  });

  it("every link points at a guide that exists", () => {
    for (const match of lists) {
      const ids = [...match[1].matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
      assert.ok(ids.length >= 2, match[1]);

      for (const id of ids) assert.ok(getTopic(id), `no guide called ${id}`);
    }
  });
});

describe("links from the guides to the tools", () => {
  const section = read("components/portfolio-lab/LearnSection.tsx");

  it("tool links go to the Portfolio Lab page, not to a bare #anchor", () => {
    // A bare "#portfolio-builder" would point at nothing on the Learn page.
    assert.doesNotMatch(section, /href=\{LEARN_ANCHORS/);
    assert.match(section, /\/portfolio-lab\$\{LEARN_ANCHORS/);
  });

  it("a link ending in #learn-<guide> opens that guide", () => {
    assert.match(section, /#learn-/);
    assert.match(section, /hashchange/);
  });
});