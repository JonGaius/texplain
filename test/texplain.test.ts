import { test } from 'node:test'
import assert from 'node:assert/strict'
import { expandSnippet, isMathAt, latexToHtml, parseTexLog, GREEK, SYMBOLS } from '../src/index.ts'

const LOG = [
  './main.tex:12: Undefined control sequence.',
  'l.12 \\foo',
  "! LaTeX Error: File `tikzz.sty' not found.",
  'l.3 \\usepackage',
  './main.tex:20: Missing $ inserted.',
  './main.tex:20: Missing $ inserted.',
  "LaTeX Warning: Citation `martin2019' on page 1 undefined on input line 30.",
  'Overfull \\hbox (12.0pt too wide) in paragraph at lines 40--42',
].join('\n')

test('log: errors with line and explanation, warnings, duplicates removed — English', () => {
  const issues = parseTexLog(LOG)
  assert.equal(issues.filter((i) => i.kind === 'error').length, 3)
  assert.equal(issues[0]!.line, 12)
  assert.match(issues[0]!.hint!, /Unknown command/)
  assert.match(issues[1]!.hint!, /tlmgr install tikzz/)
  assert.equal(issues[1]!.line, 3)
  assert.match(issues[2]!.hint!, /wrap it in \$…\$/)
  const cite = issues.find((i) => /martin2019/.test(i.message))!
  assert.equal(cite.kind, 'warning')
  assert.equal(cite.line, 30)
  assert.match(cite.hint!, /\.bib/)
  assert.equal(issues.at(-1)!.line, 40)
  assert.match(issues.at(-1)!.hint!, /margin/)
})

test('log: the same explanations in French', () => {
  const issues = parseTexLog(LOG, { locale: 'fr' })
  assert.match(issues[0]!.hint!, /Commande inconnue/)
  assert.match(issues[1]!.hint!, /Package « tikzz\.sty » absent/)
  assert.match(issues.find((i) => /martin2019/.test(i.message))!.hint!, /Source « martin2019 » inconnue/)
})

test('log: unbalanced environments and unknown messages', () => {
  const issues = parseTexLog(['! LaTeX Error: \\begin{itemize} on input line 8 ended by \\end{enumerate}.', 'l.11 \\end{enumerate}', '! Something nobody has seen before.'].join('\n'))
  assert.equal(issues[0]!.line, 11)
  assert.match(issues[0]!.hint!, /\\begin\{itemize\} \(line 8\) is closed by \\end\{enumerate\}/)
  assert.equal(issues[1]!.hint, undefined)
})

const DOC = `\\documentclass{article}
\\title{Study \\& results}\\author{Jo}
\\begin{document}
\\maketitle
\\begin{abstract}Short.\\end{abstract}
\\section{Introduction}\\label{sec:intro}
Text in \\textbf{bold} and \\emph{italics}, with $x^2$ and 50\\,\\% % hidden comment
of patients~--- see section~\\ref{sec:intro} and \\cite{dupont2020}.

\\subsection{Detail}
\\begin{equation}\\label{eq:1}
E = mc^2
\\end{equation}
As in \\eqref{eq:1}.
\\begin{itemize}
  \\item One
  \\item Two
\\end{itemize}
\\end{document}`

const cite = (k: string) => (k === 'dupont2020' ? 'Dupont, 2020' : null)

test('preview: title, numbered sections, formatting, formulas, lists, references', () => {
  const { html, title } = latexToHtml(DOC, { cite })
  assert.equal(title, 'Study \\& results')
  assert.match(html, /<h1>Study &amp; results<\/h1>/)
  assert.match(html, /<h6>Abstract<\/h6>/)
  assert.match(html, /<h2 class="tex-h"><span class="tex-num">1<\/span> Introduction<\/h2>/)
  assert.match(html, /<h3 class="tex-h"><span class="tex-num">1\.1<\/span> Detail<\/h3>/)
  assert.match(html, /<b>bold<\/b> and <em>italics<\/em>/)
  assert.match(html, /data-tex="x\^2"/)
  assert.ok(!html.includes('hidden comment'))
  assert.match(html, /—/)
  assert.match(html, /section&nbsp;<span class="tex-ref" data-ref="sec:intro">1<\/span>/)
  assert.match(html, /\(Dupont, 2020\)/)
  assert.match(html, /tex-eqnum">\(1\)/)
  assert.match(html, /<ul class="tex-list"><li>One<\/li><li>Two<\/li><\/ul>/)
})

test('preview: French labels', () => {
  const { html } = latexToHtml(DOC, { cite, locale: 'fr' })
  assert.match(html, /<h6>Résumé<\/h6>/)
})

const TABLES = `\\begin{document}
\\begin{table}\\centering
\\begin{tabular}{lc}
\\toprule
City & Cases \\\\
\\midrule
Ouaga & 12 \\\\
\\bottomrule
\\end{tabular}
\\caption{Cases by city}\\label{tab:a}
\\end{table}
\\begin{figure}\\includegraphics[width=5cm]{map}\\caption{Map}\\end{figure}
\\includegraphics{missing.png}
Text <script>alert(1)</script> & co.
\\end{document}`

test('preview: tables, figures, images from the host, HTML escaped', () => {
  const image = (name: string) => (name === 'map' ? 'https://example.org/map.png' : null)
  const { html } = latexToHtml(TABLES, { image })
  assert.match(html, /<b>Table 1<\/b>: Cases by city/)
  assert.match(html, /<th style="text-align:left">City<\/th><th style="text-align:center">Cases<\/th>/)
  assert.match(html, /<td style="text-align:left">Ouaga<\/td>/)
  assert.match(html, /<img class="tex-img" src="https:\/\/example\.org\/map\.png" alt="map">/)
  assert.match(html, /<b>Figure 1<\/b>: Map/)
  assert.match(html, /image &quot;missing\.png&quot;/)
  assert.ok(!html.includes('<script>'))
  assert.match(html, /&lt;script&gt;/)
  const fr = latexToHtml(TABLES, { locale: 'fr' }).html
  assert.match(fr, /<b>Tableau 1<\/b> : Cases by city/)
  assert.match(fr, /image « missing\.png »/)
})

test('editor: snippets with selection and cursor', () => {
  assert.deepEqual(expandSnippet('\\textbf{{sel}|}', 'word'), { text: '\\textbf{word}', cursor: 12 })
  assert.deepEqual(expandSnippet('\\frac{{sel}|}{}', ''), { text: '\\frac{}{}', cursor: 6 })
  assert.ok(GREEK.some(([c, cmd]) => c === 'α' && cmd === '\\alpha'))
  assert.ok(SYMBOLS.some(([c, cmd]) => c === '≤' && cmd === '\\leq'))
})

test('editor: formula or text at the cursor', () => {
  const src = 'pre \\begin{document}\nText $a + | b$ end \\[ x | \\] then \\begin{align} y | \\end{align} and 10\\$ | % $ comment\nnext |'
  const at = (n: number): number => src.split('|').slice(0, n).join('|').length
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => isMathAt(src, at(n))), [true, true, true, false, false])
})
