/**
 * texplain — LaTeX, explained.
 *
 * - `parseTexLog`: errors and warnings of a compilation log, with the line, and a plain-words
 *   explanation of what went wrong — in English or French.
 * - `latexToHtml`: an instant, approximate HTML preview of a document (structure, formatting,
 *   lists, tables, figures, references); formulas are left for KaTeX or MathJax to render.
 * - editor helpers: `isMathAt`, `expandSnippet`, Greek letters and symbols.
 *
 * Hand-written, no dependencies, no TeX installation needed.
 */

export type Locale = 'en' | 'fr'

export interface TexIssue {
  kind: 'error' | 'warning'
  /** Line in the .tex file, when the log gives it. */
  line: number | null
  /** The message as written by TeX. */
  message: string
  /** What it means and how to fix it, when the message is a known one. */
  hint?: string
}

// --- Editor helpers ---------------------------------------------------------------------------------

/** Greek letters and common symbols with their LaTeX command, for a palette. */
export const GREEK: [string, string][] = [
  ['α', '\\alpha'], ['β', '\\beta'], ['γ', '\\gamma'], ['δ', '\\delta'], ['ε', '\\varepsilon'], ['θ', '\\theta'], ['λ', '\\lambda'], ['μ', '\\mu'], ['π', '\\pi'], ['ρ', '\\rho'], ['σ', '\\sigma'], ['τ', '\\tau'], ['φ', '\\varphi'], ['χ', '\\chi'], ['ψ', '\\psi'], ['ω', '\\omega'], ['Δ', '\\Delta'], ['Σ', '\\Sigma'], ['Ω', '\\Omega'], ['Φ', '\\Phi'],
]
export const SYMBOLS: [string, string][] = [
  ['≤', '\\leq'], ['≥', '\\geq'], ['≠', '\\neq'], ['≈', '\\approx'], ['±', '\\pm'], ['×', '\\times'], ['÷', '\\div'], ['∞', '\\infty'], ['→', '\\rightarrow'], ['⇒', '\\Rightarrow'], ['⇔', '\\Leftrightarrow'], ['∈', '\\in'], ['∉', '\\notin'], ['⊂', '\\subset'], ['∪', '\\cup'], ['∩', '\\cap'], ['∀', '\\forall'], ['∃', '\\exists'], ['∂', '\\partial'], ['∇', '\\nabla'], ['ℝ', '\\mathbb{R}'], ['ℕ', '\\mathbb{N}'], ['°', '^{\\circ}'], ['…', '\\ldots'],
]

/** Is position `offset` of the document inside a formula ($…$, \\[…\\], \\(…\\), equation, align…)? */
export function isMathAt(source: string, offset: number): boolean {
  const start = Math.max(0, source.lastIndexOf('\\begin{document}', offset))
  let math: string | null = null
  const envs = /^\\(begin|end)\{(equation|align|gather|multline|displaymath|math|eqnarray)\*?\}/
  for (let i = start; i < offset; i++) {
    const c = source[i]
    if (c === '%' && source[i - 1] !== '\\') {
      const nl = source.indexOf('\n', i)
      if (nl < 0 || nl >= offset) break
      i = nl
      continue
    }
    if (c === '\\') {
      const two = source.slice(i, i + 2)
      if (two === '\\(' || two === '\\[') {
        if (!math) math = two
        i++
        continue
      }
      if (two === '\\)' || two === '\\]') {
        if (math === (two === '\\)' ? '\\(' : '\\[')) math = null
        i++
        continue
      }
      const env = envs.exec(source.slice(i, i + 40))
      if (env) {
        if (env[1] === 'begin' && !math) math = 'env'
        else if (env[1] === 'end' && math === 'env') math = null
        i += env[0].length - 1
        continue
      }
      i++
      continue
    }
    if (c === '$') {
      const dbl = source[i + 1] === '$'
      const mark = dbl ? '$$' : '$'
      if (!math) math = mark
      else if (math === mark) math = null
      if (dbl) i++
    }
  }
  return math !== null
}

