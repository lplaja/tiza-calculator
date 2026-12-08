// tiza calculator for macOS: a menu bar app that shows the same page as the web version.
// The page (docs/) is bundled inside the app, so it works without a network connection.
import Cocoa
import WebKit
import ServiceManagement

// Texts of the menus and alerts, in the language chosen in the page (it sends "lang:en" or "lang:es").
// Until the page says, the language of the system.
var lang = Locale.preferredLanguages.first?.hasPrefix("es") == true ? "es" : "en"
func tr(_ en: String, _ es: String) -> String { lang == "es" ? es : en }

final class AppDelegate: NSObject, NSApplicationDelegate, NSPopoverDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    var statusItem: NSStatusItem!
    let popover = NSPopover()
    var webView: WKWebView!
    var eventMonitor: Any?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        buildMainMenu()

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()                      // keeps localStorage between launches
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")
        // Tell the page it runs inside the Mac app; its messages arrive in userContentController (see app.js, Mac app bridge)
        config.userContentController.addUserScript(WKUserScript(source: "window.tizaMac = true;",
                                                                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(self, name: "tiza")
        webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 400, height: 640), configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.setValue(false, forKey: "drawsBackground")

        if let web = Bundle.main.resourceURL?.appendingPathComponent("web"),
           FileManager.default.fileExists(atPath: web.appendingPathComponent("index.html").path) {
            webView.loadFileURL(web.appendingPathComponent("index.html"), allowingReadAccessTo: web)
        } else {
            webView.loadHTMLString("<p style='font:14px -apple-system;padding:16px'>" + tr("The page is missing from the app bundle. Rebuild with Build.command.", "Falta la página dentro de la app. Vuelve a compilarla con Build.command.") + "</p>", baseURL: nil)
        }

        let vc = NSViewController()
        vc.view = webView
        popover.contentViewController = vc
        popover.contentSize = NSSize(width: 400, height: 640)
        // Closed by hand (clicks in other apps, switching app), not .transient: a transient popover
        // would also close when the About panel of this same app opens
        popover.behavior = .applicationDefined
        popover.animates = false
        popover.delegate = self

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let button = statusItem.button {
            button.image = AppDelegate.menuBarIcon()
            button.target = self
            button.action = #selector(statusClicked(_:))
            button.sendAction(on: [.leftMouseUp, .rightMouseUp])
        }
    }

    // The square root of the app icon, drawn as a template image so macOS tints it for light and dark menu bars.
    static func menuBarIcon() -> NSImage {
        let img = NSImage(size: NSSize(width: 18, height: 18), flipped: true) { _ in
            // Same path as the app icon (512 x 512 canvas), scaled to fit 16 points wide
            let pts: [(CGFloat, CGFloat)] = [(92, 290), (136, 266), (196, 396), (268, 140), (420, 140)]
            let k: CGFloat = 16.0 / 328.0
            let path = NSBezierPath()
            for (i, p) in pts.enumerated() {
                let q = NSPoint(x: 1 + (p.0 - 92) * k, y: 2.75 + (p.1 - 140) * k)
                if i == 0 { path.move(to: q) } else { path.line(to: q) }
            }
            path.lineWidth = 1.9
            path.lineCapStyle = .round
            path.lineJoinStyle = .round
            NSColor.black.setStroke()
            path.stroke()
            return true
        }
        img.isTemplate = true
        img.accessibilityDescription = "tiza calculator"
        return img
    }

    // Left click: open or close the calculator. Right click (or ctrl-click): menu.
    @objc func statusClicked(_ sender: NSStatusBarButton) {
        let ev = NSApp.currentEvent
        if ev?.type == .rightMouseUp || ev?.modifierFlags.contains(.control) == true {
            showMenu()
        } else {
            togglePopover()
        }
    }

    func togglePopover() {
        if popover.isShown { closePopover() } else { openPopover() }
    }
    func openPopover() {
        guard let button = statusItem.button else { return }
        NSApp.activate(ignoringOtherApps: true)
        popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
        popover.contentViewController?.view.window?.makeKey()
        popover.contentViewController?.view.window?.makeFirstResponder(webView)
        pushLoginState()                           // the user may have changed it in System Settings
        if let m = eventMonitor { NSEvent.removeMonitor(m) }
        eventMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] _ in
            self?.closePopover()
        }
    }
    func closePopover() {
        popover.performClose(nil)
    }
    // Switching to another app (Cmd+Tab, Mission Control...) closes the calculator
    func applicationDidResignActive(_ notification: Notification) { closePopover() }
    func popoverDidClose(_ notification: Notification) {
        if let m = eventMonitor { NSEvent.removeMonitor(m); eventMonitor = nil }
    }

    func showMenu() {
        let menu = NSMenu()
        menu.addItem(withTitle: tr("Open tiza calculator", "Abrir tiza calculator"), action: #selector(openFromMenu), keyEquivalent: "")
        if #available(macOS 13.0, *) {
            let login = menu.addItem(withTitle: tr("Open at Login", "Abrir al iniciar sesión"), action: #selector(toggleLoginFromMenu), keyEquivalent: "")
            login.state = loginEnabled() ? .on : .off
        }
        menu.addItem(.separator())
        menu.addItem(withTitle: tr("About tiza calculator", "Acerca de tiza calculator"), action: #selector(showAbout), keyEquivalent: "")
        menu.addItem(.separator())
        menu.addItem(withTitle: tr("Quit", "Salir"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        for item in menu.items where item.action != #selector(NSApplication.terminate(_:)) { item.target = self }
        statusItem.menu = menu
        statusItem.button?.performClick(nil)       // shows the menu
        statusItem.menu = nil                      // so the next left click opens the calculator again
    }
    @objc func openFromMenu() { openPopover() }
    // About panel: the standard one, with a Buy me a coffee button and a link to GitHub in the credits
    @objc func showAbout() {
        let para = NSMutableParagraphStyle()
        para.alignment = .center
        para.paragraphSpacing = 6
        let base: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: 11),
                                                    .foregroundColor: NSColor.labelColor, .paragraphStyle: para]
        let credits = NSMutableAttributedString(string: "vibe coded by lplaja using Claude\n" + tr("MIT License", "Licencia MIT") + "\n\n",
                                                attributes: base)
        let att = NSTextAttachment()
        att.attachmentCell = NSTextAttachmentCell(imageCell: coffeeButtonImage())
        let button = NSMutableAttributedString(attachment: att)
        button.addAttributes([.link: URL(string: "https://buymeacoffee.com/lplaja")!, .paragraphStyle: para],
                             range: NSRange(location: 0, length: button.length))
        credits.append(button)
        credits.append(NSAttributedString(string: "\n\n", attributes: base))
        var link = base
        link[.link] = URL(string: "https://github.com/lplaja/tiza-calculator")!
        credits.append(NSAttributedString(string: "github.com/lplaja/tiza-calculator", attributes: link))
        NSApp.activate(ignoringOtherApps: true)
        NSApp.orderFrontStandardAboutPanel(options: [
            .credits: credits,
            .version: "",                                                   // no "(1.0.0)" after the version
            NSApplication.AboutPanelOptionKey(rawValue: "Copyright"): ""    // the credits already say it
        ])
        DispatchQueue.main.async { self.moveAboutBesidePopover() }
    }
    // macOS centres the About panel on the screen, on top of the calculator: put it beside it instead
    func moveAboutBesidePopover() {
        guard popover.isShown, let pop = popover.contentViewController?.view.window else { return }
        let about = NSApp.windows.first { w in
            let name = String(describing: type(of: w))
            return w.isVisible && w !== pop && !name.contains("Popover") && !name.contains("StatusBar") && !name.contains("Menu")
        }
        guard let panel = about, let screen = pop.screen ?? NSScreen.main else { return }
        let area = screen.visibleFrame, gap: CGFloat = 16
        var x = pop.frame.minX - gap - panel.frame.width                         // to the left of the calculator
        if x < area.minX { x = pop.frame.maxX + gap }                           // no room: to the right
        x = min(max(x, area.minX), area.maxX - panel.frame.width)
        let y = min(pop.frame.maxY - panel.frame.height, area.maxY - panel.frame.height)
        panel.setFrameOrigin(NSPoint(x: x, y: max(y, area.minY)))
    }
    // Yellow button with a cup and "Buy me a coffee", drawn here so that it works offline
    func coffeeButtonImage() -> NSImage {
        let size = NSSize(width: 170, height: 34)
        return NSImage(size: size, flipped: false) { rect in
            let path = NSBezierPath(roundedRect: rect.insetBy(dx: 1, dy: 1), xRadius: 8, yRadius: 8)
            NSColor(srgbRed: 1.0, green: 0.867, blue: 0.0, alpha: 1).setFill()
            path.fill()
            NSColor.black.setStroke()
            path.lineWidth = 1.5
            path.stroke()
            let str = NSAttributedString(string: "Buy me a coffee", attributes: [
                .font: NSFont.systemFont(ofSize: 13, weight: .semibold), .foregroundColor: NSColor.black])
            var x: CGFloat = 12
            if let cup = NSImage(systemSymbolName: "cup.and.saucer.fill", accessibilityDescription: nil)?
                .withSymbolConfiguration(NSImage.SymbolConfiguration(pointSize: 14, weight: .regular)) {
                let tinted = NSImage(size: cup.size, flipped: false) { r in
                    cup.draw(in: r)
                    NSColor.black.set()
                    r.fill(using: .sourceAtop)
                    return true
                }
                tinted.draw(in: NSRect(x: x, y: (rect.height - cup.size.height) / 2, width: cup.size.width, height: cup.size.height))
                x += cup.size.width + 8
            }
            str.draw(at: NSPoint(x: x, y: (rect.height - str.size().height) / 2))
            return true
        }
    }

    // A main menu is needed so that Cmd+C, Cmd+V, Cmd+X, Cmd+A and Cmd+Z work in the page.
    func buildMainMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem(); main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Quit tiza calculator", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let editItem = NSMenuItem(); main.addItem(editItem)
        let edit = NSMenu(title: "Edit")
        edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        let redo = edit.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "z")
        redo.keyEquivalentModifierMask = [.command, .shift]
        edit.addItem(.separator())
        edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        edit.addItem(.separator())
        edit.addItem(withTitle: "Bigger Text", action: #selector(textBigger), keyEquivalent: "+").target = self
        edit.addItem(withTitle: "Bigger Text", action: #selector(textBigger), keyEquivalent: "=").target = self
        edit.addItem(withTitle: "Smaller Text", action: #selector(textSmaller), keyEquivalent: "-").target = self
        edit.addItem(withTitle: "Actual Size", action: #selector(textReset), keyEquivalent: "0").target = self
        edit.addItem(.separator())
        edit.addItem(withTitle: "Close", action: #selector(closeFromMenu), keyEquivalent: "w").target = self
        editItem.submenu = edit
        NSApp.mainMenu = main
    }
    @objc func closeFromMenu() { closePopover() }
    // Text size of the calculation lines (the page stores the choice)
    func textSize(_ d: Int) { webView.evaluateJavaScript("window.tizaTextSize && window.tizaTextSize(\(d))", completionHandler: nil) }
    @objc func textBigger() { textSize(1) }
    @objc func textSmaller() { textSize(-1) }
    @objc func textReset() { textSize(0) }

    // Open at Login (macOS 13 or later): registers the app as a login item.
    func loginEnabled() -> Bool {
        if #available(macOS 13.0, *) { return SMAppService.mainApp.status == .enabled }
        return false
    }
    func setLogin(_ on: Bool) {
        guard #available(macOS 13.0, *) else { return }
        do {
            if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
        } catch {
            let alert = NSAlert()
            alert.messageText = on ? tr("Could not turn on Open at Login", "No se ha podido activar Abrir al iniciar sesión")
                                   : tr("Could not turn off Open at Login", "No se ha podido desactivar Abrir al iniciar sesión")
            alert.informativeText = tr("You can change it in System Settings › General › Login Items.",
                                       "Puedes cambiarlo en Ajustes del Sistema › General › Ítems de inicio.") + "\n\n\(error.localizedDescription)"
            NSApp.activate(ignoringOtherApps: true)
            alert.runModal()
        }
        if SMAppService.mainApp.status == .requiresApproval { SMAppService.openSystemSettingsLoginItems() }
        pushLoginState()
    }
    @objc func toggleLoginFromMenu() { setLogin(!loginEnabled()) }
    // Tells the page whether Open at Login is on (the page shows the option only when this is called)
    func pushLoginState() {
        guard #available(macOS 13.0, *) else { return }
        webView.evaluateJavaScript("window.tizaSetLogin && window.tizaSetLogin(\(loginEnabled()))", completionHandler: nil)
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { pushLoginState() }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "tiza", let body = message.body as? String else { return }
        switch body {
        case "quit": NSApp.terminate(nil)
        case "about": showAbout()
        case "hide": closePopover()
        case "login:on": setLogin(true)
        case "login:off": setLogin(false)
        case "lang:en", "lang:es": lang = String(body.dropFirst(5))
        default: break
        }
    }

    // Links (Buy me a coffee, GitHub) open in the default browser, not inside the popover.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, let scheme = url.scheme, scheme == "http" || scheme == "https" || scheme == "mailto" {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { NSWorkspace.shared.open(url) }
        return nil
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
