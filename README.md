# Academic homepage

A static page: HTML, CSS and plain JavaScript. There is nothing to install or build.

## Open it

Open `docs/index.html` in a browser, or serve it:

```bash
python3 -m http.server 8000 --directory docs
```

## Where things are

| To change | Edit |
|---|---|
| Text, projects, grades, links | `docs/index.html` |
| Colours, type, spacing, print layout | `docs/css/site.css` |
| Fig. 1 jar and view selection, Fig. 2 and Fig. 3 maths | `docs/js/models.js` |
| Gaza road graph | `docs/js/roads.js` |
| The 3D jar: shape, clay, lamps | `docs/js/jar.js` |
| Fig. 2 and Fig. 3 drawing, all controls | `docs/js/site.js` |

`PRODUCT.md` records the audience and what is kept private. `DESIGN.md` records the visual rules. Neither is published: only `docs/` is.

## Publishing

In Settings > Pages, choose "Deploy from a branch", select `main` and `/docs`, then save. GitHub Pages will publish the contents of `docs/` to <https://mohammedrabed.github.io/academic-homepage/> on pushes to `main`.

If the address changes, update `og:url` and `og:image` in `docs/index.html`: link previews need full URLs. `netlify.toml` also points at `docs/`, for Netlify.

## Credits

Archivo, STIX Two Text and Spline Sans Mono are used under the SIL Open Font License; licences are in `docs/assets/fonts/`. Portraits and project images are Mohammed Abed's own. The jar in Fig. 1 is generated in code and `jar.webp` and `share.png` are captures of it.
