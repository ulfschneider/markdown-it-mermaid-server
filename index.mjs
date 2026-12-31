import chalk from "chalk";
import mermaid from "mermaid";

const PLUGIN_NAME = "markdown-it-mermaid-server";

const DEFAULT_SETTINGS = {
  downloadPng: false,
  throwOnError: false,
  useCache: true,
  verbose: false,
};

// only needed as long as mermaid was run in a browser, in a separate process
const OBSOLETE_SETTINGS = ["workingFolder", "clearWorkingFolder"];

// mermaid has no API to list its themes and layouts.
// Names that are unknown to the installed mermaid version do no harm.
const THEMES = [
  "default",
  "dark",
  "base",
  "forest",
  "neutral",
  "classic",
  "classic-dark",
  "neo",
  "neo-dark",
  "redux",
  "redux-dark",
  "redux-color",
  "redux-dark-color",
];
const LAYOUTS = ["dagre", "swimlane", "tidy-tree", "cose-bilkent"];

// Crockford´s Base32 has no i, l, o and u, to avoid mix-ups with 1, 0 and v
const BASE32 = "0123456789abcdefghjkmnpqrstvwxyz";
const ID_LENGTH = 6;

// Hidden, because it does nothing without download.js, which makes it visible.
// The label is a file type and not a word, to be understood in every language.
const DOWNLOAD_BUTTON =
  '<div class="mermaid-download" hidden><button type="button">' +
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg> PNG</button></div>';

function log(message) {
  console.log(chalk.white.bold(`[${PLUGIN_NAME}]`), message);
}

/**
 * markdown-it is synchronous, and mermaid can only render synchronously what has
 * been loaded before. Therefore everything is loaded once, when importing the plugin.
 */
async function preloadMermaid() {
  if (
    typeof mermaid.renderSync !== "function" ||
    typeof mermaid.preload !== "function"
  ) {
    throw new Error(
      `${PLUGIN_NAME} requires mermaid version 13 or later. Please run: npm install mermaid@latest`,
    );
  }

  const types = mermaid.getRegisteredDiagramsMetadata().map(({ id }) => id);

  // Load one by one, because a single failure (some of the registered types are
  // internal and can´t be loaded) must not prevent the others from being loaded.
  // Whatever is missing will be reported by mermaid when rendering a chart that needs it.
  await Promise.allSettled([
    ...types.map((type) => mermaid.preload({ types: [type] })),
    ...THEMES.map((theme) => mermaid.preload({ themes: [theme] })),
    ...LAYOUTS.map((layout) => mermaid.preload({ layouts: [layout] })),
  ]);
}

await preloadMermaid();

function removeSurroundingQuotes(value) {
  return value.length > 1 && value.startsWith('"') && value.endsWith('"')
    ? value.slice(1, -1)
    : value;
}

function removeEmptyLines(value) {
  return value.replace(/\r/g, "").replace(/\n\s*\n/g, "\n");
}

/**
 * In sequence diagrams, alt is also a mermaid keyword that opens a block, like
 * loop or opt. Every block is closed by an end. Therefore, if there is an end for
 * every block, all the alt lines belong to mermaid and none of them is an alt text.
 */
function isAltPartOfMermaidSyntax(source) {
  if (!/^[ \t]*sequenceDiagram\b/im.test(source)) {
    return false;
  }
  const blocks =
    source.match(
      /^[ \t]*(alt|opt|loop|par|par_over|critical|break|rect|box)\b/gim,
    ) ?? [];
  const ends = source.match(/^[ \t]*end[ \t]*;?[ \t]*\r?$/gim) ?? [];
  return blocks.length <= ends.length;
}

/**
 * Extract the information that is not part of the mermaid syntax (figcaption and alt)
 * @param {String} source The content of the fenced code block
 * @returns {{definition: String, figcaption: String|undefined, alt: String|undefined}}
 */
function parseSource(source) {
  let definition = source;

  const extract = (keyword) => {
    let value;
    definition = definition.replace(
      new RegExp(`^[ \\t]*${keyword}[ \\t]+(.*)$`, "im"),
      (_, text) => {
        value = removeSurroundingQuotes(text.trim());
        return "";
      },
    );
    return value;
  };

  const figcaption = extract("figcaption");
  const alt = isAltPartOfMermaidSyntax(definition) ? undefined : extract("alt");

  return { definition, figcaption, alt };
}

