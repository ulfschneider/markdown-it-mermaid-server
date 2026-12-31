import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import markdownIt from "markdown-it";
import mermaid from "mermaid";
import plugin from "../index.mjs";

const fence = (source, info = "mermaid") =>
  `\`\`\`${info}\n${source}\n\`\`\`\n\n`;
const render = (markdown, options) =>
  markdownIt().use(plugin, options).render(markdown);
const count = (html, text) => html.split(text).length - 1;

function captureLog(t) {
  const lines = [];
  t.mock.method(console, "log", (...args) => lines.push(args.join(" ")));
  return lines;
}

const CHARTS = {
  flowchart: 'flowchart LR\nA(["Start"]) --> B{"Decision"}',
  sequence: "sequenceDiagram\nA->>B: hi",
  class: "classDiagram\nA <|-- B",
  state: "stateDiagram-v2\n[*] --> S",
  er: "erDiagram\nA ||--o{ B : has",
  gantt: "gantt\ndateFormat YYYY-MM-DD\nsection S\nT :a1, 2026-01-01, 3d",
  pie: 'pie\n"a": 1\n"b": 2',
  git: "gitGraph\ncommit\nbranch x\ncommit",
  mindmap: "mindmap\n root\n  a\n  b",
  timeline: "timeline\n 2020 : a",
  sankey: "sankey-beta\nA,B,10",
  xychart: "xychart-beta\nx-axis [a, b]\nbar [1, 2]",
  radar: 'radar-beta\naxis a["A"], b["B"], c["C"]\ncurve x{1,2,3}\nmax 5',
};

