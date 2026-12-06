DeepPilot 0.9.28

## 中文

- **抗量子传输**。局域网直连在 TLS 1.3 中协商混合 `X25519MLKEM768`，内嵌 helper 升到 Tailscale 1.106.4，Funnel 的 WireGuard 段使用混合 ML-KEM-768 握手；今天被录下的流量在量子计算机出现后无法解密。
- **运行时下限**。插件要求 Node.js 24.9 及以上，与 DSH `0.2.2` 宿主一致，避免较旧的运行时静默退回经典密钥交换。
- **兼容性**。协议 v2、配置字段、配对流程与已配对设备都不变；只支持经典 `X25519` 的手机（iOS 17–25、未跟进 Mainline 系统更新的 Android）照旧连接。

## English

- **Post-quantum transport.** The LAN listener negotiates the hybrid `X25519MLKEM768` group in TLS 1.3, the bundled helper moves to Tailscale 1.106.4, and the Funnel hop's WireGuard handshake adds hybrid ML-KEM-768, so traffic recorded today cannot be decrypted once a quantum computer exists.
- **Runtime floor.** The plugin now requires Node.js 24.9 or later, matching the DSH `0.2.2` host, so an older runtime cannot silently fall back to classical key exchange.
- **Compatibility.** Protocol v2, configuration fields, pairing, and already-paired devices are unchanged; a phone that offers only classical `X25519` (iOS 17–25, or Android without current system updates) still connects.
