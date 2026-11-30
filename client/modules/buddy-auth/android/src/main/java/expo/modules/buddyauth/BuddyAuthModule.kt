package expo.modules.buddyauth

import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.math.BigInteger
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.RSAPublicKeySpec

class BuddyAuthModule : Module() {
  private val lock = Any()
  private var callback: LoopbackCallback? = null

  override fun definition() = ModuleDefinition {
    Name("FundleafBuddyAuth")

    AsyncFunction("startCallback") { state: String ->
      require(state.matches(Regex("[0-9a-f]{64}")))
      synchronized(lock) {
        check(callback == null) { "A ChatGPT connection is already in progress" }
        LoopbackCallback(state).also { callback = it }.port()
      }
    }

    Function("takeCallback") { state: String ->
      synchronized(lock) { callback?.takeIf { it.state == state }?.take() }
    }

    Function("stopCallback") { state: String ->
      synchronized(lock) {
        if (callback?.state == state) {
          callback?.close()
          callback = null
        }
      }
    }

    AsyncFunction("verifyRsaSha256") { n: String, e: String, input: String, signature: String ->
      runCatching {
        val modulus = BigInteger(1, decode(n))
        val exponent = BigInteger(1, decode(e))
        require(modulus.bitLength() in 2048..4096 && exponent.bitLength() <= 32)
        val key = KeyFactory.getInstance("RSA").generatePublic(RSAPublicKeySpec(modulus, exponent))
        Signature.getInstance("SHA256withRSA").run {
          initVerify(key)
          update(input.toByteArray(Charsets.US_ASCII))
          verify(decode(signature))
        }
      }.getOrDefault(false)
    }

    OnDestroy {
      synchronized(lock) {
        callback?.close()
        callback = null
      }
    }
  }

  private fun decode(value: String) = Base64.decode(value, Base64.URL_SAFE or Base64.NO_WRAP)
}