/**
 * Calculate a short id from the chart definition. The same definition always gets the
 * same id, to have reproducible builds. The id has to be unique only within a page.
 */
function createId(source) {
  // FNV-1a hash, because node:crypto is not available in browsers
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    hash = Math.imul(hash ^ source.charCodeAt(i), 0x01000193);
  }
  let id = "";
  for (let i = 0; i < ID_LENGTH; i++) {
    id += BASE32[(hash >>> (i * 5)) & 31];
  }
  return `mermaid-${id}`;
}

/**
 * Add the alt text and the aspect ratio to the root element of the SVG
 */
function decorateSvg({ svg, width, height }, alt, escapeHtml) {
  return svg.replace(/^\s*<svg\b[^>]*>/, (root) => {
    let attributes = "";
    if (alt) {
      attributes += ` aria-label="${escapeHtml(alt)}"`;
    }
    if (width > 0 && height > 0) {
      const aspectRatio = `aspect-ratio:${width}/${height};`;
      attributes += ` data-aspect-ratio="${width / height}"`;
      if (/\sstyle="/.test(root)) {
        root = root.replace(/\sstyle="/, (style) => style + aspectRatio);
      } else {
        attributes += ` style="${aspectRatio}"`;
      }
    }
    return root.replace("<svg", () => `<svg${attributes}`);
  });
}

/**
 * A plugin to transform mermaid chart definitions
 * into SVG charts during the markdown-it transformation.
 *
 * @param {Object} md The markdown instance
 * @param {Object} options The settings of the plugin, optional
 * @param {Boolean} options.throwOnError A value of true means errors are not caught and instead thrown.
 *   A value of false will log errors and output the chart definition instead of the chart. Default is false.
 * @param {Boolean} options.verbose When true, logging is detailed. Default is false.
 * @param {Boolean} options.useCache A value of true will render charts with an identical
 *   definition only once. Default is true.
 * @param {Boolean} options.downloadPng A value of true will add a button to every chart, to download
 *   it as PNG. The page has to load download.js for this. Default is false.
 */
export default function MermaidServerPlugin(md, options) {
  const settings = { ...DEFAULT_SETTINGS, ...options };
  const { escapeHtml } = md.utils;
  const cache = new Map();

  for (const name of OBSOLETE_SETTINGS) {
    if (name in settings) {
      log(chalk.yellow(`The option ${name} is obsolete and can be removed`));
      delete settings[name];
    }
  }
  if (settings.verbose) {
    log(JSON.stringify(settings, null, "  "));
  }

  function renderFigure(source) {
    const { definition, figcaption, alt } = parseSource(source);

    const id = createId(source);

    const result = mermaid.renderSync(definition, { id });
    for (const warning of result.warnings ?? []) {
      log(chalk.yellow(`${warning.message}\n${source}`));
    }
    if (settings.verbose) {
      log(`Rendered ${result.diagramType} ${id}`);
    }

    const svg = decorateSvg(result, alt, escapeHtml);
    const button = settings.downloadPng ? DOWNLOAD_BUTTON : "";
    return removeEmptyLines(
      `<figure class="mermaid">${svg}${button}${figcaption ? `<figcaption>${figcaption}</figcaption>` : ""}</figure>`,
    );
  }

  function renderChart(source) {
    if (settings.useCache && cache.has(source)) {
      return cache.get(source);
    }
    try {
      const figure = renderFigure(source);
      if (settings.useCache) {
        cache.set(source, figure);
      }
      return figure;
    } catch (err) {
      log(chalk.red(`Failure rendering\n${source}\n${err.message}`));
      if (settings.throwOnError) {
        throw err;
      }
      return removeEmptyLines(`<pre>${escapeHtml(source)}</pre>`);
    }
  }

  const origFenceRule = md.renderer.rules.fence.bind(md.renderer.rules);
  md.renderer.rules.fence = (tokens, idx, options, env, slf) => {
    const token = tokens[idx];
    if (token.info.trim().toLowerCase() === "mermaid") {
      return renderChart(token.content);
    }
    return origFenceRule(tokens, idx, options, env, slf);
  };
}
