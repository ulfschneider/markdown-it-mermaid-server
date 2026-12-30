// Reads and changes a changelog in the format of https://keepachangelog.com/en/1.1.0/

const UNRELEASED = "## [Unreleased]";
const VERSION_HEADING = /^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/;
const UNRELEASED_LINK = /^\[unreleased\]: (.*\/compare\/)(.*)\.\.\.HEAD$/m;

/**
 * @param {String} text The changelog
 * @returns {{unreleased: String, newest: {number: String, notes: String}, previous: String}}
 *   The notes of the next version, the newest version, and the tag or commit of the newest version
 */
export function parseChangelog(text) {
  const link = text.match(UNRELEASED_LINK);
  if (!link) {
    throw new Error(
      "the changelog has no link like [unreleased]: https://github.com/…/compare/v1.2.0...HEAD",
    );
  }
  const body = text.slice(0, text.search(/^\[[^\]]+\]: /m));
  const headings = [...body.matchAll(/^## .*$/gm)];
  if (headings.length < 2 || headings[0][0] !== UNRELEASED) {
    throw new Error(
      `the changelog needs ${UNRELEASED} as the first heading, followed by at least one version`,
    );
  }
  const number = headings[1][0].match(VERSION_HEADING)?.[1];
  if (!number) {
    throw new Error(
      `"${headings[1][0]}" is not a heading like "## [1.2.0] - 2026-12-30"`,
    );
  }
  const notes = (index) =>
    body
      .slice(
        headings[index].index + headings[index][0].length,
        headings[index + 1]?.index,
      )
      .trim();

  return {
    unreleased: notes(0),
    newest: { number, notes: notes(1) },
    previous: link[2],
  };
}

/**
 * @param {String} number A version like 1.2.0
 * @param {String} step major, minor or patch
 * @returns {String} The version that follows
 */
export function nextVersion(number, step) {
  const [major, minor, patch] = number.split(".").map(Number);
  switch (step) {
    case "major":
      return `${major + 1}.0.0`;
    case "minor":
      return `${major}.${minor + 1}.0`;
    case "patch":
      return `${major}.${minor}.${patch + 1}`;
    default:
      throw new Error(`"${step}" is not major, minor or patch`);
  }
}

/**
 * @returns {String} The changelog with the unreleased changes as a version
 */
export function releaseChangelog(text, number, date) {
  return text
    .replace(UNRELEASED, () => `${UNRELEASED}\n\n## [${number}] - ${date}`)
    .replace(
      UNRELEASED_LINK,
      (_, compare, previous) =>
        `[unreleased]: ${compare}v${number}...HEAD\n[${number}]: ${compare}${previous}...v${number}`,
    );
}
