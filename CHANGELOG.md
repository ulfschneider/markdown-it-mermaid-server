# Changelog

All notable changes to markdown-it-mermaid-server are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html). For this plugin, the numbers mean:

- **Major:** projects that use the plugin need changes, for example because an option is removed or a newer major version of Mermaid is required
- **Minor:** something new that does not require changes, like another option
- **Patch:** only bug fixes

Versions before 0.7.0, and version 0.7.1, which only changed the documentation, are not listed.

## [Unreleased]

## [1.1.1] - 2027-01-02

### Fixed

- make the name of the plugin in messages readable in terminals with a light background

## [1.1.0] - 2026-12-31

### Added

- offer every chart as a PNG download with the option `downloadPng`. It is switched off by default, and needs the script `download.js` in your pages

## [1.0.2] - 2026-12-31

### Changed

- add the date of version 1.0 to the README, which is also shown on npm

## [1.0.1] - 2026-12-30

### Changed

- describe the benefits of version 1.0 and the steps to upgrade from version 0.9 in the README, which is also shown on npm
- explain in the README how to set a theme, or make your own, and how to add Mermaid extensions

## [1.0.0] - 2026-12-30

### Added

- allow users to update Mermaid independent of the plugin, with `npm install mermaid@latest`
- configure Mermaid with `mermaid.initialize()` in your project
- log the warnings of Mermaid, for example when a chart uses a feature that needs a Mermaid extension
- run in browsers, too, for example for a live preview

### Changed

- **Breaking:** require Mermaid 13 or later as a peer dependency, which has to be installed in your project. Charts look different than with Mermaid 11, and CSS that targets elements inside of the SVG may need changes
- **Breaking:** require Node.js 20 or later
- render charts directly in Node.js, without a browser, which is a lot faster
- give a chart a short id that stays the same in every build, derived from its definition
- set `aspect-ratio` and `data-aspect-ratio` for all charts, not only for charts with a fixed size
- log the error message of Mermaid when a chart can not be rendered

### Removed

- **Breaking:** remove the options `workingFolder` and `clearWorkingFolder`. They are ignored with a message, and the working folder can be deleted
- remove the peer dependency to Playwright

### Fixed

- render the other charts of a document when one of them is broken
- render sequence diagrams with `alt … end` blocks, instead of taking the first line of the block as alt text
- remove the `html`, `head` and `body` tags around the SVG
- keep the last letter of a `figcaption` or `alt` text in double quotes
- keep double quotes inside of a `figcaption`, so that HTML attributes work
- escape the chart definition that is shown when a chart can not be rendered
- keep the options of multiple plugin instances separate

## [0.9.2] - 2025-08-16

### Added

- set the `data-aspect-ratio` attribute as a number, in addition to the `aspect-ratio` style

## [0.9.1] - 2025-08-16

### Changed

- set the aspect ratio of charts as `aspect-ratio` in the `style` attribute, instead of the `data-aspect-ratio` attribute

## [0.9.0] - 2025-08-16

### Changed

- replace the fixed width and height of charts by a `data-aspect-ratio` attribute

### Fixed

- fix the misspelled `aria-label` attribute for the alt text

## [0.8.5] - 2025-08-09

### Changed

- update mermaid-cli-batch to 0.2.5

## [0.8.4] - 2025-08-09

### Changed

- update mermaid-cli-batch to 0.2.4

## [0.8.3] - 2025-08-09

### Changed

- update mermaid-cli-batch to 0.2.3

## [0.8.2] - 2025-08-08

### Fixed

- respect `throwOnError` for errors when parsing a chart definition

## [0.8.1] - 2025-08-03

### Changed

- update mermaid-cli-batch to 0.2.2

## [0.8.0] - 2025-08-03

### Changed

- render all charts of a document in one go with mermaid-cli-batch instead of mermaid-cli, to speed up rendering
- require Playwright as a peer dependency

### Removed

- remove the options `backgroundColor`, `themeCSS`, `mermaidConfig` and `puppeteerConfig`

## [0.7.0] - 2025-07-27

### Added

- render identical charts only once, with the option `useCache`

[unreleased]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/d414596...v1.0.0
[0.9.2]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/639c884...d414596
[0.9.1]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/cee333f...639c884
[0.9.0]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/725e9c3...cee333f
[0.8.5]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/ce602e5...725e9c3
[0.8.4]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/1cbabf1...ce602e5
[0.8.3]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/3bc8f76...1cbabf1
[0.8.2]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/4c89e7f...3bc8f76
[0.8.1]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/2ef23c4...4c89e7f
[0.8.0]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/220947e...2ef23c4
[0.7.0]: https://github.com/ulfschneider/markdown-it-mermaid-server/compare/c05e10b...c878963