/**
 * Text to insert for a snippet, and where the cursor goes in it.
 * `{sel}` is replaced by the selected text, `|` marks the cursor: expandSnippet('\\textbf{{sel}|}', 'word').
 */
export function expandSnippet(snippet: string, selected: string): { text: string; cursor: number } {
  const withSel = snippet.replace('{sel}', selected)
  const at = withSel.indexOf('|')
  return at >= 0 ? { text: withSel.slice(0, at) + withSel.slice(at + 1), cursor: at } : { text: withSel, cursor: withSel.length }
}

// --- Compilation log ---------------------------------------------------------------------------------

type Hint = (m: RegExpExecArray) => { en: string; fr: string }

const pkg = (file: string) => file.replace(/\.(sty|cls)$/, '')

const HINTS: [RegExp, Hint][] = [
  [/Undefined control sequence/, () => ({
    en: 'Unknown command: a typo, or a package to add with \\usepackage{…}.',
    fr: 'Commande inconnue : faute de frappe, ou package à ajouter avec \\usepackage{…}.',
  })],
  [/Missing \$ inserted/, () => ({
    en: 'A math symbol outside a formula: wrap it in $…$ (or escape _ ^ % & # with \\).',
    fr: 'Symbole mathématique hors d’une formule : entourez-le de $…$ (ou échappez _ ^ % & # avec \\).',
  })],
  [/File `([^']+)' not found/, (m) =>
    /\.(sty|cls)$/.test(m[1]!)
      ? { en: `Package "${m[1]}" is not installed: install it (tlmgr install ${pkg(m[1]!)}, or your TeX distribution's package manager).`, fr: `Package « ${m[1]} » absent : installez-le (« tlmgr install ${pkg(m[1]!)} » ou le gestionnaire de votre distribution TeX).` }
      : { en: `File "${m[1]}" not found: check its name and that it sits next to the .tex file.`, fr: `Fichier « ${m[1]} » introuvable : vérifiez son nom et qu’il est à côté du fichier .tex.` }],
  [/Environment (\S+) undefined/, (m) => ({
    en: `Unknown environment "${m[1]}": a typo, or a missing package.`,
    fr: `Environnement « ${m[1]} » inconnu : faute de frappe, ou package manquant.`,
  })],
  [/\\begin\{(\S+)\} on input line (\d+) ended by \\end\{(\S+)\}/, (m) => ({
    en: `\\begin{${m[1]}} (line ${m[2]}) is closed by \\end{${m[3]}}: environments must close in order.`,
    fr: `\\begin{${m[1]}} (ligne ${m[2]}) est fermé par \\end{${m[3]}} : les environnements doivent se fermer dans l’ordre.`,
  })],
  [/Missing \} inserted|Extra \}, or forgotten|Missing \{ inserted/, () => ({
    en: 'Unbalanced braces: one { or } too many or too few.',
    fr: 'Accolades déséquilibrées : une { ou une } en trop ou en moins.',
  })],
  [/Extra alignment tab has been changed/, () => ({
    en: 'Too many "&" on a table row for the number of columns declared.',
    fr: 'Trop de « & » sur une ligne de tableau par rapport au nombre de colonnes déclaré.',
  })],
  [/Misplaced alignment tab character &/, () => ({
    en: '"&" outside a table: write \\& for the character itself.',
    fr: '« & » hors d’un tableau : écrivez \\& pour le caractère.',
  })],
  [/Citation `([^']+)'.* undefined/, (m) => ({
    en: `Unknown source "${m[1]}": check the key in your .bib file, then run BibTeX/Biber and compile again.`,
    fr: `Source « ${m[1]} » inconnue : vérifiez la clé dans votre fichier .bib, puis lancez BibTeX/Biber et recompilez.`,
  })],
  [/Reference `([^']+)'.* undefined/, (m) => ({
    en: `Reference "${m[1]}" has no matching \\label (or compile once more).`,
    fr: `Renvoi « ${m[1]} » sans \\label correspondant (ou recompilez une fois).`,
  })],
  [/There's no line here to end/, () => ({
    en: '"\\\\" where there is no line to end (leave an empty line between paragraphs instead).',
    fr: '« \\\\ » à un endroit où il n’y a pas de ligne à terminer (laissez plutôt une ligne vide entre deux paragraphes).',
  })],
  [/Emergency stop|Fatal error occurred/, () => ({
    en: 'Compilation stopped on the previous error.',
    fr: 'La compilation s’est arrêtée sur l’erreur précédente.',
  })],
  [/Overfull \\hbox/, () => ({
    en: 'A line sticks out into the margin (a long word, a URL, a table too wide).',
    fr: 'Une ligne dépasse dans la marge (mot trop long, URL, tableau trop large).',
  })],
  [/Too many \}'s/, () => ({
    en: 'One closing brace } too many.',
    fr: 'Une accolade fermante } de trop.',
  })],
  [/Paragraph ended before (\S+) was complete/, (m) => ({
    en: `${m[1]} is not closed: a } is missing before the end of the paragraph.`,
    fr: `${m[1]} n’est pas fermé : une accolade } manque avant la fin du paragraphe.`,
  })],
]

