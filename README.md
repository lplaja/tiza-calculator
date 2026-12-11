# tiza calculator

A line-by-line calculator for quick physics and maths, like doing sums on a blackboard (*tiza* is Spanish for chalk).

Write one expression per line. Every line is evaluated and later lines can use earlier results. As you type, a bar above the keyboard suggests the next symbol, variable or function, and it learns from what you use most.

<p align="center">
  <img src="screenshots/iphone.png" height="420" alt="tiza calculator on iPhone, with the predictive bar suggesting λ">
  &nbsp;&nbsp;
  <img src="screenshots/mac.png" height="420" alt="tiza calculator in the Mac menu bar">
</p>

```
λ = 800e-9
f = c / λ                 3.7474057e14
h f / eV  # in eV         1.5498025
g(x) = x² + 1
g(3)                      10
2 exp(i π/4)              1.4142136 + 1.4142136 i
```

**Use it now:** https://lplaja.github.io/tiza-calculator/

It works in any browser, and you can install it as an app on iPhone, iPad and Android. There is also a Mac menu bar app.

## Features

- A predictive bar above the keyboard: it suggests what you are likely to type next (your variables, functions, constants, operators) and learns from your use.
- Variables, your own functions (`g(x) = ...`) and `ans` for the previous result.
- SI constants (CODATA 2022): `c`, `h`, `ħ` (`hbar`), `qe` (elementary charge), `kB`, `NA`, `me`, `mp`, `ε0` (`eps0`), `μ0` (`mu0`), `a0`, `αf` (`alpha_f`), `Gg`.
- Maths: `π` (`pi`), `e` (Euler's number), complex numbers with `i`, and `deg` (π/180) for degrees: `sin(30 deg)`.
- `eV` (1.602176634e-19 J) for energies: `E = h f / eV` gives electronvolts.
- A space means product: `h f`.
- Greek letters and symbols: type `\` and pick (`\la` gives λ, `\hbar` gives ħ).
- Several sheets: rename, delete, and drag to reorder.
- English and Spanish interface; adjustable text size (⌘+ and ⌘− in the Mac app) and number of significant digits (3 to 15).
- No account, no tracking. Your sheets stay on your device.

## iPhone and iPad

tiza calculator is a web page that you can install as an app. It takes a minute and you do not need the App Store.

1. Open **https://lplaja.github.io/tiza-calculator/** in **Safari**.
2. Tap the **Share** button (the square with an arrow pointing up). On recent versions of iOS it may be inside the **•••** menu.
3. Scroll down and tap **Add to Home Screen**. If you see an **Open as Web App** switch, leave it on.
4. Tap **Add**. The green √ icon appears on your Home Screen.

From then on, open it from that icon: it runs full screen like any other app and works without a connection.

Good to know:

- Your sheets are stored only on that device, inside the installed app. They are not shared with Safari, with other devices or with the Mac app.
- Use the Home Screen icon rather than a Safari tab. Safari may clear the data of websites you have not visited for a while; installed apps keep it.
- Deleting the icon from the Home Screen may delete your sheets too.
- Updates arrive by themselves: when there is a new version, it is downloaded in the background and used the next time you open the app.

## Android

Same idea as on the iPhone: tiza calculator is a web page that you install as an app, without Google Play.

1. Open **https://lplaja.github.io/tiza-calculator/** in **Chrome**.
2. Tap the **⋮** menu (top right).
3. Tap **Install app** (or **Add to Home screen**, depending on your version of Chrome).
4. Confirm. The green √ icon appears on your home screen.

Good to know:

- Android may show a message saying that the author is unknown. This is expected: the app is a web page, not an app published in Google Play.
- Your sheets are stored only on that device, inside the installed app. They are not shared with other devices or with the Mac app.
- Use the home screen icon rather than a browser tab.
- Updates arrive by themselves: when there is a new version, it is downloaded in the background and used the next time you open the app.

## Mac (menu bar)

Download the latest `tiza-calculator-mac-x.y.z.zip` from [Releases](https://github.com/lplaja/tiza-calculator/releases), unzip it and move **tiza calculator.app** to Applications. It lives in the menu bar: click the √ icon to open it, right-click for the menu. It works offline. To start it automatically, turn on **Open at login** in Help and options, or in the right-click menu (macOS 13 or later).

The app is not notarized by Apple, so the first time macOS will block it. Open System Settings › Privacy & Security and click **Open Anyway** (on older macOS: right-click the app › Open).

Requires macOS 12 or later, Apple silicon or Intel.

## Build from source

The web version is plain HTML, CSS and JavaScript, with no build step. GitHub Pages serves the `docs/` folder:

- `index.html`: the page.
- `style.css`: the styles.
- `texts.js`: all the texts in English and Spanish, and the example sheet.
- `app.js`: the calculator.
- `math.min.js`: [math.js](https://mathjs.org), the calculation engine.
- `sw.js`: the offline cache for the web version.

The Mac app wraps the same page. With Xcode (or its command line tools) installed:

- `mac/Build.command` builds for your Mac and opens the app.
- `mac/Release.command` builds the universal app and the zip for Releases.

The version number lives only in `VERSION`. The build scripts copy it into the app and into `docs/sw.js`.

To publish a new version: change `VERSION`, run `mac/Release.command`, commit and push (GitHub Pages updates the web version), and upload the zip from `mac/dist/` to a new release.

## Support

If you find it useful, you can [buy me a coffee](https://buymeacoffee.com/lplaja).

## Credits

vibe coded by lplaja using Claude.

Calculations use [math.js](https://mathjs.org) (Apache License 2.0, see `docs/math.js-LICENSE.txt`). tiza calculator itself is released under the MIT License.
