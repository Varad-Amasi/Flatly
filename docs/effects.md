# Motion and visual checks

All four effects use original code. Links below open short recordings from the production preview. The performance run had recording disabled.

| Component | Routes | Trigger | Evidence | Limits |
|---|---|---|---|---|
| [VenomButton](../src/components/effects/VenomButton.tsx) | / and /spaces | Pointer movement and exit on Get started and Create your space | [Recording](venom.webm) · Edge checked stationary hit area, keyboard activation, registration and touch | Touch was emulated. The video shows Get started. |
| [LiquidDistortion](../src/components/effects/LiquidDistortion.tsx) | / | Pointer velocity over the apartment photo and photo controls | [Recording](liquid.webm) · Ripple state returned to still. Reduced motion used the static image. | Physical phone scrolling remains unverified. |
| [SpiralGallery](../src/components/effects/SpiralGallery.tsx) and [helix](../src/components/effects/helix.ts) | / | Local page scroll and previous or next buttons | [Recording](spiral.webm) · [Screenshot](gallery.png) · Both directions, six captions, keyboard exit, native snap and WebGL failure fallback | WebGL tested in headless Edge with software rendering available. Hardware GPU performance remains unverified. |
| [DitherExplosion](../src/components/effects/DitherExplosion.tsx) | /, /s/:spaceId and /s/:spaceId/expenses | Final call to action, first successful space creation or join, confirmed last outgoing debt paid | [Recording](dither.webm) · Live [browser test](../tests/e2e/flatly.spec.ts) checked a single first-space reveal and one smaller full-payment reveal. Partial payment, rejected overpayment, reload and second space did not trigger one. | Recording covers the public reveal. Payment and onboarding were verified through browser assertions. |

## Measurements

The design target was 60 fps on capable devices. In [the production profile](profile.json), headless Edge 159 at 1280 × 800 reported 144 requestAnimationFrame callbacks per second for synthetic photo sweeps and 144 during scripted gallery scrolling. The 95th percentile callback intervals were 7.2 ms and 7.1 ms respectively. These figures measure browser callback timing. They do not establish GPU presentation rate, physical phone performance or battery use.

The direct dashboard visit requested neither the landing module nor the 3D chunk. Three navigation cycles returned to zero canvases and zero pending animation callbacks on the dashboard. Vite warned about dependency module directives and the lazy gallery chunk at 538.63 kB minified, 133.31 kB gzip.

## Layout and input

[Landing light](landing-1440.png) · [Landing dark](landing-1440-dark.png) · [Mobile](landing-360.png) · [Tablet](landing-768.png) · [Login](login.png) · [Registration](register.png)

[Dashboard light](home-1440.png) · [Dashboard dark](home-1440-dark.png) · [Mobile](home-360.png) · [Mobile dark](home-360-dark.png) · [Tablet](home-768.png)

The browser matrix covered 360, 390, 768, 1024, 1440 and 1920 CSS pixels in both themes for the public page and signed-in Home. Checks covered horizontal overflow, focus restoration, mobile sheets, keyboard navigation, large amounts and long names. The software keyboard was simulated with a 360 × 400 viewport. Contrast checks on the palette gave 4.84 to 1 for white on light-theme blue, 6.84 to 1 for dark ink on dark-theme blue, and at least 5.56 to 1 for secondary text on the respective canvases.

Local Supabase and Edge were used for integration tests. Deployment, remote database changes and GitHub pushes remain outside this local run.