/**
 * Errors and warnings of a LaTeX log (best with `-file-line-error`), duplicates removed,
 * each with its line and, for known messages, an explanation.
 */
export function parseTexLog(log: string, options: { locale?: Locale } = {}): TexIssue[] {
  const locale = options.locale ?? 'en'
  const issues: TexIssue[] = []
  const lines = log.split(/\r?\n/)
  const seen = new Set<string>()
  const add = (issue: TexIssue): void => {
    const key = `${issue.kind}|${issue.line}|${issue.message}`
    if (seen.has(key)) return
    seen.add(key)
    for (const [re, hint] of HINTS) {
      const m = re.exec(issue.message)
      if (m) {
        issue.hint = hint(m)[locale]
        break
      }
    }
    issues.push(issue)
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!
    const fileLine = /^(?:\.\/)?[^:\s]+\.tex:(\d+): (.+)$/.exec(l)
    if (fileLine) {
      let message = fileLine[2]!
      // the message sometimes continues on the next line
      if (!/[.!]$/.test(message) && lines[i + 1] && !/^l\.\d+/.test(lines[i + 1]!)) message += ` ${lines[i + 1]!.trim()}`
      add({ kind: 'error', line: Number(fileLine[1]), message: message.trim() })
      continue
    }
    const bang = /^! (.+)$/.exec(l)
    if (bang) {
      const lnum = lines.slice(i + 1, i + 8).map((x) => /^l\.(\d+)/.exec(x)?.[1]).find(Boolean)
      add({ kind: 'error', line: lnum ? Number(lnum) : null, message: bang[1]!.trim() })
      continue
    }
    const warn = /^(?:LaTeX|Package \S+) Warning: (.+)$/.exec(l)
    if (warn) {
      let message = warn[1]!
      for (let j = i + 1; j < lines.length && /^\(\S+\)\s+/.test(lines[j]!) && j < i + 4; j++) message += ` ${lines[j]!.replace(/^\(\S+\)\s+/, '')}`
      const at = /on input line (\d+)/.exec(message)
      add({ kind: 'warning', line: at ? Number(at[1]) : null, message: message.trim() })
      continue
    }
    const box = /^(Overfull \\hbox .*?) (?:in paragraph|detected) at lines? (\d+)/.exec(l)
    if (box) add({ kind: 'warning', line: Number(box[2]), message: box[1]! })
  }
  return issues.slice(0, 200)
}

// --- Instant preview (HTML) ------------------------------------------------------------------------

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)


