import ExpoModulesCore
import Foundation

public final class BuddyAuthModule: Module {
  private let lock = NSLock()
  private var callback: LoopbackCallback?

  public func definition() -> ModuleDefinition {
    Name("FundleafBuddyAuth")

    AsyncFunction("startCallback") { (state: String, promise: Promise) in
      guard state.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil else {
        promise.reject("BUDDY_INVALID_STATE", "Invalid ChatGPT authorization state")
        return
      }
      self.lock.lock()
      defer { self.lock.unlock() }
      guard self.callback == nil else {
        promise.reject("BUDDY_BUSY", "A ChatGPT connection is already in progress")
        return
      }
      do {
        let receiver = try LoopbackCallback(state: state)
        self.callback = receiver
        receiver.start { port in
          if let port {
            promise.resolve(Int(port))
          } else {
            promise.reject("BUDDY_CALLBACK_UNAVAILABLE", "Could not open the ChatGPT callback")
          }
        }
      } catch {
        promise.reject("BUDDY_CALLBACK_UNAVAILABLE", "Could not open the ChatGPT callback")
      }
    }

    Function("takeCallback") { (state: String) -> String? in
      self.lock.lock()
      defer { self.lock.unlock() }
      return self.callback?.state == state ? self.callback?.take() : nil
    }

    Function("stopCallback") { (state: String) in
      self.lock.lock()
      defer { self.lock.unlock() }
      if self.callback?.state == state {
        self.callback?.close()
        self.callback = nil
      }
    }

    AsyncFunction("verifyRsaSha256") { (n: String, e: String, input: String, signature: String) in
      return RsaSignature.verify(n: n, e: e, input: input, signature: signature)
    }

    OnDestroy {
      self.lock.lock()
      defer { self.lock.unlock() }
      self.callback?.close()
      self.callback = nil
    }
  }
}
