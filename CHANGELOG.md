# MarkView Local Changelog

This file distinguishes MarkView Local changes from the original project's historical baseline.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Local changes

See the [differences from upstream](README.md#differences-from-the-original-open-source-edition) for the changes in
MarkView Local.

### Added

- Independent **Document Theme** selection: Default and Catppuccin Pitch Black. The new document palette applies
  the supplied modified Neovim Markdown colors to the reading area in either interface mode, persists across
  reloads, updates live, and is retained in HTML exports.
- Document-theme regression tests and a local Markdown sample. Existing interface and syntax theme selections
  remain independent; the document preset uses opaque black as the transparency fallback.
- YAML front matter renders as a key/value table in a collapsible **Frontmatter** section that starts collapsed.
  Front matter that isn't valid YAML is shown as-is under a yellow **Invalid YAML Frontmatter** header, also
  collapsed (`#9a6700` in light mode; Catppuccin yellow `#f9e2af` in dark mode or with the Catppuccin Pitch Black
  document theme).
- Obsidian Excalidraw drawings: the `# Excalidraw Data` heading and everything under it, up to the next level-1
  heading, are shown in a collapsible section that starts collapsed. The heading stays in the table of contents, and
  the Obsidian `%%` comment marker lines around the section are hidden.

### Changed

- The table of contents always starts closed when a page loads or another file is opened in the page. Opening or
  closing it, from the page or the popup, applies to the current page only: it is no longer saved and no longer opens
  or closes the TOC in other tabs. The popup's TOC switch is greyed out on tabs where MarkView isn't active.

### Fixed

- Turning the extension off and on again in a tab no longer registers MarkView's page listeners a second time, which
  could create two TOC sidebars from a single popup toggle.

## [Upstream baseline]

The entries below describe the original MarkView open-source snapshot, intended for version 1.0.0. They are retained
as history, not a list of features currently enabled in MarkView Local.

### Added

- **Rendering**
  - GitHub Flavored Markdown: tables, task lists, strikethrough, footnotes, autolinks
  - GitHub-style alerts (Note, Tip, Important, Warning, Caution)
  - Subscript, superscript, inserted and highlighted text, abbreviations, definition lists, custom containers, emoji
  - Syntax highlighting with the highlight.js common language set, a copy-code button and 14 color themes
  - Mermaid diagrams, with zoom and download
  - KaTeX math, inline and display
- **Reading**
  - Light and dark themes
  - Table of contents for H1–H3 headings, in a resizable sidebar
  - Raw markdown view, print styles, image viewer, font selection
  - Auto-refresh when the file changes
  - Toolbar popup with recent documents and settings
  - Keyboard shortcuts
  - Interface in 12 languages
- **Files**
  - Local (`file://`) and remote (`http://`, `https://`) documents: `.md`, `.markdown`, `.mkd`, `.mdx`
  - Remote plain-text pages that block inline content are detected, and their images are loaded through the
    extension's background worker
  - UTF-8 documents that a server sends as `text/plain` without a charset render correctly. The browser decodes such a
    file with the locale's legacy encoding, which turns emoji into garbled symbols (`ðŸ›‘` for `🛑`); MarkView reverses
    that decode when it can do so losslessly
    ([markview-app/support#59](https://github.com/markview-app/support/issues/59))
- **Project**
  - TypeScript, webpack, Vitest, ESLint and Prettier
  - MIT License

### Security

- HTML embedded in a document can no longer run script; it is sanitized before rendering.

[Upstream baseline]: https://github.com/markview-app/markview/tree/16d2d088816423ea236359cc40a5d8f22e5f8480
