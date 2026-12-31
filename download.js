// Makes the download buttons of markdown-it-mermaid-server work, see the option downloadPng.
// Runs in the browser. Load it as a script, or import it when you use a bundler.
(() => {
  // nothing to do when a bundler or static site generator runs this on the server
  if (typeof document === "undefined") {
    return;
  }

  const DOWNLOAD_SELECTOR = ".mermaid-download";

  // twice the size of the chart, to be sharp on high-resolution screens
  const SCALE = 2;
  // not every browser can create larger images, Safari on iOS has the lowest limit
  const MAX_PIXELS = 4096 * 4096;
  const MAX_SIDE = 16384;

  const MAX_NAME_LENGTH = 80;

  /**
   * The PNG is made for a white background, also when the page is shown in dark mode.
   * The copy is separated from the page, and therefore has the colors of the Mermaid theme,
   * without the CSS of the page. Only the theme "auto" has its own rules for dark mode.
   */
  function copyForWhiteBackground(chart) {
    const copy = chart.cloneNode(true);
    for (const style of copy.querySelectorAll("style")) {
      style.textContent = style.textContent.replace(
        /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/g,
        "not all",
      );
    }
    return copy;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(
          new Error(
            "The chart can´t be loaded as an image. If the page has a Content Security Policy, img-src must allow data:",
          ),
        );
      image.src = src;
    });
  }

  async function createPng(chart) {
    const { width, height } = chart.viewBox.baseVal;
    const scale = Math.min(
      SCALE,
      Math.sqrt(MAX_PIXELS / (width * height)),
      MAX_SIDE / Math.max(width, height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);

    const copy = copyForWhiteBackground(chart);
    copy.setAttribute("width", canvas.width);
    copy.setAttribute("height", canvas.height);
    copy.style.maxWidth = "none";

    const svg = new XMLSerializer().serializeToString(copy);
    const image = await loadImage(
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    );
    canvas
      .getContext("2d")
      .drawImage(image, 0, 0, canvas.width, canvas.height);

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) =>
        blob ? resolve(blob) : reject(new Error("The PNG can´t be created")),
      );
    });
  }

  /**
   * Lowercase, with single underscores instead of spaces and punctuation,
   * because a double click selects a name with underscores as a whole.
   * Letters of all languages are kept.
   */
  function toFileName(text) {
    const name = text
      .normalize("NFC")
      .toLowerCase()
      .replace(/['´`’]/g, "")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, "_")
      .replace(/^_/, "");
    return [...name].slice(0, MAX_NAME_LENGTH).join("").replace(/_$/, "");
  }

  /**
   * Visitors know the caption and the title of the page, but not the id
   */
  function createName(figure, chart) {
    const caption = figure.querySelector("figcaption")?.textContent ?? "";
    return (
      toFileName(caption) ||
      toFileName(document.title) ||
      chart.id.replace(/^mermaid-/, "")
    );
  }

  function save(blob, name) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    // some browsers read the file only after the click
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }

  function showButtons() {
    for (const wrapper of document.querySelectorAll(
      `${DOWNLOAD_SELECTOR}[hidden]`,
    )) {
      wrapper.hidden = false;
    }
  }

  document.addEventListener("click", async (event) => {
    const button = event.target.closest(`${DOWNLOAD_SELECTOR} button`);
    if (!button) {
      return;
    }
    // the chart is the first SVG of the figure, the second one is the icon of the button
    const figure = button.closest("figure");
    const chart = figure.querySelector("svg");
    try {
      save(await createPng(chart), `${createName(figure, chart)}.png`);
    } catch (err) {
      console.error("[markdown-it-mermaid-server]", err);
    }
  });

  showButtons();
  // charts can be added later, for example by a live preview
  new MutationObserver(showButtons).observe(document, {
    childList: true,
    subtree: true,
  });
})();
