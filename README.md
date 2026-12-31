# markdown-it-mermaid-server

A [markdown-it](https://github.com/markdown-it/markdown-it) plugin to transform textual [Mermaid](https://mermaid.js.org) diagram definitions into SVG images.

> **New in version 1.0 (December 2026):** Your build gets a lot simpler, and rendering is much faster. Charts are rendered directly with Mermaid 13, without a browser. You don´t have to install Playwright and download Chromium any more, and you can update Mermaid yourself. See how to [upgrade from version 0.9](#upgrade-from-version-09).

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

This installs two packages: the plugin, and Mermaid, which draws the charts. The plugin requires Node.js 20 or later and Mermaid 13 or later. No browser is needed to render the charts.

## Use

```js
import markdownIt from 'markdown-it'
import markdownItMermaidServer from 'markdown-it-mermaid-server'

const md = markdownIt()
md.use(markdownItMermaidServer)

const html = md.render(markdown)
```

That´s all. Mermaid does not show up in your code, because the plugin itself contains the line `import mermaid from 'mermaid'`. Node.js then looks for Mermaid in the `node_modules` folder of your project, and finds the version you have installed.

To change the colors or the font of the charts, [set a theme](#set-a-theme).

## Options

The options of the plugin are optional. These are the default values:

```js
md.use(markdownItMermaidServer, {
  throwOnError: false,
  verbose: false,
  useCache: true,
  downloadPng: false
})
```

- `throwOnError`: A value of `true` means errors are not caught and instead thrown. A value of `false` will log errors and output the chart definition within a `pre` tag instead of the chart. Default value is `false`.
- `verbose`: A value of `true` will activate detailed logging. Default is `false`.
- `useCache`: A value of `true` will render charts with an identical chart definition only once. Default is `true`.
- `downloadPng`: A value of `true` will add a button to every chart, to download it as PNG. Your pages have to load a script for this, see [offer charts as PNG](#offer-charts-as-png). Default is `false`.

These options are for the plugin only. A theme is a setting of Mermaid, see [set a theme](#set-a-theme).

## Offer charts as PNG

Visitors can download the charts as PNG images. The button shows a download icon and the text `PNG`, which needs no translation. The image is created in the browser of the visitor when the button is clicked. Two steps are needed:

1. Switch on the buttons:

   ```js
   md.use(markdownItMermaidServer, { downloadPng: true })
   ```

2. Load the script `download.js`, which is part of this package, in your pages. Copy it to your website, for example with 11ty:

   ```js
   eleventyConfig.addPassthroughCopy({
     'node_modules/markdown-it-mermaid-server/download.js': 'js/mermaid-download.js'
   })
   ```

   and add it to your page template:

   ```html
   <script src="/js/mermaid-download.js" defer></script>
   ```

   If you use a bundler, write `import 'markdown-it-mermaid-server/download.js'` in your browser code instead.

The buttons are hidden until the script runs. If you don´t see them, check that the script is loaded.

### The image

- The background is transparent, and the colors are made for a white background, also when your website is shown in dark mode. The image has the colors of the Mermaid theme. Colors you change with the CSS of your website, like `--mermaid-mainBkg`, are not part of it. To have your own colors in the image, [make your own theme](#make-your-own-theme).
- The exception are charts that are rendered with a dark theme, like `dark`. They keep its colors in the image, which are hard to see on white. To support dark mode, use the theme `auto` or the CSS of your website instead.
- It has twice the size of the chart, to be sharp. Very large charts are scaled down to what browsers can handle.
- Web fonts are replaced by a font that is installed on the device of the visitor.
- The file name is made from the `figcaption`, like `this_is_the_figcaption_of_the_flow_chart.png`. Without a `figcaption` it is made from the title of the page, and without a title from the id of the chart.

### Style the button

The button is placed between the chart and the `figcaption`, and has no styles:

```html
<div class="mermaid-download"><button type="button"><svg ...></svg> PNG</button></div>
```

For example, to place it to the right of the chart:

```css
figure.mermaid:has(.mermaid-download:not([hidden])) {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 1rem;
}
figure.mermaid figcaption {
  grid-column: 1 / -1;
}
```

If you set `display` for `.mermaid-download` itself, use the selector `.mermaid-download:not([hidden])`. Otherwise the button is visible even when the script is not loaded.

### Content Security Policy

If your website has a Content Security Policy, it has to allow the script and images from `data:` addresses, because the script loads the chart as an image:

```
script-src 'self'; img-src 'self' data:
```

## Set a theme

Without a theme, you get the default look of Mermaid. A theme is a setting of Mermaid, not of the plugin. Therefore you import `mermaid` in your own code, too, and call `mermaid.initialize()` once, before the first chart is rendered.

The theme has to be set before `md.render()`, because that is when the charts are drawn. It does not matter whether it is before or after `md.use()`, which only registers the plugin. The easiest way is to set the theme right after the imports, like in the examples below. If you set it later, charts that are rendered already keep their look.

### Use a theme of Mermaid

Choose one of the themes, for example `default`, `neutral`, `dark`, `forest` or `base`:

```js
import markdownIt from 'markdown-it'
import markdownItMermaidServer from 'markdown-it-mermaid-server'
import mermaid from 'mermaid'

mermaid.initialize({ theme: 'forest' })

const md = markdownIt()
md.use(markdownItMermaidServer)
```

You don´t have to hand over anything to the plugin. Node.js loads a package only once and shares it, so your import and the import of the plugin get the same Mermaid.

### Make your own theme

Start with the theme `base`, and set your own colors and font with `themeVariables`:

```js
import markdownIt from 'markdown-it'
import markdownItMermaidServer from 'markdown-it-mermaid-server'
import mermaid from 'mermaid'

mermaid.initialize({
  theme: 'base',
  themeVariables: {
    primaryColor: '#fff3c4', // background of the shapes
    primaryBorderColor: '#b45309',
    primaryTextColor: '#451a03',
    lineColor: '#78716c',
    fontFamily: 'Verdana, sans-serif'
  }
})

const md = markdownIt()
md.use(markdownItMermaidServer)
```

The Mermaid documentation lists [all theme variables](https://mermaid.js.org/config/theming.html).

### Set a theme for a single chart

Put the theme at the beginning of the chart definition. No JavaScript is needed, and `themeVariables` work here as well:

~~~markdown
```mermaid
---
config:
  theme: forest
---
flowchart LR
A(["Start"]) --> B{"Decision"}
```
~~~

## Update Mermaid

Your project decides which version of Mermaid is used. To get new chart types and bug fixes, update Mermaid whenever you like. You don´t have to wait for a new version of the plugin:

```sh
npm install mermaid@latest
```

## Run in a browser

The plugin is made for the server, where your visitors only get the finished SVG. It also runs in a browser, when you use a bundler. This is useful for something like a live preview in an editor. It is not recommended for normal websites, because all diagram types of Mermaid are loaded in advance, which is more than 2 MB of JavaScript.

## Math, HTML labels and ELK

Mermaid 13 needs additional Mermaid extensions for math formulas (`$$…$$`), HTML in labels and the ELK layout. Without the extension, Mermaid draws a simpler chart, and the plugin logs a warning.

Extensions are added to Mermaid, not to the plugin. They have to be loaded before the first chart is rendered. For example, to use the ELK layout, run `npm install @mermaid-js/layout-elk` and add:

```js
import elkLayouts from '@mermaid-js/layout-elk'
import mermaid from 'mermaid'

mermaid.registerLayoutLoaders(elkLayouts)
await mermaid.preload({ layouts: ['elk'] })
```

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
