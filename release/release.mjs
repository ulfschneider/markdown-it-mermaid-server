// Publishes a version of the plugin. Run it in the folder of the repository:
//
//   npm run release minor   makes the unreleased changes a new version (or major, patch)
//   npm run release         publishes the newest version of the changelog, if it has no tag yet
//
// It pushes your commits and a tag. GitHub then publishes to npm and creates the release.
// See RELEASING.md.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { pathToFileURL } from "node:url";
import {
  nextVersion,
  parseChangelog,
  releaseChangelog,
} from "./changelog.mjs";

const NAME = "markdown-it-mermaid-server";
const BRANCH = "main";
const CHANGELOG = "CHANGELOG.md";
const PACKAGE = "package.json";
const LOCK = "package-lock.json";
const ACTIONS_PAGE = `https://github.com/ulfschneider/${NAME}/actions`;

/**
 * @param {String[]} args Empty, or one of major, minor and patch
 * @param {Object} context
 * @param {String} context.folder The repository
 * @param {String} context.today The date of the version, like 2026-12-30
 * @param {Function} context.test Runs the tests, and throws if they fail
 * @param {Function} context.ask Shows a question and gives the answer
 * @param {Function} context.log Shows a message
 */
export async function release(args, { folder, today, test, ask, log }) {
  if (args.length > 1) {
    throw new Error("use only one of major, minor and patch");
  }
  const step = args[0];

  const file = (name) => path.join(folder, name);
  const read = (name) => fs.readFileSync(file(name), "utf8");
  const git = (...gitArgs) => {
    try {
      return execFileSync("git", gitArgs, {
        cwd: folder,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    } catch (err) {
      throw new Error(`git ${gitArgs[0]}: ${err.stderr?.trim() || err.message}`);
    }
  };
  const hasTag = (number) => git("tag", "--list", `v${number}`) !== "";

  // makes sure that everything is committed, and gives the commits
  // that are not on GitHub yet, one per line
  const checkRepository = () => {
    const branch = git("branch", "--show-current");
    if (branch !== BRANCH) {
      throw new Error(`you are on the branch "${branch}" instead of ${BRANCH}`);
    }
    const changes = git("status", "--porcelain");
    if (changes) {
      throw new Error(`there are uncommitted changes:\n${changes}`);
    }
    git("fetch", "--quiet", "--tags", "origin", BRANCH);
    const missing = git("log", "--format=%h %s", "HEAD..FETCH_HEAD");
    if (missing) {
      throw new Error(
        `GitHub has commits that are not here, pull first:\n${missing}`,
      );
    }
    return git("log", "--format=%h %s", "FETCH_HEAD..HEAD");
  };

  const chooseVersion = ({ unreleased, newest, previous }) => {
    // versions up to 0.9.2 have no tag, the changelog links to their commits instead
    const released =
      hasTag(newest.number) || previous !== `v${newest.number}`;
    if (!released) {
      if (unreleased) {
        throw new Error(
          `version ${newest.number} has no tag yet, move the unreleased changes there`,
        );
      }
      if (step) {
        throw new Error(
          `version ${newest.number} has no tag yet, publish it first, without ${step}`,
        );
      }
      return newest;
    }
    if (!unreleased) {
      throw new Error(
        `version ${newest.number} is released, and there are no unreleased changes`,
      );
    }
    if (!step) {
      throw new Error(
        "there are unreleased changes, add major, minor or patch to the command",
      );
    }
    const number = nextVersion(newest.number, step);
    if (hasTag(number)) {
      throw new Error(
        `the tag v${number} exists already, but the changelog does not have this version`,
      );
    }
    return { number, notes: unreleased };
  };

  const unpushed = checkRepository();
  const changelog = read(CHANGELOG);
  const parsed = parseChangelog(changelog);
  const { number, notes } = chooseVersion(parsed);
  const pkg = JSON.parse(read(PACKAGE));
  if (pkg.version !== parsed.newest.number) {
    throw new Error(
      `${PACKAGE} has the version ${pkg.version} instead of ${parsed.newest.number}`,
    );
  }

  log("Running the tests …");
  test();

  log(`\n${NAME} ${number}\n\n${notes}\n`);
  if (unpushed) {
    log(
      `These commits are not on GitHub yet and will be pushed, too:\n${unpushed}\n`,
    );
  }
  const answer = await ask("Publish this version on npm and GitHub? (yes/no) ");
  if (answer.trim() !== "yes") {
    throw new Error("you did not answer yes, nothing is changed");
  }

  // again, because there can be changes while the tests run and the question waits
  if (checkRepository() !== unpushed) {
    throw new Error(
      "the commits have changed since the tests started, run the command again",
    );
  }

  if (step) {
    const writeJson = (name, content) =>
      fs.writeFileSync(file(name), `${JSON.stringify(content, null, 2)}\n`);
    const lock = JSON.parse(read(LOCK));
    pkg.version = number;
    lock.version = number;
    lock.packages[""].version = number;
    fs.writeFileSync(
      file(CHANGELOG),
      releaseChangelog(changelog, number, today),
    );
    writeJson(PACKAGE, pkg);
    writeJson(LOCK, lock);
    git(
      "commit",
      "--quiet",
      `--message=Release ${number}`,
      "--",
      CHANGELOG,
      PACKAGE,
      LOCK,
    );
  }

  const tag = `v${number}`;
  // verbatim, because git removes lines starting with # otherwise
  git(
    "tag",
    "--annotate",
    "--cleanup=verbatim",
    `--message=${NAME} ${number}\n\n${notes}\n`,
    tag,
  );
  const push = ["push", "--quiet", "--atomic", "origin", BRANCH, tag];
  try {
    git(...push);
  } catch (err) {
    throw new Error(
      `${err.message}\nThe version is only on your computer. To publish it, run: git ${push.join(" ")}`,
    );
  }
  log(
    `\n${tag} is on GitHub, which publishes it to npm now. See ${ACTIONS_PAGE}`,
  );
}

function runTests() {
  const { status } = spawnSync("npm", ["test"], {
    stdio: ["ignore", "inherit", "inherit"],
  });
  if (status !== 0) {
    throw new Error("the tests failed");
  }
}

async function askInTerminal(question) {
  const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    // without an answer, for example with ctrl-d, it is a no
    return await Promise.race([
      terminal.question(question),
      new Promise((resolve) => terminal.once("close", () => resolve(""))),
    ]);
  } finally {
    terminal.close();
  }
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const now = new Date();
  const twoDigits = (value) => String(value).padStart(2, "0");
  try {
    await release(process.argv.slice(2), {
      folder: process.cwd(),
      today: `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`,
      test: runTests,
      ask: askInTerminal,
      log: console.log,
    });
  } catch (err) {
    console.error("Not released:", err.message);
    process.exitCode = 1;
  }
}
