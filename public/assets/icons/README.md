# PWA Icons / Images

Homer uses four icons. To use your own, replace these files in `assets/icons`, keeping the same names and sizes:

| File                   | Size                               | Used for                                       |
| ---------------------- | ---------------------------------- | ---------------------------------------------- |
| `favicon.ico`          | 16x16, 32x32 and 48x48 in one file | Browser tab                                    |
| `apple-touch-icon.png` | 180x180                            | Home screen on iPhone and iPad                 |
| `pwa-192x192.png`      | 192x192                            | Installed app (PWA), except on iPhone and iPad |
| `pwa-512x512.png`      | 512x512                            | Installed app (PWA), except on iPhone and iPad |

A single `apple-touch-icon.png` is enough, as iPhones and iPads scale it to the size they need.

`logo.svg` can be left as is, since current browsers don't use it.

## Generate them from one image

[Favicon Generator](https://realfavicongenerator.net/) creates all four from a single SVG, or a PNG in the highest resolution you have. Download the package, then:

- keep `favicon.ico` and `apple-touch-icon.png` as they are
- rename `web-app-manifest-192x192.png` to `pwa-192x192.png`
- rename `web-app-manifest-512x512.png` to `pwa-512x512.png`

The other files in the package aren't needed.
