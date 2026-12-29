# Dummy data

This directory holds sample API responses, so smart cards can be developed and tested without running the real services. `demo.yml` lists every card, each pointed at its sample.

## See every card

```sh
pnpm demo
```

This starts the development server with `demo.yml` as the configuration. Every page but `#minimal` and `#public` shares its navbar, which links back to it as Default and to six more pages, and any `demo-<page>.yml` is served as `#<page>`:

- `#packed` (`demo-packed.yml`) is the same dashboard with `packedColumns: true`.
- `#collapsible` (`demo-collapsible.yml`) is the same dashboard with collapsible groups. Network & security, Infrastructure and Home start expanded, the others collapsed to their pinned cards.
- `#features` (`demo-features.yml`, which loads `external/features.yml`) covers every option outside the smart cards.
- `#walkxcode` (`demo-walkxcode.yml`) uses the walkxcode theme in light mode, with automatic columns.
- `#minimal` (`demo-minimal.yml`) hides the header, navbar and footer, and sets every custom color.
- `#public` (`demo-public.yml`) loads the public demo, `public/assets/config-demo.yml.dist`, and `#additional-page` its second page.

`pnpm test:e2e` builds the app, then opens these pages in headless Chromium and checks what they show.

The Netlify preview of each pull request serves the same pages, from a static build (`netlify.toml`). A static site can't answer POST requests, so Navidrome, rtorrent, Tdarr and Transmission show offline there. Check them with `pnpm demo`.

## How to add a new services sample

- create a lowercase directory for your service (`AdGuardHome.vue` → `adguardhome/`), and any sub-folder existing in the service api path.
- save the api output in a file named after the service endpoint.
- an endpoint ending in `/`, or a path other samples nest under, is a directory holding an `index.html`.
- an XML-RPC call is served from `<path>/<methodName>` (see `rtorrent/RPC2/`).
- add the card to `demo.yml`, not to `public/assets/config-demo.yml.dist`: that is the public demo, a hand-picked showcase.

Example:

```sh
mkdir pihole
curl http://my-pihole.me/admin/api.php -o pihole/api.php # /admin is omitted because for PiHole, the implementation expect it to be in the base url (`url` or `endpoint` property)
```

`pnpm dev` also serves this directory at `/dummy-data/`, for configurations that point at it.
