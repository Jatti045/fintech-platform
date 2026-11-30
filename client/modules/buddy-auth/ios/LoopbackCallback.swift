import Foundation
import Network

final class LoopbackCallback {
  private static let path = "/fundleaf/chatgpt/callback"
  private static let maxHeaders = 16_384
  private static let headerEnd = Data([13, 10, 13, 10])
  private let queue = DispatchQueue(label: "app.fundleaf.oauth-callback")
  private let listener: NWListener
  private var connections: [ObjectIdentifier: NWConnection] = [:]
  private var result: String?
  private var received = false
  let state: String

  init(state: String) throws {
    self.state = state
    let parameters = NWParameters.tcp
    parameters.requiredInterfaceType = .loopback
    parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
    listener = try NWListener(using: parameters)
  }

  func start(_ completion: @escaping (UInt16?) -> Void) {
    var ready: ((UInt16?) -> Void)? = completion
    listener.stateUpdateHandler = { [weak self] listenerState in
      switch listenerState {
      case .ready:
        ready?(self?.listener.port?.rawValue)
        ready = nil
      case .failed, .cancelled:
        ready?(nil)
        ready = nil
      default:
        break
      }
    }
    listener.newConnectionHandler = { [weak self] connection in
      guard let self else { connection.cancel(); return }
      self.accept(connection)
    }
    listener.start(queue: queue)
    queue.asyncAfter(deadline: .now() + 300) { [weak self] in self?.close() }
  }

  func take() -> String? {
    queue.sync {
      defer { result = nil }
      return result
    }
  }

  func close() {
    queue.async {
      self.listener.cancel()
      for connection in self.connections.values { connection.cancel() }
      self.connections.removeAll()
    }
  }

  private func accept(_ connection: NWConnection) {
    guard !received, connections.count < 4 else { connection.cancel(); return }
    let id = ObjectIdentifier(connection)
    connections[id] = connection
    connection.start(queue: queue)
    queue.asyncAfter(deadline: .now() + 2) { [weak self] in self?.finish(id) }
    receive(connection, id: id, bytes: Data())
  }

  private func receive(_ connection: NWConnection, id: ObjectIdentifier, bytes: Data) {
    connection.receive(minimumIncompleteLength: 1, maximumLength: Self.maxHeaders - bytes.count) {
      [weak self] chunk, _, complete, error in
      guard let self, self.connections[id] != nil else { return }
      var data = bytes
      if let chunk { data.append(chunk) }
      if let end = data.range(of: Self.headerEnd) {
        let head = String(data: data[..<end.lowerBound], encoding: .ascii)
        let target = Self.matchingTarget(head?.components(separatedBy: "\r\n").first ?? "", state: self.state)
        let accepted = !self.received && target != nil
        if accepted {
          self.received = true
          self.result = target
          self.listener.cancel()
        }
        self.sendPage(connection, id: id, accepted: accepted)
      } else if complete || error != nil || data.count == Self.maxHeaders {
        self.finish(id)
      } else {
        self.receive(connection, id: id, bytes: data)
      }
    }
  }

  static func matchingTarget(_ request: String, state: String) -> String? {
    let parts = request.split(separator: " ", omittingEmptySubsequences: false)
    guard parts.count == 3, parts[0] == "GET", parts[2].hasPrefix("HTTP/1."),
          !parts[1].contains("#") else { return nil }
    let target = parts[1].split(separator: "?", maxSplits: 1)
    guard target.count == 2, target[0] == Self.path else { return nil }
    let stateFields = target[1].split(separator: "&").filter { $0.hasPrefix("state=") }
    return stateFields.count == 1 && stateFields[0] == "state=\(state)" ? String(parts[1]) : nil
  }

  private func sendPage(_ connection: NWConnection, id: ObjectIdentifier, accepted: Bool) {
    let body = accepted
      ? "<!doctype html><meta name=viewport content=\"width=device-width\"><title>Fundleaf</title><h1>Return to Fundleaf</h1><p>Close this browser tab to finish connecting ChatGPT.</p>"
      : "Invalid callback."
    let status = accepted ? "200 OK" : "400 Bad Request"
    let headers = [
      "HTTP/1.1 \(status)", "Content-Type: text/html; charset=utf-8", "Cache-Control: no-store",
      "Referrer-Policy: no-referrer", "Content-Security-Policy: default-src 'none'; frame-ancestors 'none'",
      "Connection: close", "Content-Length: \(body.utf8.count)", "", ""
    ].joined(separator: "\r\n")
    connection.send(content: Data((headers + body).utf8), completion: .contentProcessed { [weak self] _ in
      self?.finish(id)
    })
  }

  private func finish(_ id: ObjectIdentifier) {
    connections.removeValue(forKey: id)?.cancel()
  }
}
