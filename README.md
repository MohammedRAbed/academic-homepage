# Academic homepage

A static page: HTML, CSS and plain JavaScript. There is nothing to install or build.

## Open it

Open `site/index.html` in a browser, or serve it:

```bash
python3 -m http.server 8000 --directory site
```

## Where things are

| To change | Edit |
|---|---|
| Text, projects, grades, links | `site/index.html` |
| Colours, type, spacing, print layout | `site/css/site.css` |
| Fig. 1 jar and view selection, Fig. 2 and Fig. 3 maths | `site/js/models.js` |
| Gaza road graph | `site/js/roads.js` |
| The 3D jar: shape, clay, lamps | `site/js/jar.js` |
| Fig. 2 and Fig. 3 drawing, all controls | `site/js/site.js` |

`PRODUCT.md` records the audience and what is kept private. `DESIGN.md` records the visual rules. Neither is published: only `site/` is.

## Publishing

Every push to `main` publishes `site/` to <https://mohammedrabed.github.io/academic-homepage/> through `.github/workflows/pages.yml`. In the repository, Settings > Pages > Source must be "GitHub Actions".

If the address changes, update `og:url` and `og:image` in `site/index.html`: link previews need full URLs. `netlify.toml` also points at `site/`, for Netlify.

## Credits

Archivo, STIX Two Text and Spline Sans Mono are used under the SIL Open Font License; licences are in `site/assets/fonts/`. Portraits and project images are Mohammed Abed's own. The jar in Fig. 1 is generated in code and `jar.webp` and `share.png` are captures of it.
