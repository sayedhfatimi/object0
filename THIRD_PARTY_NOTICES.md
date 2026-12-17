# Third-party notices

object0 is MIT-licensed (see [LICENSE](LICENSE)). It includes code from the sources below.

## Untitled UI React (MIT)

Vendored from [Untitled UI React](https://github.com/untitleduico/react), the free MIT components (no PRO code):

- `src/mainview/components/base/` (except `dropdown/context-menu.tsx`, below)
- `src/mainview/components/application/`
- `src/mainview/components/foundations/`
- `src/mainview/components/shared-assets/`
- `src/mainview/utils/cx.ts` and `src/mainview/utils/is-react-component.ts`

`base/buttons/button.tsx` (brand buttons draw `text-primary_on-brand`) and `base/toggle/toggle.tsx` (the unselected knob's contrast) carry small adaptations made in FleetDeck, relicensed with the FleetDeck files below.

```
MIT License

Copyright (c) 2025 Untitled UI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## FleetDeck (relicensed MIT by its author)

FleetDeck is Apache-2.0. These files were written for FleetDeck by object0's author, who relicenses them MIT as part of object0; some are adapted here:

- `src/mainview/styles/uui-theme.css` (the Valeon token bridge)
- `src/mainview/lib/colorThemes.ts`, `contrastInventory.ts`, `commandPalette.ts`, and their tests and fixtures (`colorThemes.test.ts`, `contrastInventory.test.ts`, `contrastInventory.floors-54d4dd9.json`, `textContrast.test.ts`, `themeCss.test.ts`, `themeCss.valeon-0.1.2.json`, `commandPalette.test.ts`, `startupTheme.test.ts`)
- `src/mainview/components/base/dropdown/context-menu.tsx`
- `src/mainview/components/app/Overlay.tsx`, `Card.tsx`, `EmptyState.tsx`, `ColorThemeSwatch.tsx`, and the Select, Textarea and Toggle in `Controls.tsx`
- `src/mainview/components/app/ThemeModeGroup.tsx` (from FleetDeck's System / Light / Dark button group)
- the start-up theme script in `index.html` (FleetDeck's snapshot approach, reading object0's own store)
- the `fd-*` overlay keyframes in `src/mainview/index.css`
- the adaptations to `base/buttons/button.tsx` and `base/toggle/toggle.tsx` noted above
