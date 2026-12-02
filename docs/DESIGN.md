# Tabs guide design

The guide is an information reference. The user's later refinements take precedence over the initial Stacky / Text2Latex specification: restrained typography, fewer containers, minimal gradients, no marketing hero or footer.

## Visual rules

- Use Satoshi with system sans-serif fallbacks. Body text is 16px; page title 28px and medium weight, section titles 24px (21px on mobile).
- White canvas, neutral body copy, subtle dividers, indigo links and selected indicators. Avoid decorative cards, glass chips, and pill-shaped section labels.
- Hints and image dialogs may use an almost-white lavender gradient. Do not apply atmospheric gradients to the page or screenshot frames.
- Keep navigation and controls compact, with clear keyboard focus. Use a chapter rail on desktop and a simple chapter grid on phones.
- The shared logo is `public/favicon.svg`: layered lavender and indigo tabs with white horizontal strokes. The app uses it as its favicon; its product name belongs in the HTML page title, not in the table header. The guide shares the favicon asset.

## Images and interaction

- Desktop screenshots retain their text size inside horizontally scrollable frames on mobile. Do not shrink entire desktop screenshots into phone-width thumbnails.
- Phone screenshots stack vertically on mobile and display at 390px, with horizontal scrolling when necessary. Snippet exports display at a readable 640px width on mobile.
- Screenshots open a native dialog with the original image. Escape or Close dismisses it and restores focus. Modified clicks retain normal link behavior.
- Desktop/mobile preview tabs support arrow keys and Home/End. All chapters and image links work without JavaScript.
- Respect reduced-motion settings. Test page overflow separately from intentional image scrolling at 320px and 390px widths.

## Maintenance

Styles live in `public/guide/guide.css`; guide interactions in `public/guide/guide.js`. `npm run guide:capture` regenerates actual app screenshots. Update the capture script and written steps together when workflows change.
