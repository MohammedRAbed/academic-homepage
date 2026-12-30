---
name: Mohammed Abed, academic homepage
description: A slim mathematics monograph whose figures run
colors:
  yellow: "#ffc71f"
  yellow-pale: "#fff0bd"
  ink: "#111b38"
  ink-soft: "#46506b"
  page: "#ffffff"
  panel: "#edf0f5"
  rule: "#cdd3df"
  cobalt: "#1f41c4"
  figure-line: "#7a849c"
  figure-line-soft: "#9ba4b8"
  figure-node: "#b9c2d6"
  code-text: "#e4e9f6"
typography:
  title: { fontFamily: Archivo, fontWeight: 600, fontStretch: "112%" }
  body: { fontFamily: STIX Two Text, fontSize: 1.1875rem, lineHeight: 1.6 }
  code: { fontFamily: Spline Sans Mono, fontWeight: 400 }
rounded: { all: 0 }
---

# Design

## Overview

The page is built like a book in a mathematics series: yellow cover, running head, white inside pages, margin notes, numbered figures and a yellow back cover. The figures are live. One light theme, one language.

## Colors

- Yellow fills the cover, running head and back cover. Inside, it only marks something: a data point, a list marker, a short label.
- Pale yellow is for margin notes and the range inside the data in Fig. 2.
- Ink is text, rules and solid buttons. In Fig. 1, ink is also clay that no camera has lit.
- Terracotta belongs to the jar in Fig. 1 and appears nowhere else.
- Cobalt is for links, focus outlines and the second-degree curve.
- The figure tints are for unused roads, unselected places, axes and code on ink. They are not used for text on white.
- Panel grey sits behind the figures section.

## Typography

Archivo, slightly widened, for titles, navigation, labels and controls. STIX Two Text, a face drawn for scientific publishing, for reading. Spline Sans Mono for code, tool lists and measured numbers. All are self-hosted.

## Layout

Content is at most 82rem wide and shares one left edge with the running head. Sections are separated by space and hairline rules, not cards. Below 60rem, columns stack and the navigation becomes a menu. Projects differ in layout by weight: two full rows, then a pair.

## Components

- **Figure:** plot on white, controls beside it, caption starting "Fig. n." State what is synthetic or simplified.
- **Jar (Fig. 1):** a solid drawn in WebGL and shaded, the one place shading is allowed. Each chosen camera is a lamp: two or more views light the clay fully, one leaves it dim, none leaves it dark. It opens on four cameras, where the choice of strategy matters most. Without WebGL or JavaScript, `jar.webp` stands in.
- **Margin note:** pale yellow block next to the paragraph it explains.
- **Leader line:** course, dotted rule, grade.
- **Choice and slider:** square, ink on ground, at least 24px targets, keyboard operable.

## Motion

Motion is limited to the figures (cameras arriving, a route drawing), the navigation underline, and a brief highlight on a heading or caption reached by a link. It is skipped under reduced motion.

## Do and don't

- Do keep square corners, hairlines and numbered captions.
- Do say what is unknown next to what is claimed.
- Don't add cards, icons as decoration or a dark theme. Gradients and shadows belong only to the jar in Fig. 1.
- Don't use yellow for text on white.