for (const [name, source] of Object.entries(CHARTS)) {
  test(`renders ${name}`, () => {
    const html = render(fence(source), { throwOnError: true });
    assert.match(html, /^<figure class="mermaid"><svg [^]*<\/svg><\/figure>$/);
    assert.doesNotMatch(html, /<(html|head|body)\b/);
    assert.match(html, /<svg[^>]* data-aspect-ratio="[\d.]+"/);
    assert.match(html, /<svg[^>]* style="aspect-ratio:[\d.]+\/[\d.]+;/);
    assert.equal(count(html.match(/<svg[^>]*>/)[0], ' style="'), 1);
  });
}

for (const theme of ["dark", "forest", "neutral", "base"]) {
  test(`renders theme ${theme}`, (t) => {
    const log = captureLog(t);
    render(fence(`%%{init:{"theme":"${theme}"}}%%\n${CHARTS.flowchart}`), {
      throwOnError: true,
    });
    assert.deepEqual(log, []);
  });
}

test("a broken chart does not affect the other charts", (t) => {
  const log = captureLog(t);
  const html = render(
    fence("flowchart LR\nG1-->G2") +
      fence("flowchart LR\nA[[[<b>broken") +
      fence("flowchart LR\nH1-->H2"),
  );
  assert.equal(count(html, "<figure"), 2);
  assert.equal(count(html, "<pre>"), 1);
  assert.match(html, /A\[\[\[&lt;b&gt;broken/);
  assert.match(log.join("\n"), /line 2/);
});

test("throwOnError throws", (t) => {
  captureLog(t);
  assert.throws(() =>
    render(fence("flowchart LR\nA[[[broken"), { throwOnError: true }),
  );
});

test("figcaption and alt", () => {
  const html = render(
    fence(
      'flowchart LR\nfigcaption "a <code>quoted</code> caption"\nalt from "A" to <B> $&\nA-->B',
    ),
  );
  assert.ok(
    html.includes("<figcaption>a <code>quoted</code> caption</figcaption>"),
  );
  assert.ok(
    html.includes('aria-label="from &quot;A&quot; to &lt;B&gt; $&amp;"'),
  );
});

const ALT_BLOCK =
  "A->>B: hi\nalt is sick\nB->>A: bad\nelse is well\nB->>A: good\nend";

test("alt blocks in sequence diagrams are kept", () => {
  const html = render(fence(`sequenceDiagram\n${ALT_BLOCK}`), {
    throwOnError: true,
  });
  assert.match(html, /is sick/);
  assert.doesNotMatch(html, /aria-label="is sick"/);
});

test("alt text in sequence diagrams", () => {
  const simple = render(fence("sequenceDiagram\nalt the text\nA->>B: hi"));
  assert.match(simple, /aria-label="the text"/);

  const withBlock = render(
    fence(`sequenceDiagram\nalt the text\n${ALT_BLOCK}`),
    { throwOnError: true },
  );
  assert.match(withBlock, /aria-label="the text"/);
  assert.match(withBlock, /is sick/);
});

test("downloadPng adds a hidden button between the chart and the figcaption", () => {
  const html = render(
    fence(`${CHARTS.flowchart}\nfigcaption the caption`),
    { downloadPng: true },
  );
  assert.match(
    html,
    /<\/svg><div class="mermaid-download" hidden><button type="button"><svg [^>]*aria-hidden="true"[^]*<\/svg> PNG<\/button><\/div><figcaption>the caption<\/figcaption><\/figure>$/,
  );
  assert.equal(count(html, "<button"), 1);
});

test("without downloadPng there is no button", () => {
  const markdown = fence(CHARTS.flowchart);
  assert.doesNotMatch(render(markdown), /button|mermaid-download/);
  assert.equal(render(markdown, { downloadPng: false }), render(markdown));
});

test("a broken chart has no download button", (t) => {
  captureLog(t);
  const html = render(fence("flowchart LR\nA[[[broken"), { downloadPng: true });
  assert.match(html, /<pre>/);
  assert.doesNotMatch(html, /<button/);
});

test("ids are reproducible and different per chart", () => {
  const id = (source) => render(fence(source)).match(/ id="(mermaid-\w+)"/)[1];
  assert.equal(id(CHARTS.pie), id(CHARTS.pie));
  assert.notEqual(id(CHARTS.pie), id(CHARTS.flowchart));
});

test("ids are short and use the alphabet of Crockford´s Base32", () => {
  const ids = Array.from({ length: 500 }, (_, i) => {
    const html = render(fence(`pie\n"a": ${i + 1}\n"b": 2`));
    return html.match(/<svg[^>]* id="([^"]+)"/)[1];
  });
  for (const id of ids) {
    assert.match(id, /^mermaid-[0-9a-hjkmnp-tv-z]{6}$/);
  }
  assert.equal(new Set(ids).size, ids.length);
});

test("the plugin does not depend on Node.js modules, to run in browsers", () => {
  const source = readFileSync(new URL("../index.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /from "node:/);
});

test("the output is the same with and without cache", () => {
  const markdown = fence(CHARTS.pie).repeat(2);
  assert.equal(
    render(markdown, { useCache: true }),
    render(markdown, { useCache: false }),
  );
});

test("instances do not share their options", (t) => {
  captureLog(t);
  const broken = fence("flowchart LR\nA[[[broken");
  const strict = markdownIt().use(plugin, { throwOnError: true });
  const relaxed = markdownIt().use(plugin);
  assert.throws(() => strict.render(broken));
  assert.match(relaxed.render(broken), /<pre>/);
});

test("obsolete options are reported and ignored", (t) => {
  const log = captureLog(t);
  const html = render(fence(CHARTS.pie), { workingFolder: "x" });
  assert.match(html, /<svg/);
  assert.match(log.join("\n"), /workingFolder is obsolete/);
});

test("mermaid warnings are logged", (t) => {
  const log = captureLog(t);
  render(fence('flowchart LR\nA["$$x^2$$"]-->B'));
  assert.match(log.join("\n"), /Math/);
});

test("uses the configuration of mermaid, for all charts or a single one", (t) => {
  t.after(() => mermaid.initialize({}));
  const withoutId = (html) => html.replace(/mermaid-\w{6}\b/g, "");
  const plain = render(fence(CHARTS.flowchart));
  const single = render(
    fence(`---\nconfig:\n  theme: forest\n---\n${CHARTS.flowchart}`),
  );
  mermaid.initialize({ theme: "forest" });
  const all = render(fence(CHARTS.flowchart));

  assert.notEqual(all, plain);
  assert.equal(withoutId(single), withoutId(all));
});

test("other code blocks stay untouched", () => {
  const markdown = fence("const a = 1", "js") + fence("plain", "");
  assert.equal(render(markdown), markdownIt().render(markdown));
});
