// The tests use a temporary repository, and publish nothing
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { nextVersion, parseChangelog } from "./changelog.mjs";
import { release } from "./release.mjs";

const COMPARE = "https://github.com/x/y/compare/";
const changelog = ({ unreleased = "", previous = "v1.2.0" } = {}) =>
  `# Changelog

## [Unreleased]
${unreleased && `\n${unreleased}\n`}
## [1.2.0] - 2026-01-02

### Added

- something old

## [1.1.0] - 2026-01-01

[unreleased]: ${COMPARE}${previous}...HEAD
[1.2.0]: ${COMPARE}v1.1.0...v1.2.0
`;
const CHANGES = "### Fixed\n\n- something new";

function setup(t, { tags = ["v1.2.0"], ...options } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "release-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const folder = path.join(root, "work");
  const remote = path.join(root, "remote.git");
  const run = (cwd, ...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  const git = (...args) => run(folder, ...args);
  const write = (name, text) =>
    fs.writeFileSync(path.join(folder, name), text);

  run(root, "init", "--quiet", "--bare", "--initial-branch=main", remote);
  run(root, "init", "--quiet", "--initial-branch=main", folder);
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "tag.gpgsign", "false");
  git("remote", "add", "origin", remote);
  write("CHANGELOG.md", changelog(options));
  write("package.json", JSON.stringify({ name: "x", version: "1.2.0" }));
  write(
    "package-lock.json",
    JSON.stringify({ version: "1.2.0", packages: { "": { version: "1.2.0" } } }),
  );
  git("add", ".");
  git("commit", "--quiet", "--message=First");
  for (const tag of tags) {
    git("tag", tag);
  }
  git("push", "--quiet", "origin", "main", ...tags);

  const output = [];
  return {
    folder,
    remote,
    git,
    write,
    output,
    read: (name) => fs.readFileSync(path.join(folder, name), "utf8"),
    onRemote: (...args) => run(remote, ...args),
    release: (args, context) =>
      release(args, {
        folder,
        today: "2026-02-03",
        test: () => {},
        ask: async () => "yes",
        log: (line) => output.push(line),
        ...context,
      }),
  };
}

test("makes the unreleased changes a version", async (t) => {
  const repo = setup(t, { unreleased: CHANGES });
  await repo.release(["minor"]);

  const text = repo.read("CHANGELOG.md");
  assert.ok(
    text.includes(`## [Unreleased]\n\n## [1.3.0] - 2026-02-03\n\n${CHANGES}`),
  );
  assert.ok(
    text.includes(
      `[unreleased]: ${COMPARE}v1.3.0...HEAD\n[1.3.0]: ${COMPARE}v1.2.0...v1.3.0\n[1.2.0]: `,
    ),
  );
  assert.equal(JSON.parse(repo.read("package.json")).version, "1.3.0");
  const lock = JSON.parse(repo.read("package-lock.json"));
  assert.equal(lock.version, "1.3.0");
  assert.equal(lock.packages[""].version, "1.3.0");

  assert.equal(repo.git("status", "--porcelain"), "");
  assert.equal(repo.onRemote("log", "-1", "--format=%s", "main"), "Release 1.3.0");
  assert.equal(
    repo.onRemote("rev-parse", "v1.3.0^{commit}"),
    repo.onRemote("rev-parse", "main"),
  );
  assert.equal(
    repo.onRemote("tag", "--list", "--format=%(contents:body)", "v1.3.0"),
    CHANGES,
  );
});

test("counts up the version", () => {
  assert.equal(nextVersion("1.2.3", "major"), "2.0.0");
  assert.equal(nextVersion("1.2.3", "minor"), "1.3.0");
  assert.equal(nextVersion("1.2.3", "patch"), "1.2.4");
  assert.throws(() => nextVersion("1.2.3", "huge"), /not major, minor or patch/);
});

test("releases after a version from the time before tags", async (t) => {
  const repo = setup(t, { unreleased: CHANGES, tags: [], previous: "abc1234" });
  await repo.release(["major"]);
  assert.ok(
    repo
      .read("CHANGELOG.md")
      .includes(`[2.0.0]: ${COMPARE}abc1234...v2.0.0`),
  );
  assert.equal(repo.onRemote("tag"), "v2.0.0");
});

test("publishes the newest version when it has no tag", async (t) => {
  const repo = setup(t, { tags: [] });
  const before = repo.git("rev-parse", "HEAD");
  await repo.release([]);
  assert.equal(repo.onRemote("rev-parse", "v1.2.0^{commit}"), before);
});

