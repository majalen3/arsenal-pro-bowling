import Foundation

/// Holds a file the user opened with Files or the share sheet until the web layer asks for it.
/// Scaffold only: the web app does not call this yet.
final class IncomingFileStore {
    static let shared = IncomingFileStore()
    private let lock = NSLock()
    private var pending: URL?

    private init() {}

    func offer(_ url: URL) {
        let accessed = url.startAccessingSecurityScopedResource()
        defer {
            if accessed { url.stopAccessingSecurityScopedResource() }
        }
        let dest = FileManager.default.temporaryDirectory.appendingPathComponent(url.lastPathComponent)
        try? FileManager.default.removeItem(at: dest)
        do {
            try FileManager.default.copyItem(at: url, to: dest)
            lock.lock()
            pending = dest
            lock.unlock()
        } catch {
            lock.lock()
            pending = url
            lock.unlock()
        }
    }

    func consume() -> URL? {
        lock.lock()
        defer { lock.unlock() }
        let url = pending
        pending = nil
        return url
    }
}