const LABELS = {
  en: { chapter: 'Chapter', abstract: 'Abstract', figure: 'Figure', table: 'Table', toc: 'Table of contents (in the PDF)', references: 'References', image: (n: string) => `image "${n}"`, caption: ': ', citeSep: '; ', dateLocale: 'en-GB' },
  fr: { chapter: 'Chapitre', abstract: 'Résumé', figure: 'Figure', table: 'Tableau', toc: 'Table des matières (dans le PDF)', references: 'Références', image: (n: string) => `image « ${n} »`, caption: ' : ', citeSep: ' ; ', dateLocale: 'fr-FR' },
}

export interface PreviewOptions {
  locale?: Locale
  /** URL of an image for \\includegraphics{name} (null: a placeholder is shown). */
  image?: (name: string) => string | null
  /** How a citation key is shown, e.g. "Dupont, 2020" (null: "?key"). */
  cite?: (key: string) => string | null
}

/** Text between balanced braces from `i` (which points at `{`). */
function group(src: string, i: number): { body: string; end: number } | null {
  if (src[i] !== '{') return null
  let depth = 0
  for (let j = i; j < src.length; j++) {
    const c = src[j]
    if (c === '\\') {
      j++
      continue
    }
    if (c === '{') depth++
    else if (c === '}' && --depth === 0) return { body: src.slice(i + 1, j), end: j + 1 }
  }
  return null
}

/** An optional [..] argument, then `count` mandatory {..} ones. */
function args(src: string, i: number, count: number): { opt: string | null; list: string[]; end: number } {
  let j = i
  let opt: string | null = null
  while (src[j] === ' ') j++
  if (src[j] === '[') {
    const close = src.indexOf(']', j)
    if (close > 0) {
      opt = src.slice(j + 1, close)
      j = close + 1
    }
  }
  const list: string[] = []
  for (let k = 0; k < count; k++) {
    while (src[j] === ' ' || src[j] === '\n') j++
    const g = group(src, j)
    if (!g) break
    list.push(g.body)
    j = g.end
  }
  return { opt, list, end: j }
}

/**
 * An approximate HTML preview of a LaTeX document: structure, formatting, lists, tables, figures,
 * numbered sections, equations and cross-references. Formulas become
 * `<span class="tex-math" data-tex="…">` for KaTeX or MathJax to render. All text is escaped.
 */
