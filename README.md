# texplain

**LaTeX, explained.** Compilation errors in plain words — in English and French — and an instant HTML preview, without a TeX installation.

```ts
import { parseTexLog } from 'texplain'

parseTexLog(log)
// [
//   { kind: 'error', line: 12, message: 'Undefined control sequence.',
//     hint: 'Unknown command: a typo, or a package to add with \usepackage{…}.' },
//   { kind: 'error', line: 3, message: "LaTeX Error: File `tikzz.sty' not found.",
//     hint: 'Package "tikzz.sty" is not installed: install it (tlmgr install tikzz, …).' },
//   { kind: 'warning', line: 30, message: "Citation `martin2019' on page 1 undefined…",
//     hint: 'Unknown source "martin2019": check the key in your .bib file, then run BibTeX/Biber…' },
// ]

parseTexLog(log, { locale: 'fr' })
// … hint: 'Commande inconnue : faute de frappe, ou package à ajouter avec \usepackage{…}.'
```

## Why

A LaTeX log is thousands of lines in which the one useful message hides. Students — and researchers who write in French — get `! Missing $ inserted.` and no idea what to do. `texplain` finds the errors and warnings, gives each its **line**, removes duplicates, and adds **what it means and how to fix it** for the most common messages:

| TeX says | texplain explains |
|---|---|
| `Undefined control sequence` | a typo, or a missing `\usepackage` |
| `Missing $ inserted` | a math symbol outside a formula — or an unescaped `_ ^ % & #` |
| ``File `x.sty' not found`` | the package to install, with the `tlmgr` command |
| `\begin{itemize} … ended by \end{enumerate}` | environments closed out of order, with both lines |
| `Missing } inserted`, `Too many }'s`, `Paragraph ended before…` | unbalanced braces |
| `Extra alignment tab`, `Misplaced alignment tab character &` | table columns, or a raw `&` |
| ``Citation `key' undefined``, ``Reference `key' undefined`` | the `.bib` key, the missing `\label` |
| `There's no line here to end` | a `\\` with nothing to end |
| `Overfull \hbox` | what sticks out into the margin |

## Instant preview

```ts
import { latexToHtml } from 'texplain'

const { html, title } = latexToHtml(source, {
  locale: 'en',                                      // 'en' | 'fr' — labels like "Table 1", "Abstract"
  image: (name) => urls[name] ?? null,               // URL for \includegraphics{name}
  cite: (key) => bibliography[key]?.short ?? null,   // "Dupont, 2020"
})
```

An approximate preview, updated as you type — not a TeX engine. It handles the title block, numbered sections and chapters, bold/italic/code, lists, quotes, `verbatim`, tables (`tabular` with alignment and `booktabs` rules), figures and tables with numbered captions, equations with numbers, `\ref` / `\eqref` resolved to their numbers, citations, footnotes, `\today`, French quotes `\og … \fg`. Formulas come out as `<span class="tex-math" data-tex="…">` for **KaTeX** or **MathJax** to render. All text is escaped: a document can never inject HTML.

## Editor helpers

```ts
isMathAt(source, cursor)                    // inside $…$, \[…\], equation, align…? (for context-aware snippets)
expandSnippet('\\textbf{{sel}|}', 'word')   // { text: '\textbf{word}', cursor: 12 }
GREEK, SYMBOLS                              // [['α', '\\alpha'], ['≤', '\\leq'], …] for a palette
```

## Details

- **Zero dependencies**, ~650 lines, ESM, typed, no DOM — browser, Node, workers, Electron.
- Born in the LaTeX editor of a desktop app used for teaching and research, then extracted with its tests.

```bash
pnpm add texplain
```

## Roadmap

- [ ] more explained messages (`Undefined citation` per package, `Font shape … undefined`, BibTeX and Biber logs)
- [ ] source positions for warnings without a line number
- [ ] a default stylesheet for the preview
- [ ] Spanish and Portuguese explanations

## Development

```bash
pnpm install
pnpm test
pnpm build
```

## License

[MIT](LICENSE) © 2026 Jonathan Gaius Kambire
