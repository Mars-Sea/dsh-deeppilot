# Protocol-v2 security status

[简体中文](./SECURITY_ROADMAP.zh-CN.md)

Status: implemented on the development branch. `PROTOCOL.md` is normative. Protocol v1 is not retained; all devices must pair again.

## Implemented

- five-minute, single-use, high-entropy pairing codes;
- P-256 device identities, Secure Enclave on physical iOS devices with a simulator Keychain fallback;
- per-connection nonce/audience/timestamp challenge signatures;
- host-side public-key fingerprints, per-device scopes and immediate revocation;
- anonymous-endpoint rate limits, source blocking, bounded unauthenticated concurrency, and a bounded registry;
- minimal unauthenticated health response; no Bearer or URL credentials;
- privacy-preserving audit identifiers, a global connection switch, and per-device deletion; scopes remain enforced at the protocol layer.

- shared canonical/signature vectors (`tests/fixtures/auth-vectors.json`) read by both the TypeScript tests and the iOS tests, with signatures from Node and from CryptoKit;
- abuse tests for malformed requests, connection churn, replay, expired and altered challenges, and many-source pressure (`tests/auth-hardening.test.ts`);
- documented local recovery when `devices-v2.json` is lost ([DEVICE_REGISTRY_RECOVERY.md](./DEVICE_REGISTRY_RECOVERY.md));
- post-quantum key exchange on both transports, from runtime defaults:
  the LAN listener negotiates TLS 1.3 `X25519MLKEM768` (`tests/tls-post-quantum.test.ts`
  pins that default and keeps the classical `X25519` fallback for iOS 17–25 and
  pre-Mainline Conscrypt devices), and the bundled helper runs Tailscale 1.106,
  whose WireGuard handshake adds ML-KEM-768 between upgraded peers. `engines.node`
  is `>=24.9.0` (the DSH 0.2.2 host floor, above the Node 22.20 / 24.5 lines that
  ship OpenSSL 3.5), so an admitted runtime cannot fall back silently.

## Decided

- High-impact approval responses do **not** require a fresh local biometric/user-presence confirmation (decided 2026-10-12). Revisit if the threat model changes, for example a phone shared between people.
- Device identity signatures stay P-256 for now (decided 2026-12-06). Moving to ML-DSA needs protocol v3 with algorithm negotiation, and no mobile keystore holds a hardware post-quantum signing key: CryptoKit exposes ML-DSA only on iOS 26 and later, and Android Keystore has none, so a v3 identity would fall back to software keys and lose the hardware boundary that currently protects it. Revisit when a hardware-backed ML-DSA key exists. Symmetric protection needs no migration: TLS 1.3 already negotiates AES-256-GCM or ChaCha20-Poly1305, and SHA-256 fingerprints keep 128 bits against Grover.

## Remaining release validation

- exercise pairing, reconnect/resume, and per-device deletion through both real LAN and Funnel paths;
- confirm on real hardware that the LAN handshake negotiates `X25519MLKEM768` on iOS 26 and `X25519` on an iOS 17–25 device: the unit test drives the listener with a Node client, not with NSURLSession;
- an authenticated socket still accepts a second `c2s.auth.prove` and answers it with another welcome and resume replay; the gate should answer `E_PROTOCOL` instead (tracked as a `todo` test);
- keep dependency scanning and CodeQL green, then sign and notarize every distributed helper before claiming production readiness.
