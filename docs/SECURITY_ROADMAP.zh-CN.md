# 协议 v2 安全状态

[English](./SECURITY_ROADMAP.md)

状态：已在开发分支实现，`PROTOCOL.md` 为规范来源。不保留协议 v1，所有设备都需要重新配对。

## 已实现

- 5 分钟有效、单次使用的高熵配对码；
- P-256 设备身份；iOS 真机使用 Secure Enclave，模拟器使用钥匙串回退；
- 每次连接使用 nonce、audience 和时间戳完成挑战签名；
- 主机侧公钥指纹、单设备 scope 和即时撤销；
- 匿名入口限速、来源封禁、未认证连接并发上限和设备表容量上限；
- 最小化匿名探活响应，不接受 Bearer 或 URL 凭据；
- 隐私化审计标识、全局连接开关和逐设备删除入口；scope 继续由协议层强制执行。

- TypeScript 与 Swift 测试共用的固定规范化编码/签名向量（`tests/fixtures/auth-vectors.json`），签名分别来自 Node 与 CryptoKit；
- 畸形请求、连接抖动、重放、挑战过期/被篡改和多来源压力的滥用测试（`tests/auth-hardening.test.ts`）；
- `devices-v2.json` 丢失后的本机恢复流程（[DEVICE_REGISTRY_RECOVERY.zh-CN.md](./DEVICE_REGISTRY_RECOVERY.zh-CN.md)）；
- 两条传输都通过运行时默认值完成抗量子密钥交换：局域网监听协商 TLS 1.3 的
  `X25519MLKEM768`（`tests/tls-post-quantum.test.ts` 钉住该默认值，并保留
  iOS 17–25 与未跟进 Mainline 的 Conscrypt 设备所需的经典 `X25519` 回落），
  内置 helper 运行 Tailscale 1.106，其 WireGuard 握手在双方都升级时加入
  ML-KEM-768。`engines.node` 为 `>=24.9.0`（即 DSH 0.2.2 宿主的运行时下限，
  高于自带 OpenSSL 3.5 的 Node 22.20 / 24.5 两条线），因此被允许的运行时不会
  静默退回经典密钥交换。

## 已决定

- 高影响审批响应**不**要求新的本地生物识别/用户在场确认（2026-10-12 决定）。如威胁模型变化（例如手机多人共用）再重新评估。
- 设备身份签名暂时保持 P-256（2026-12-06 决定）。迁移到 ML-DSA 需要带算法协商的协议 v3，而移动端 keystore 没有硬件级后量子签名密钥：CryptoKit 只在 iOS 26 及以后暴露 ML-DSA，Android Keystore 完全没有，v3 身份只能落到软件密钥上，反而失去当前保护它的硬件边界。等出现硬件级 ML-DSA 密钥后再重新评估。对称加密无需迁移：TLS 1.3 已协商 AES-256-GCM 或 ChaCha20-Poly1305，SHA-256 指纹在 Grover 之下仍有 128 位。

## 发布前剩余验证

- 通过真实 LAN 与 Funnel 验证配对、重连/恢复和逐设备删除；
- 在真机上确认局域网握手在 iOS 26 上协商 `X25519MLKEM768`、在 iOS 17–25 设备上协商 `X25519`：单元测试用 Node 客户端驱动监听端，不是 NSURLSession；
- 已认证的 socket 仍会接受第二次 `c2s.auth.prove`，并再回一次 welcome 与重放；门应改为回 `E_PROTOCOL`（以 `todo` 测试跟踪）；
- 保持依赖扫描与 CodeQL 通过，并在宣称生产可用前签名、公证所有分发 helper。