test("changes nothing without a yes, or when the tests fail", async (t) => {
  const repo = setup(t, { unreleased: CHANGES });
  const before = repo.git("rev-parse", "HEAD");
  await assert.rejects(
    repo.release(["patch"], { ask: async () => "y" }),
    /did not answer yes/,
  );
  await assert.rejects(
    repo.release(["patch"], {
      test: () => {
        throw new Error("the tests failed");
      },
    }),
    /tests failed/,
  );
  assert.equal(repo.git("rev-parse", "HEAD"), before);
  assert.equal(repo.git("status", "--porcelain"), "");
  assert.equal(repo.git("tag"), "v1.2.0");
});

test("stops when the repository is not ready", async (t) => {
  await t.test("uncommitted changes", async (t) => {
    const repo = setup(t, { unreleased: CHANGES });
    repo.write("new.txt", "x");
    await assert.rejects(repo.release(["patch"]), /uncommitted changes/);
  });
  await t.test("another branch", async (t) => {
    const repo = setup(t, { unreleased: CHANGES });
    repo.git("switch", "--quiet", "--create", "other");
    await assert.rejects(repo.release(["patch"]), /branch "other"/);
  });
  await t.test("missing commits", async (t) => {
    const repo = setup(t, { unreleased: CHANGES });
    repo.git("commit", "--quiet", "--allow-empty", "--message=Elsewhere");
    repo.git("push", "--quiet", "origin", "main");
    repo.git("reset", "--quiet", "--hard", "HEAD~1");
    await assert.rejects(repo.release(["patch"]), /pull first:\n.*Elsewhere/);
  });
  await t.test("another version in package.json", async (t) => {
    const repo = setup(t, { unreleased: CHANGES });
    repo.write("package.json", '{"version":"1.1.0"}');
    repo.git("commit", "--quiet", "--all", "--message=Edit");
    await assert.rejects(repo.release(["patch"]), /1\.1\.0 instead of 1\.2\.0/);
  });
});

test("stops when something changes while the question waits", async (t) => {
  const repo = setup(t, { unreleased: CHANGES });
  await assert.rejects(
    repo.release(["patch"], {
      ask: async () => {
        repo.git("commit", "--quiet", "--allow-empty", "--message=Late");
        return "yes";
      },
    }),
    /commits have changed/,
  );
  assert.equal(repo.git("tag"), "v1.2.0");
});

test("shows and pushes the commits that are only here", async (t) => {
  const repo = setup(t, { unreleased: CHANGES });
  repo.git("commit", "--quiet", "--allow-empty", "--message=Waiting");
  await repo.release(["patch"]);
  assert.match(repo.output.join("\n"), /will be pushed, too:\n.* Waiting/);
  assert.match(repo.onRemote("log", "--format=%s", "main"), /Waiting/);
});

test("stops when the version is unclear", async (t) => {
  const cases = [
    [{ unreleased: CHANGES }, [], /add major, minor or patch/],
    [{ unreleased: CHANGES }, ["huge"], /not major, minor or patch/],
    [{ unreleased: CHANGES }, ["minor", "patch"], /only one of/],
    [{}, ["patch"], /no unreleased changes/],
    [{ tags: [] }, ["patch"], /publish it first/],
    [{ tags: [], unreleased: CHANGES }, ["patch"], /move the unreleased/],
    [
      { tags: ["v1.2.0", "v1.2.1"], unreleased: CHANGES },
      ["patch"],
      /tag v1\.2\.1 exists already/,
    ],
  ];
  for (const [options, args, message] of cases) {
    await assert.rejects(setup(t, options).release(args), message);
  }
});

test("tells how to continue when the push fails", async (t) => {
  const repo = setup(t, { unreleased: CHANGES });
  const hook = path.join(repo.remote, "hooks", "pre-receive");
  fs.mkdirSync(path.dirname(hook), { recursive: true });
  fs.writeFileSync(hook, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  await assert.rejects(
    repo.release(["patch"]),
    /run: git push --quiet --atomic origin main v1\.2\.1/,
  );
});

test("the changelog of the plugin is valid", () => {
  const read = (name) =>
    fs.readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
  const text = read("CHANGELOG.md");
  const { version } = JSON.parse(read("package.json"));
  assert.equal(parseChangelog(text).newest.number, version);
  for (const [, number] of text.matchAll(/^## \[(\d.*?)\]/gm)) {
    assert.ok(text.includes(`\n[${number}]: https://`), `link of ${number}`);
  }
});
