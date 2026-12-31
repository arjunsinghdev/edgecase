# Edgecase

**Ten functions from famous npm packages. Each one shipped with a real bug. Read the code, then type an input that makes it answer wrong.**

![The first puzzle: the code of isJWT on the left, a box to type an input on the right](preview.png)

- You see the code as it was published, and what it promises to do.
- You type an input. The published version and the fixed version both run in your browser. If their answers differ, you broke it.
- You have six tries, with a hint after the third and the fifth. Then you see the real fix and how long the bug was there. The oldest one lived for twelve years.

No account and nothing to install. What you type never leaves your browser.

## Why

AI tools now write a lot of code, and someone has to notice when it is wrong. In a [Salesforce study from March 2026](https://www.salesforce.com/blog/vibepass/), twelve leading AI models found an input that breaks a faulty program 61% of the time on average. This is a way to try that yourself, on mistakes that real people shipped and thousands of others installed.

## The bugs

| Function | Package | In the code from | Fixed |
|---|---|---|---|
| `isJWT` | validator | May 2020 | June 2023 |
| `isDayOfYear` | validator | February 2016 | June 2026, not in a published version yet |
| `slugify` | @sindresorhus/slugify | January 2023 | August 2026 |
| `isLocale` | validator | February 2020 | April 2021 |
| `prettyBytes` | pretty-bytes | February 2014 | August 2026 |
| `unescape` | validator | February 2016 | October 2021 |
| `getLogin` | url-parse | January 2015 | January 2022 |
| `ms` | ms | November 2017 | December 2018 |
| `sequence` | brace-expansion | November 2014 | November 2026 |
| `parseValue` | yargs-parser | not known | December 2026, not in a published version yet |

These are good packages, and their authors fixed the bugs in the open. That is the only reason this game can exist. "Not published yet" was checked on 1 January 2027.

## Is it really the real code?

Most of the functions are shortened to the part with the bug. To be sure that nothing else changed, `tools/real.js` installs the published versions and gives thousands of made-up inputs to both. Any difference is an error, and it runs on every change.

## Add a puzzle

Did you fix a bug like these? Add it:

1. Make a folder `puzzles/<name>/` with `shipped.js` (the function with the bug) and `fixed.js`. Each has one function as its default export, and at most 35 lines.
2. Describe it in `puzzles/index.js`. The top of that file explains every field.
3. Say how to ask the real package in `tools/real.js`.
4. Add the licence of the package to `puzzles/LICENSES.md`, if it is not there yet.
5. Run `node --test` and `node tools/real.js <name>`. The second one downloads the package from npm into the folder `real/`.

A good puzzle has a bug that you can see in the code on the screen, without knowing the rest of the package.

## Run it yourself

You need Node 22 or newer. There is nothing to install.

```
node tools/serve.js     # then open http://localhost:8000
node --test             # the page tests use the Chrome on your computer
```

## Licences

The game is under the [MIT licence](LICENSE). The code in the puzzles belongs to the packages it came from: see [puzzles/LICENSES.md](puzzles/LICENSES.md). The fonts are JetBrains Mono and Schibsted Grotesk, both under the SIL Open Font License, in `fonts/`.
