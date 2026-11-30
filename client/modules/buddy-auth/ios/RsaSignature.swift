import Foundation
import Security

enum RsaSignature {
  static func verify(n: String, e: String, input: String, signature: String) -> Bool {
    guard let modulus = decode(n), let first = modulus.first, first != 0,
          let exponent = decode(e), (1...4).contains(exponent.count),
          let signatureBytes = decode(signature) else { return false }
    let bits = modulus.count * 8 - first.leadingZeroBitCount
    guard (2048...4096).contains(bits), signatureBytes.count == modulus.count else { return false }
    let publicKey = der(0x30, integer(modulus) + integer(exponent))
    let attributes: [String: Any] = [
      kSecAttrKeyType as String: kSecAttrKeyTypeRSA,
      kSecAttrKeyClass as String: kSecAttrKeyClassPublic,
      kSecAttrKeySizeInBits as String: bits
    ]
    guard let key = SecKeyCreateWithData(publicKey as CFData, attributes as CFDictionary, nil) else { return false }
    return SecKeyVerifySignature(key, .rsaSignatureMessagePKCS1v15SHA256,
                                 Data(input.utf8) as CFData, signatureBytes as CFData, nil)
  }

  private static func decode(_ value: String) -> Data? {
    let base64 = value.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    return Data(base64Encoded: base64 + String(repeating: "=", count: (4 - base64.count % 4) % 4))
  }

  private static func integer(_ value: Data) -> Data {
    return der(0x02, (value.first ?? 0) & 0x80 != 0 ? Data([0]) + value : value)
  }

  private static func der(_ tag: UInt8, _ value: Data) -> Data {
    if value.count < 128 { return Data([tag, UInt8(value.count)]) + value }
    if value.count < 256 { return Data([tag, 0x81, UInt8(value.count)]) + value }
    return Data([tag, 0x82, UInt8(value.count >> 8), UInt8(value.count & 0xff)]) + value
  }
}
