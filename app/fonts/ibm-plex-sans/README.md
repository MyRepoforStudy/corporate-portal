# IBM Plex Sans

The portal's font, stored here so that the build does not download it from Google Fonts (see
`app/fonts/ibm-plex-sans.css`).

- Files: exactly as served by Google Fonts (IBM Plex Sans v23, WOFF2, variable weight 100–700), one per
  character set: `latin`, `latin-ext`, `cyrillic`, `cyrillic-ext` (Kazakh letters), `greek`, `vietnamese`.
  Not modified.
- Copyright 2019 IBM Corp. All rights reserved. (as stated in the font files)
- License: SIL Open Font License, Version 1.1 — https://openfontlicense.org (the font files carry the
  copyright notice and the license link in their metadata).

To update the font, replace the files with newer ones from the same source and keep the `unicode-range` values in
`app/fonts/ibm-plex-sans.css` in line with them.
