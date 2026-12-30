# Releasing

How to publish a new version of markdown-it-mermaid-server on npm and GitHub. This is for maintaining the plugin, you do not need it to use the plugin.

## In short

1. List your changes in the [changelog](CHANGELOG.md) under `Unreleased`.
2. Commit. You do not have to push.
3. Run one of these commands in the folder of the repository, and answer with `yes`:

```sh
npm run release patch   # 1.3.0 becomes 1.3.1
npm run release minor   # 1.3.0 becomes 1.4.0
npm run release major   # 1.3.0 becomes 2.0.0
```

The top of the changelog explains which one to use.

## Set up npm once

GitHub publishes to npm as a [trusted publisher](https://docs.npmjs.com/trusted-publishers), without a password or token. npm has to know about it:

Your npm account needs two-factor authentication for this. Turn it on at npmjs.com under _Account_, otherwise npm answers with the error `E403`.

1. Open the [settings of the package](https://www.npmjs.com/package/markdown-it-mermaid-server/access) on npmjs.com, and look for _Trusted publishing_.
2. Choose _GitHub Actions_, and fill in:
   - Organization or user: `ulfschneider`
   - Repository: `markdown-it-mermaid-server`
   - Workflow filename: `release.yml`
   - Environment name: leave it empty
   - Allowed actions: allow `npm publish`. It is not allowed by default
3. Publish a version within two days, otherwise the setting expires. If that happens, delete it and create it again.

Instead of steps 1 and 2, you can use the terminal:

```sh
npm login
npm trust github markdown-it-mermaid-server --file release.yml --repo ulfschneider/markdown-it-mermaid-server --allow-publish
```

npm does not check the values when you save them. A mistake shows up when publishing, usually as the error `ENEEDAUTH`.

## Write the changelog

The changelog follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Collect the changes under `Unreleased` while you work, in the groups `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, and `Security`. Leave out groups without changes:

```markdown
## [Unreleased]

### Fixed

- keep the last letter of a caption
```

Only list what users of the plugin notice, not changes of tests or tools. The entries become the text of the release on GitHub.

Do not add the version, its date, or its link, and do not change the version in `package.json`. The command does that.

## What the command does

1. It checks that you are on `main`, everything is committed, and GitHub has no commits that are missing on your computer.
2. It runs all tests.
3. It shows the new version with its changes, and the commits that are not on GitHub yet.
4. It asks whether to publish. With any answer other than `yes`, nothing is changed.
5. It makes the unreleased changes a version in the changelog, writes the number into `package.json` and `package-lock.json`, and commits the files.
6. It adds a tag like `v1.4.0`, which contains the changes.
7. It pushes all commits and the tag together.

The tag starts the [release workflow](.github/workflows/release.yml) on GitHub. It runs the tests again, publishes the package to npm, and creates the release with the changes from the tag.

## When something goes wrong

**The command stops before the question.** Nothing is changed. The message tells the reason.

**The push fails.** The version is committed and tagged, but only on your computer. The message has the git command to push it again.

**The workflow does not start.** Look for a problem with _Actions_ on the [status page of GitHub](https://www.githubstatus.com), and wait until it is solved. If there is still no run, start it by hand: open the [release workflow](https://github.com/ulfschneider/markdown-it-mermaid-server/actions/workflows/release.yml), click on _Run workflow_, keep the branch `main`, and enter the tag, like `v1.4.0`.

**The workflow fails on GitHub.** Look at the error on the [Actions page](https://github.com/ulfschneider/markdown-it-mermaid-server/actions). If it was a temporary problem, or the setting on npmjs.com was wrong, start the workflow again there. It does not publish to npm twice.

**The workflow itself, or a test, has a mistake.** Starting it again does not help, because it uses the files of the tag. As long as the version is not on npm, correct the mistake and commit. Then remove the tag and publish the version again, here for version 1.4.0:

```sh
git push origin --delete v1.4.0
git tag --delete v1.4.0
npm run release
```

Without `patch`, `minor`, or `major`, the command publishes the newest version of the changelog as it is.

**The version has a mistake.** A version on npm can not be changed. Publish a new one.

## The files

- `release/release.mjs`: the command
- `release/changelog.mjs`: reads and changes the changelog
- `release/release.test.mjs`: the tests of the command. They use a temporary repository, and publish nothing
- `.github/workflows/release.yml`: the workflow on GitHub
