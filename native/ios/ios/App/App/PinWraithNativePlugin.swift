import Capacitor
import UIKit

/// Low-risk native stubs for a later Guideline 4.2 hook.
/// The web app is not changed in this PR and does not call these methods yet.
@objc(PinWraithNativePlugin)
public class PinWraithNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PinWraithNativePlugin"
    public let jsName = "PinWraithNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "hapticCommit", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "consumeOpenedFile", returnType: CAPPluginReturnPromise)
    ]

    @objc public func hapticCommit(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let generator = UINotificationFeedbackGenerator()
            generator.notificationOccurred(.success)
        }
        call.resolve(["ok": true])
    }

    @objc public func consumeOpenedFile(_ call: CAPPluginCall) {
        if let url = IncomingFileStore.shared.consume() {
            call.resolve([
                "ok": true,
                "url": url.absoluteString,
                "name": url.lastPathComponent
            ])
        } else {
            call.resolve(["ok": false, "reason": "none"])
        }
    }
}
