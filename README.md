# 📱 phone-sim

**See your localhost inside real phone frames, with the notch, Dynamic Island, home bar and browser bars, and safe areas that actually work.**

One HTML file. No dependencies. No Xcode, no Android Studio, no tunnel, no account.

![phone-sim showing a page inside an iPhone 16 Pro frame](docs/one.png)

## Why

Browser devtools give you the right *width*, but they lie about the top and bottom of the screen:

- `env(safe-area-inset-top)` is always `0` on a desktop, so you never see your header slide under the Dynamic Island until you're on a real phone.
- There's no home indicator, so your bottom tab bar looks fine on desktop and collides with it on an iPhone.
- There's no Safari bar eating ~80px of height, so "fits on one screen" on desktop doesn't fit on a phone.
- And it looks nothing like a phone, which makes screenshots and demos feel off.

phone-sim fixes all of that. It loads your page in an `<iframe>` sized exactly like each device, draws the hardware around it, and **feeds your CSS the safe-area values the real phone would report**.

![Every device side by side](docs/all.png)

## Features

- **7 devices:** iPhone 16 Pro, iPhone 15/16, iPhone 16 Pro Max, iPhone 13 mini (notch), iPhone SE (home button), Pixel 8, Galaxy S24. Each has exact CSS viewport sizes, corner radii and inset values.
- **3 modes:**
  - **Home screen app:** full screen PWA (`display: standalone` / `apple-mobile-web-app-capable`). The status bar floats over your page, and the insets are reported.
  - **Browser:** Safari's bottom bar or Chrome's top bar, expanded the way they are right after a page loads.
  - **Browser, scrolled:** the same bars collapsed after scrolling.
- **Real `env(safe-area-inset-*)`:** your stylesheets are rewritten live so `env()` returns each phone's values. Your CSS doesn't need any changes.
- **All phones at once,** fit to the window or at 100%.
- **Live:** hot reload keeps working; press **R** or click Reload for a full refresh.
- **Looks like a phone:** live clock, signal, Wi-Fi and battery icons, a visible island, a fingertip cursor and hidden scrollbars.
- Remembers your settings, and you can link straight to a setup: `/__sim?path=/login&device=pixel-8&mode=browser`.

## Quick start

### Option A: the proxy (works with any dev server)

Requires Node 16+. Start your app as usual, then:

```bash
npx github:SoulNassim/phone-sim 3000
```

Open **http://localhost:4000/__sim**.

`3000` is your dev server's port. You can also pass a full URL (`npx github:SoulNassim/phone-sim http://127.0.0.1:8000`), and a second number changes the simulator's own port (`... 5173 8080`).

The proxy serves the simulator and forwards everything else, websockets included, to your dev server. Both are then on one origin, which the simulator needs to reach into the page.

You can also clone the repo and run `node serve.js 3000`.

### Option B: drop in one file

Copy [`sim.html`](sim.html) into your app's static folder (`public/` in Next.js, Vite, CRA, Astro and SvelteKit's `static/`), then open:

```
http://localhost:3000/sim.html
```

No server or proxy is needed. Don't ship it to production: add it to `.gitignore` or delete it before you deploy.

### Just want to look?

```bash
git clone https://github.com/SoulNassim/phone-sim && cd phone-sim
node serve.js --demo
```

This opens http://localhost:4000/__sim with a small example page that prints the insets it receives.

## Making your app safe-area aware

If your content sits under the island in **Home screen app** mode, the simulator is doing its job: so will a real iPhone. The usual fix:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

```css
header  { padding-top: max(12px, env(safe-area-inset-top)); }
.tabbar { padding-bottom: max(8px, env(safe-area-inset-bottom)); }
```

In Tailwind: `pt-[max(12px,env(safe-area-inset-top))]`.

The simulator also sets `--sa-top`, `--sa-right`, `--sa-bottom` and `--sa-left` on `<html>`. Use them if you prefer custom properties:

```css
:root { --sa-top: env(safe-area-inset-top, 0px); --sa-bottom: env(safe-area-inset-bottom, 0px); }
header { padding-top: var(--sa-top); }
```

## How it works

- Each phone is an `<iframe>` with the device's exact CSS viewport, so media queries, `vw`/`vh`/`dvh` and layout all behave like the real width and height.
- Desktop browsers always resolve `env(safe-area-inset-*)` to `0`, and a page can't change that. So the simulator walks the frame's `document.styleSheets` and swaps every `env(safe-area-inset-*)` (and the old `constant()`) for the device's pixel value. Inline `style` attributes get the same treatment.
- It repeats this every half second, so client-side navigation, hot reloads and lazily added stylesheets are covered.

## Limitations

- **It's your desktop browser's engine.** It's Chromium, Firefox or Safari (macOS) in a phone-shaped frame, not iOS WebKit. Engine-specific bugs, real keyboard behaviour, momentum scrolling and Safari's 100vh quirks need a real device or the Xcode Simulator.
- **Same origin only.** The safe-area rewrite needs to reach into the frame. Use the proxy or the drop-in file. Stylesheets loaded from another origin, such as a CDN, can't be rewritten.
- **No touch events** and no mobile user agent. Clicks are mouse clicks.
- **Portrait only,** for now.

## Contributing

Issues and pull requests are welcome, especially new devices. Each device is one line in `DEVICES` at the top of the script in `sim.html`:

```js
'iphone-15': { name: 'iPhone 15 / 16', os: 'ios', w: 393, h: 852, top: 59, bottom: 34, r: 55, island: [126, 37, 11] },
```

The fields are: viewport width/height, top/bottom safe-area insets, screen corner radius and island `[width, height, offset from top]`.

## License

[MIT](LICENSE)