export function latexToHtml(source: string, options: PreviewOptions = {}): { html: string; title: string } {
  const t = LABELS[options.locale ?? 'en']
  const ctx = { cite: options.cite ?? (() => null), image: options.image ?? (() => null) }
  const noComments = source.replace(/(^|[^\\])%.*$/gm, '$1')
  const meta = (name: string): string => {
    const at = noComments.search(new RegExp(`\\\\${name}\\s*\\{`))
    if (at < 0) return ''
    const g = group(noComments, noComments.indexOf('{', at))
    return g ? g.body : ''
  }
  const title = meta('title')
  const author = meta('author')
  const dateRaw = meta('date')
  const begin = noComments.indexOf('\\begin{document}')
  const endDoc = noComments.indexOf('\\end{document}')
  const body = begin >= 0 ? noComments.slice(begin + '\\begin{document}'.length, endDoc > begin ? endDoc : undefined) : noComments
  const counters = { chapter: 0, section: 0, subsection: 0, subsubsection: 0, equation: 0, figure: 0, table: 0, footnote: 0 }
  const labels = new Map<string, string>()
  const footnotes: string[] = []
  const cites: string[] = []
  const isReport = /\\documentclass(\[[^\]]*\])?\{(report|book|memoir)\}/.test(noComments)

  const math = (tex: string, display: boolean, numbered = false): string => {
    const label = /\\label\{([^}]*)\}/.exec(tex)?.[1]
    let num = ''
    if (numbered) {
      counters.equation++
      num = `<span class="tex-eqnum">(${counters.equation})</span>`
      if (label) labels.set(label, String(counters.equation))
    }
    const clean = tex.replace(/\\label\{[^}]*\}/g, '').replace(/\\nonumber/g, '').trim()
    return display ? `<div class="tex-display"><span class="tex-math" data-display="1" data-tex="${esc(clean)}"></span>${num}</div>` : `<span class="tex-math" data-tex="${esc(clean)}"></span>`
  }

  /** Inline text: formatting commands, $…$ formulas, special characters. */
  const inline = (src: string): string => {
    let out = ''
    for (let i = 0; i < src.length; ) {
      const c = src[i]!
      if (c === '$') {
        const display = src[i + 1] === '$'
        const close = display ? src.indexOf('$$', i + 2) : src.indexOf('$', i + 1)
        if (close > i) {
          out += math(src.slice(i + (display ? 2 : 1), close), display)
          i = close + (display ? 2 : 1)
          continue
        }
      }
      if (c === '\\') {
        if (src.startsWith('\\(', i)) {
          const close = src.indexOf('\\)', i)
          if (close > 0) {
            out += math(src.slice(i + 2, close), false)
            i = close + 2
            continue
          }
        }
        const sym = src[i + 1] ?? ''
        if ('%&#_{}$'.includes(sym) && sym) {
          out += esc(sym)
          i += 2
          continue
        }
        if (sym === '\\') {
          out += '<br>'
          i += 2
          continue
        }
        const name = /^\\([A-Za-z]+)\*?/.exec(src.slice(i))
        if (!name) {
          out += esc(sym)
          i += 2
          continue
        }
        const cmd = name[1]!
        const after = i + name[0].length
        const wrap: Record<string, [string, string]> = { textbf: ['<b>', '</b>'], textit: ['<i>', '</i>'], emph: ['<em>', '</em>'], underline: ['<u>', '</u>'], texttt: ['<code>', '</code>'], textsc: ['<span class="tex-sc">', '</span>'], mbox: ['', ''], text: ['', ''], textrm: ['', ''] }
        if (wrap[cmd]) {
          const a = args(src, after, 1)
          out += wrap[cmd]![0] + inline(a.list[0] ?? '') + wrap[cmd]![1]
          i = a.end
          continue
        }
        if (cmd === 'footnote') {
          const a = args(src, after, 1)
          counters.footnote++
          footnotes.push(inline(a.list[0] ?? ''))
          out += `<sup class="tex-fn">${counters.footnote}</sup>`
          i = a.end
          continue
        }
        if (cmd === 'href') {
          const a = args(src, after, 2)
          out += `<span class="tex-link" title="${esc(a.list[0] ?? '')}">${inline(a.list[1] ?? '')}</span>`
          i = a.end
          continue
        }
        if (cmd === 'url') {
          const a = args(src, after, 1)
          out += `<span class="tex-link">${esc(a.list[0] ?? '')}</span>`
          i = a.end
          continue
        }
        if (cmd === 'cite' || cmd === 'citep' || cmd === 'citet' || cmd === 'parencite' || cmd === 'textcite') {
          const a = args(src, after, 1)
          const keys = (a.list[0] ?? '').split(',').map((k) => k.trim()).filter(Boolean)
          const shown = keys.map((k) => {
            if (!cites.includes(k)) cites.push(k)
            return ctx.cite(k) ?? `?${k}`
          })
          out += `<span class="tex-cite">(${esc(shown.join(t.citeSep))}${a.opt ? `, ${esc(a.opt)}` : ''})</span>`
          i = a.end
          continue
        }
        if (cmd === 'ref' || cmd === 'eqref' || cmd === 'autoref' || cmd === 'pageref') {
          const a = args(src, after, 1)
          const key = a.list[0] ?? ''
          out += `<span class="tex-ref" data-ref="${esc(key)}">${cmd === 'eqref' ? '(' : ''}§REF:${esc(key)}§${cmd === 'eqref' ? ')' : ''}</span>`
          i = a.end
          continue
        }
        if (cmd === 'label') {
          const a = args(src, after, 1)
          i = a.end
          continue
        }
        if (cmd === 'today') {
          out += new Date().toLocaleDateString(t.dateLocale, { day: 'numeric', month: 'long', year: 'numeric' })
          i = after
          continue
        }
        if (cmd === 'LaTeX' || cmd === 'TeX') {
          out += cmd
          i = after
          continue
        }
        if (cmd === 'ldots' || cmd === 'dots') {
          out += '…'
          i = after
          continue
        }
        if (cmd === 'og' || cmd === 'fg') {
          out += cmd === 'og' ? '« ' : ' »'
          i = after
          continue
        }
        // unknown command: its argument, if any, is shown as is
        const a = args(src, after, 1)
        out += a.list.length ? inline(a.list[0]!) : ''
        i = a.list.length ? a.end : after
        continue
      }
      if (c === '~') {
        out += '&nbsp;'
        i++
        continue
      }
      if (src.startsWith('---', i)) {
        out += '—'
        i += 3
        continue
      }
      if (src.startsWith('--', i)) {
        out += '–'
        i += 2
        continue
      }
      if (src.startsWith('``', i) || src.startsWith("''", i)) {
        out += src[i] === '`' ? '“' : '”'
        i += 2
        continue
      }
      if (c === '{' || c === '}') {
        i++
        continue
      }
      out += esc(c)
      i++
    }
    return out
  }

  const paragraphs = (src: string): string =>
    src
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${inline(p)}</p>`)
      .join('')

  /** Body: environments and headings, then paragraphs. */
  const blocks = (src: string): string => {
    let out = ''
    let text = ''
    const flush = (): void => {
      if (text.trim()) out += paragraphs(text)
      text = ''
    }
    for (let i = 0; i < src.length; ) {
      if (src.startsWith('\\[', i)) {
        const close = src.indexOf('\\]', i)
        if (close > 0) {
          flush()
          out += math(src.slice(i + 2, close), true)
          i = close + 2
          continue
        }
      }
      if (src.startsWith('$$', i)) {
        const close = src.indexOf('$$', i + 2)
        if (close > 0) {
          flush()
          out += math(src.slice(i + 2, close), true)
          i = close + 2
          continue
        }
      }
      const head = /^\\(chapter|section|subsection|subsubsection|paragraph)(\*?)\s*/.exec(src.slice(i))
      if (head) {
        const a = args(src, i + head[0].length, 1)
        flush()
        const kind = head[1] as 'chapter' | 'section' | 'subsection' | 'subsubsection' | 'paragraph'
        const star = head[2] === '*'
        let num = ''
        if (!star && kind !== 'paragraph') {
          counters[kind]++
          if (kind === 'chapter') counters.section = counters.subsection = counters.subsubsection = 0
          if (kind === 'section') counters.subsection = counters.subsubsection = 0
          if (kind === 'subsection') counters.subsubsection = 0
          const parts = isReport ? [counters.chapter, counters.section, counters.subsection, counters.subsubsection] : [counters.section, counters.subsection, counters.subsubsection]
          const depth = { chapter: 1, section: isReport ? 2 : 1, subsection: isReport ? 3 : 2, subsubsection: isReport ? 4 : 3 }[kind]
          num = parts.slice(0, depth).join('.')
          const label = /^\s*\\label\{([^}]*)\}/.exec(src.slice(a.end))
          if (label) labels.set(label[1]!, num)
        }
        const tag = { chapter: 'h1', section: 'h2', subsection: 'h3', subsubsection: 'h4', paragraph: 'h5' }[kind]
        out += `<${tag} class="tex-h">${num ? `<span class="tex-num">${kind === 'chapter' ? `${t.chapter} ${num}` : num}</span> ` : ''}${inline(a.list[0] ?? '')}</${tag}>`
        i = a.end
        continue
      }
      if (src.startsWith('\\maketitle', i)) {
        flush()
        out += `<header class="tex-title">${title ? `<h1>${inline(title)}</h1>` : ''}${author ? `<p class="tex-author">${inline(author)}</p>` : ''}${dateRaw ? `<p class="tex-date">${inline(dateRaw)}</p>` : ''}</header>`
        i += '\\maketitle'.length
        continue
      }
      if (src.startsWith('\\tableofcontents', i)) {
        flush()
        out += '<div class="tex-toc">§TOC§</div>'
        i += '\\tableofcontents'.length
        continue
      }
      if (src.startsWith('\\newpage', i) || src.startsWith('\\clearpage', i)) {
        flush()
        out += '<hr class="tex-page">'
        i += src.startsWith('\\newpage', i) ? 8 : 10
        continue
      }
      if (/^\\(bibliography|bibliographystyle|printbibliography|usepackage|addcontentsline|onehalfspacing|centering|noindent|vspace|hspace|setlength)\b/.test(src.slice(i))) {
        const m = /^\\[A-Za-z]+\*?/.exec(src.slice(i))!
        const a = args(src, i + m[0].length, m[0] === '\\addcontentsline' ? 3 : m[0] === '\\setlength' ? 2 : /^\\(bibliography|bibliographystyle|usepackage|vspace|hspace)$/.test(m[0]) ? 1 : 0)
        if (m[0] === '\\bibliography' || m[0] === '\\printbibliography') {
          flush()
          out += '<div class="tex-bib">§BIB§</div>'
        }
        i = a.end
        continue
      }
      const env = /^\\begin\{([^}]+)\}/.exec(src.slice(i))
      if (env) {
        const name = env[1]!
        const endTag = `\\end{${name}}`
        // nested environments of the same name: find the matching end
        let depth = 1
        let j = i + env[0].length
        let close = -1
        while (j < src.length) {
          const nb = src.indexOf(`\\begin{${name}}`, j)
          const ne = src.indexOf(endTag, j)
          if (ne < 0) break
          if (nb >= 0 && nb < ne) {
            depth++
            j = nb + 1
          } else {
            depth--
            if (depth === 0) {
              close = ne
              break
            }
            j = ne + 1
          }
        }
        if (close < 0) {
          text += src.slice(i, i + env[0].length)
          i += env[0].length
          continue
        }
        flush()
        const inner = src.slice(i + env[0].length, close)
        out += environment(name, inner)
        i = close + endTag.length
        continue
      }
      text += src[i]
      i++
    }
    flush()
    return out
  }

  const environment = (name: string, inner: string): string => {
    const base = name.replace(/\*$/, '')
    if (base === 'equation' || base === 'align' || base === 'gather' || base === 'multline' || base === 'eqnarray') {
      const numbered = !name.endsWith('*')
      const tex = base === 'equation' ? inner : `\\begin{aligned}${inner.replace(/\\\\\s*$/, '')}\\end{aligned}`
      return math(tex, true, numbered)
    }
    if (base === 'displaymath') return math(inner, true)
    if (base === 'itemize' || base === 'enumerate' || base === 'description') {
      const items = inner.split(/\\item\b/).slice(1)
      const tag = base === 'enumerate' ? 'ol' : 'ul'
      return `<${tag} class="tex-list${base === 'description' ? ' tex-desc' : ''}">${items
        .map((it) => {
          const label = /^\s*\[([^\]]*)\]/.exec(it)
          const content = label ? it.slice(label[0].length) : it
          return `<li>${label ? `<b>${inline(label[1]!)}</b> ` : ''}${blocks(content).replace(/^<p>|<\/p>$/g, '')}</li>`
        })
        .join('')}</${tag}>`
    }
    if (base === 'abstract') return `<section class="tex-abstract"><h6>${t.abstract}</h6>${blocks(inner)}</section>`
    if (base === 'quote' || base === 'quotation') return `<blockquote>${blocks(inner)}</blockquote>`
    if (base === 'center') return `<div class="tex-center">${blocks(inner)}</div>`
    if (base === 'verbatim' || base === 'lstlisting' || base === 'minted') return `<pre class="tex-verb">${esc(inner.replace(/^\n/, ''))}</pre>`
    if (base === 'figure' || base === 'table') {
      const kind = base
      counters[kind]++
      const n = counters[kind]
      const label = /\\label\{([^}]*)\}/.exec(inner)?.[1]
      if (label) labels.set(label, String(n))
      const capAt = inner.search(/\\caption\s*[[{]/)
      const cap = capAt >= 0 ? args(inner, capAt + '\\caption'.length, 1) : null
      let content = capAt >= 0 && cap ? inner.slice(0, capAt) + inner.slice(cap.end) : inner
      content = content.replace(/\\label\{[^}]*\}/g, '').replace(/\\centering/g, '')
      const caption = cap?.list[0] ? `<figcaption><b>${kind === 'figure' ? t.figure : t.table} ${n}</b>${t.caption}${inline(cap.list[0])}</figcaption>` : ''
      return `<figure class="tex-${kind}">${kind === 'table' ? caption : ''}${blocks(content)}${kind === 'figure' ? caption : ''}</figure>`
    }
    if (base === 'tabular' || base === 'tabularx' || base === 'longtable') {
      const spec = /^\s*(\{[^}]*\})?\s*\{([^}]*)\}/.exec(inner)
      const cols = (spec?.[2] ?? '').replace(/[^lcrpXmb]/g, '')
      const rowsSrc = spec ? inner.slice(spec[0].length) : inner
      const rows = rowsSrc
        .split(/\\\\/)
        .map((r) => r.replace(/\\(toprule|midrule|bottomrule|hline|cline\{[^}]*\})/g, '').trim())
        .filter(Boolean)
      return `<table class="tex-table">${rows
        .map((r, ri) => `<tr>${r.split(/(?<!\\)&/).map((cell, ci) => {
          const align = cols[ci] === 'c' ? 'center' : cols[ci] === 'r' ? 'right' : 'left'
          const tag = ri === 0 && /\\toprule|\\hline/.test(rowsSrc.split(/\\\\/)[0] ?? '') ? 'th' : 'td'
          return `<${tag} style="text-align:${align}">${inline(cell.trim())}</${tag}>`
        }).join('')}</tr>`)
        .join('')}</table>`
    }
    if (base === 'frame') {
      const t = /^\s*\{([^}]*)\}/.exec(inner)
      return `<section class="tex-frame">${t ? `<h3>${inline(t[1]!)}</h3>` : ''}${blocks(t ? inner.slice(t[0].length) : inner)}</section>`
    }
    if (base === 'letter') {
      const t = /^\s*\{([^}]*)\}/.exec(inner)
      return `<section class="tex-letter">${t ? `<p class="tex-to">${inline(t[1]!)}</p>` : ''}${blocks(t ? inner.slice(t[0].length) : inner)}</section>`
    }
    return blocks(inner)
  }

  // \includegraphics: the image if the host knows its URL, a placeholder otherwise
  let html = blocks(body.replace(/\\includegraphics\s*(\[[^\]]*\])?\s*\{([^}]*)\}/g, (_m, _opt, file: string) => `§IMG:${file.trim()}§`))
  html = html.replace(/§IMG:([^§]*)§/g, (_m, name: string) => {
    const url = ctx.image(name)
    return url ? `<img class="tex-img" src="${esc(url)}" alt="${esc(name)}">` : `<span class="tex-missing">${esc(t.image(name))}</span>`
  })
  html = html.replace(/§REF:([^§]*)§/g, (_m, key: string) => esc(labels.get(key.replace(/&amp;/g, '&')) ?? '??'))
  html = html.replace('§TOC§', `<p class="tex-muted">${t.toc}</p>`)
  html = html.replace('§BIB§', cites.length ? `<h2 class="tex-h">${t.references}</h2><ul class="tex-refs">${cites.map((k) => `<li>${esc(ctx.cite(k) ?? k)}</li>`).join('')}</ul>` : '')
  if (footnotes.length) html += `<ol class="tex-footnotes">${footnotes.map((f) => `<li>${f}</li>`).join('')}</ol>`
  return { html, title }
}
