# markdown-it-mermaid-server

A [markdown-it](https://github.com/markdown-it/markdown-it) plugin to transform textual [Mermaid](https://mermaid.js.org) diagram definitions into SVG images.

> **New in version 1.0:** Your build gets a lot simpler, and rendering is much faster. Charts are rendered directly with Mermaid 13, without a browser. You don´t have to install Playwright and download Chromium any more, and you can update Mermaid yourself. See how to [upgrade from version 0.9](#upgrade-from-version-09).

markdown-it-mermaid-server runs on the server as part of the markdown-it transformation. The produced SVG images will be referenced in the Markdown-rendered HTML documents without the need of any Mermaid code running on the browser client. The plugin is perfectly suited for the build process of Static Site Generators (SSG), like for example [11ty](https://www.11ty.dev).

In your Markdown, describe the Mermaid chart within a fenced codeblock, introduced with the `mermaid` keyword:

~~~markdown
```mermaid
flowchart LR
A(["Start"]) --> B{"Decision"}
B --> C["Option A"] & D["Option B"]
```
~~~

and get the chart, wrapped into a `figure` tag:

```html
<figure class="mermaid"><svg aria-roledescription="flowchart" role="img" viewBox="0 0 605 183" id="mermaid-9j2dbg"...></svg></figure>
```

See the [changelog](https://github.com/ulfschneider/markdown-it-mermaid-server/blob/main/CHANGELOG.md) for what is new in each version.

## Accessibility

To improve the accessibility of the resulting charts, the plugin allows to add a `figcaption` and `alt` text to every diagram definition, introduced by the keywords `figcaption` and `alt`. For example:

~~~markdown
```mermaid
flowchart LR
figcaption This is the figcaption of the flow chart
alt This is the alt text of the flow chart
A(["Start"]) --> B{"Decision"}
B --> C["Option A"] & D["Option B"]
```
~~~

As result, you get:

```html
<figure class="mermaid"><svg aria-label="This is the alt text of the flow chart" aria-roledescription="flowchart" role="img" viewBox="0 0 605 183" id="mermaid-pndkrr"...></svg><figcaption>This is the figcaption of the flow chart</figcaption></figure>
```

The two properties are identified, interpreted and then removed by the plugin before handing over the chart definition to mermaid for chart generation, otherwise the chart rendering process would throw a syntax error. It does not matter in what line of the chart definition the properties are located. It´s only important that they have to stay in a single line each, and that the beginning of the line starts with either the keyword `figcaption` or `alt`. The `figcaption` can contain HTML.

In sequence diagrams, `alt` is also a Mermaid keyword. `alt … end` blocks are left untouched by the plugin.

## Install

```sh
npm install markdown-it-mermaid-server mermaid
```

The plugin requires Node.js 20 or later and Mermaid 13 or later. No browser is needed to render the charts.

## Update Mermaid

Mermaid is a peer dependency. That means your project decides which version is used, and you can update Mermaid *independent* of markdown-it-mermaid-server:

```sh
npm install mermaid@latest
```

## Use

```js
import markdownItMermaidServer from 'markdown-it-mermaid-server'
import markdownIt from 'markdown-it'

const md = markdownIt()

//default settings
const markdownItMermaidOptions = {
  throwOnError: false,
  verbose: false,
  useCache: true,
};

md.use(markdownItMermaidServer, markdownItMermaidOptions)
```

## Options

- `throwOnError`: A value of `true` means errors are not caught and instead thrown. A value of `false` will log errors and output the chart definition within a `pre` tag instead of the chart. Default value is `false`.
- `verbose`: A value of `true` will activate detailed logging. Default is `false`.
- `useCache`: A value of `true` will render charts with an identical chart definition only once. Default is `true`.

## Configure Mermaid

The plugin uses the same Mermaid instance that you get when importing `mermaid` in your project. Configure it before rendering:

```js
import mermaid from 'mermaid'

mermaid.initialize({ theme: 'forest' })
```

## Run in a browser

The plugin is made for the server, where your visitors only get the finished SVG. It also runs in a browser, when you use a bundler. This is useful for something like a live preview in an editor. It is not recommended for normal websites, because all diagram types of Mermaid are loaded in advance, which is more than 2 MB of JavaScript.

## Limitations

Mermaid 13 does not render math formulas (`$$…$$`), HTML in labels and the ELK layout without additional Mermaid extensions. Mermaid will use a fallback in those cases, and the plugin logs the warning.

## Upgrade from version 0.9

1. Install the new version together with Mermaid:

   ```sh
   npm install markdown-it-mermaid-server@latest mermaid@latest
   ```

2. Remove Playwright, if you don´t use it for something else. Also remove `npx playwright install chromium` from your build scripts:

   ```sh
   npm uninstall playwright
   ```

3. Remove the options `workingFolder` and `clearWorkingFolder`:

   ```diff
    md.use(markdownItMermaidServer, {
   -  workingFolder: "mermaidTmp",
   -  clearWorkingFolder: true,
      throwOnError: true
    })
   ```

4. Delete the working folder, and remove it from your `.gitignore` file and from the ignored files of your Static Site Generator.
5. Check how your charts look. Mermaid 13 draws them differently than Mermaid 11, with other colors and sizes. CSS that targets elements inside of the SVG may need changes.
