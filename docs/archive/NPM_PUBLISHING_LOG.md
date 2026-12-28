# npm 可信发布历史记录（`0.9.5` – `0.9.24`）

> 归档自 [NPM_PUBLISHING.md](../NPM_PUBLISHING.md)。当前操作手册请看原文档。

4. `0.9.5` 已完成首次 OIDC 身份认证发布；npm 绑定显示 `Valid`（有效），
   来源证明签名、压缩包摘要与两个支持宿主的注册表安装核验通过。首次运行的末尾
   核对因缓存失败，其上传步骤成功；发布证据及边界见 `docs/DSH_RELEASE_MEMORY.md`。
5. `0.9.6` 复现了同一形态：OIDC 上传与来源证明步骤成功，紧随其后的核对步骤在
   12 次重试后仍抛 `读取 npm 发布信息失败（dsh-deeppilot/0.9.6，HTTP 404）`，
   整次运行结论因此为失败。事后核验 `npm view dsh-deeppilot dist-tags --prefer-online`
   得到 `latest = 0.9.6`、发布时间与该版本的来源证明均齐全，确认根因是注册表元数据
   的可见性延迟，不是上传失败。该窗口已在 0.9.7 放宽：最多 24 次核对、间隔 5 秒
   线性递增并封顶 20 秒（约 7 分钟），仍然只读元数据、不重复上传包。这样既避免
   「上传成功 + 核对延迟」在 Actions 页留下误导性的红色结论，也不会把真正的失败
   伪装成成功——超出窗口依旧抛错。
6. `0.9.7` 是放宽窗口后的第一次发布，也是首次全绿的发布：工作流在附注标签
   `v0.9.7`（提交 `bf18755`）上运行，19 个步骤全部成功，包含此前两次失败的末尾
   核对。发布后核验：注册表 `latest = 0.9.7`、来源证明类型为
   `https://slsa.dev/provenance/v1`；在全新隔离 profile 中从 npm 安装该版本，并在
   真实 `0.2.1-alpha.5` 宿主上启动，`/phone/health` 返回 200 且 `serverVersion`
   为 `0.9.7`。公开 GitHub Release 之前先完成了这一步安装验证。
7. `0.9.8` 的本地发布清单在**待发布工作树**上执行并通过（详细数字见
   `docs/RELEASE_NOTES-0.9.8.md` 第三节）：`npm ci`、单元测试 581 项
   （580 通过、0 失败、1 项既有待办）、类型检查、构建前后 `lib/` 逐文件
   sha256 一致、`check:config-schema`（仍针对锁定的 `0.2.0-rc.2` CLI）、
   helper 的 Go 测试、`bin/SHA256SUMS` 6/6。宿主侧本轮改用
   **`0.2.1-rc.2`**：隔离 `DSH_HOME` 下改动前被拒绝激活（单键 `engines.dsh`
   要求 + `Exact-version exemption: not active`），扩围后组合树含插件与
   web-app 补丁、真实启动出现 4 条 `[deeppilot]`，插件自有端口 3098 的
   `/phone/health` 返回 200 且 `serverVersion` 为 `0.9.8`。打包为 68 个条目。
   本轮还确认了一个易漏点：升版本号必须同步重录
   `tests/apply-baseline.snapshot.json`，否则 `npm test` 会失败——已写入
   `AGENTS.md` 的发布流程第 1 步。
8. `0.9.8` 的实际发布结果（2026-10-18）：附注标签 `v0.9.8` 指向
   `f4551b61602e5e60b11565ae31ccba3257d3dc9e`，该提交的 CI 与 CodeQL 均为绿；
   `publish.yml` 在该标签上运行（运行号 `39048037503`，24 个步骤全部成功），
   注册表 `latest` 为 `0.9.8`。逐项核验：来源证明类型为
   `https://slsa.dev/provenance/v1`，其 `gitCommit` 正是该提交；压缩包 SHA1
   `8288977711e04679d077b970f863e726631fc309` 与 SHA512 与注册表一致；注册表
   条目数 68、解包 130,945,335 字节与发布前的打包核对一致，包内逐个文件与已验证
   的工作树逐字节相同。随后在全新隔离 profile 中从 npm 安装
   `dsh-deeppilot@0.9.8`，在真实 `0.2.1-rc.2` 宿主上完成组合与启动，插件自有端口
   3098 的 `/phone/health` 返回 200 且 `serverVersion` 为 `0.9.8`；GitHub Release
   在这一步通过后才公开并标记 Latest。

9. `0.9.9` 的实际发布结果（2026-10-21）：附注标签 `v0.9.9` 指向
   `feee5c5854cd598af7b7827c53ddffdec3199573`，该提交的 CI 与 CodeQL 均为绿。发布
   提交的首次 CI 曾因 helper 的 `govulncheck` 报 GO-2026-6809（Go 1.26.9 的
   `crypto/x509`，调用链可达）而失败，处理方式是 helper 升到 Go 1.26.10，由
   `build-helpers` 工作流重建六个二进制并合并刷新 PR（#30），之后才打标签。
   `publish.yml` 在该标签上运行（运行号 `39612245054`）：**上传与来源证明步骤成功，
   但最后的核对步骤在 24 次重试后仍抛 `读取 npm 发布信息失败（HTTP 404）`，整次运行
   结论为失败**——与 `0.9.5`、`0.9.6` 同一形态，说明 `0.9.7` 放宽的约 7 分钟窗口并非
   总是足够，注册表元数据的可见性延迟仍会超出它。事后人工核验：
   `npm view --prefer-online` 得到 `latest = 0.9.9`；来源证明类型为
   `https://slsa.dev/provenance/v1`，`gitCommit` 正是该提交，工作流引用为
   `refs/tags/v0.9.9`；压缩包 SHA1 `bfea9ade6be9eb07f209e0e76f5ea20326dc0ddb` 与 SHA512
   同注册表和来源证明主体一致，共 68 个条目，包内每个文件与已验证的工作树逐字节相同。
   随后在全新隔离 `DSH_HOME` 中从 npm 安装 `dsh-deeppilot@0.9.9`，在真实
   `0.2.1-rc.2` 宿主上用 `dsh web --no-open --port 0` 启动，`/phone/health` 返回 200，
   `serverVersion` 为 `0.9.9`；首次启动因另一个正在运行的 DSH 占用了宿主自己的 3080
   端口而失败，属环境冲突，不是插件问题。GitHub Release 在这一步通过后才公开并标记
   Latest。是否再放宽核对窗口，留待下次发布前决定，本次未改工作流。

10. `0.9.11` 的实际发布结果（2026-10-24）：附注标签 `v0.9.11` 指向
    `a12750c84f1c2ecd579f87f3b5d60507fa3a7112`，该提交的 CI（运行号 `40055850654`，
    4 分 42 秒）与 CodeQL（运行号 `40055850739`，2 分 20 秒）均为绿。`publish.yml`
    在该标签上运行（运行号 `40056208123`），**24 个步骤全部成功**，包含最后的
    「核对发布版本、包完整性与来源证明」——这一步在 `0.9.5`～`0.9.9` 多次因注册表
    可见性延迟而失败，本次一次通过。注册表核验：`latest = 0.9.11`；tarball SHA1
    `0a3e29b32beb393c7324d741602b5be1dc495d87`、SHA512 与来源证明主体一致、共
    68 个条目、解包 131,040,038 字节（与发布前 `npm pack --dry-run` 的
    `unpackedSize` 完全一致）；来源证明类型为 `https://slsa.dev/provenance/v1`，
    `gitCommit` 正是该发布提交，工作流引用 `refs/tags/v0.9.11`。
    **注册表可见性延迟仍然存在**：发布后约 3 分钟内
    `dsh-deeppilot-0.9.11.tgz` 持续返回 `HTTP 404`（第 10 次探测才变 200），
    因此用它做安装验证必须带重试。随后在全新隔离 `DSH_HOME`
    （`npm install dsh-deeppilot@0.9.11`，不是 link）中用真实 `0.2.1-rc.3` 宿主
    启动，插件日志出现 4 条 `[deeppilot]`，自有端口
    `https://127.0.0.1:3098/phone/health` 返回 200 且 `serverVersion` 为 `0.9.11`；
    GitHub Release 在这一步通过后才公开，并标记 Latest。
    **遗留处理：** `0.9.10` 的 GitHub Release 原为 Draft，按用户决定于本轮**删除**
    （远端标签 `v0.9.10` 与 npm 上的 `0.9.10` 包均保留，未做任何版本删除或回撤）。

11. `0.9.13` 的实际发布结果（2026-10-29/30）：附注标签 `v0.9.13` 指向
    `0107efb584be4031af7279eb9f6cdf4404189081`，该提交的 CI（运行号
    `40910195877`，7 分 27 秒）与 CodeQL（运行号 `40910195831`）均绿。
    `publish.yml` 首次运行 `40911590022` 的上传与来源证明步骤成功，但末尾核对在
    24 次重试后仍抛 `读取 npm 发布信息失败（dsh-deeppilot/0.9.13，HTTP 404）`，
    整次运行标红；重跑 `40918429580` 在发布步骤报
    `E409 Cannot publish over previously staged version "0.9.13"`。由此确认
    **当前绑定只允许暂存发布**，版本进入 staged 区后需维护者 2FA 批准（见第二节
    第 5 条与第三节第 6 步）。批准后注册表 `latest = 0.9.13`；来源证明类型为
    `https://slsa.dev/provenance/v1`、`gitCommit` 为该提交、工作流引用
    `refs/tags/v0.9.13`、invocation 为 `40911590022`；tarball SHA1
    `ca2c754e3421cddd14a795c5b4d869c5ea4b3cf9` 与 SHA512 同注册表一致，共 69 个
    条目、解包 131,263,175 字节。随后在全新隔离 `DSH_HOME` 中从 npm 安装
    `dsh-deeppilot@0.9.13`（pnpm 安装，不是 link），用真实 `0.2.2-alpha.2` 宿主
    启动，插件自有端口 3098 的 `/phone/health` 返回 200，`serverVersion` 为
    `0.9.13`、`dataPlane: true`；GitHub Release 在这一步通过后才公开并标记 Latest。
    暂存流程与批准步骤已写入第二、三节与 `AGENTS.md`；工作流末尾核对在暂存模式下
    的标红问题本轮未改，留待下次发布前决定是否检测 staged 后按成功处理。

12. `0.9.14` 的实际发布结果（2026-11-05）：`release/0.9.14` 快进推到 `main`
    （`40fe063..9ff31ba`），该提交的 CI（运行号 `41953217573`）与 CodeQL
    （`41953216405`）均绿；附注标签 `v0.9.14` 指向
    `9ff31ba16a50a7707d8de18e0a72cc166fb03f61`。`publish.yml` 运行 `41953700019`
    （`latest`）**整次为绿**：末尾核对重试 12 次（约 3.5 分钟）后，暂存版本在此期间
    获批，核对通过——批准落在重试窗口内时不会标红，批准晚于窗口仍会按第 11 条标红。
    注册表 `latest = 0.9.14`；来源证明类型为 `https://slsa.dev/provenance/v1`、
    `gitCommit` 为该提交、工作流引用 `refs/tags/v0.9.14`；69 个条目、解包
    131,580,166 字节，与本地 `npm pack --dry-run` 一致（压缩包 SHA1 因在 CI 重新打包
    而与本地预演不同）。随后在全新隔离 `DSH_HOME` 中从 npm 安装
    `dsh-deeppilot@0.9.14`（真实目录，不是 link，无 peer 警告），用真实
    `0.2.2-rc.1` 宿主启动：`--dump-config` 退出码 0、无跳过，插件自有端口
    `/phone/health` 返回 200，`serverVersion` 为 `0.9.14`、`protocolVersion` 2、
    `dataPlane: true`；GitHub Release 在这一步通过后才公开并标记 Latest。

13. `0.9.15` 的实际发布结果（2026-11-05）：发布提交 `688dabc` 直接推到 `main`，
    CI（运行号 `42036820848`）与 CodeQL（`42036820840`）均绿；附注标签 `v0.9.15` 指向
    `688dabcc1b8c5f73664633750c47cb90fad1caac`。`publish.yml` 运行 `42037502337`
    （`latest`）**整次为绿**：本次仍进入 staged 区，维护者在末尾核对的重试窗口内批准，
    并同时勾选 `Allow npm publish`，下次发版起直接公开。注册表 `latest = 0.9.15`；
    来源证明类型为 `https://slsa.dev/provenance/v1`、`gitCommit` 为该提交、工作流引用
    `refs/tags/v0.9.15`、invocation 为 `42037502337`；69 个条目、解包 131,613,948 字节，
    与本地 `npm pack --dry-run` 一致。随后在全新隔离 `DSH_HOME` 中从 npm 安装
    `dsh-deeppilot@0.9.15`，用真实 `0.2.2-rc.1` 宿主启动：插件自有端口 `/phone/health`
    返回 200，`serverVersion` 为 `0.9.15`、`protocolVersion` 2、`dataPlane: true`，
    日志显示按需完成通知工具已注册；GitHub Release 在这一步通过后才公开并标记 Latest。

14. `0.9.16` 的实际发布结果（2026-11-06）：PR #43 压缩合并为 `1515b7b`，`main` 上 CI（`42170870772`）、
    CodeQL（`42170870769`）、helper 构建（`42170870802`）均绿；附注标签 `v0.9.16` 指向
    `1515b7b7059be850e6abf15071b1a5075e5bfd27`。`publish.yml` 运行 `42171736739`（`latest`）整次为绿，
    **首次直接公开**，未进入 staged 区。注册表 `latest = 0.9.16`，来源证明类型为
    `https://slsa.dev/provenance/v1`；69 个条目、解包 131,743,027 字节。随后在全新隔离 `DSH_HOME` 中从 npm
    安装 `dsh-deeppilot@0.9.16`，用真实 `0.2.2-rc.1` 宿主启动：`/phone/health` 返回 200，`serverVersion`
    为 `0.9.16`、`protocolVersion` 2、`dataPlane: true`，补丁未写 `local.enabled` 时局域网监听照常上线；
    GitHub Release 在这一步通过后才公开并标记 Latest。

15. `0.9.17` 的实际发布结果（2026-11-07）：功能提交 `b64d3d7` 与发布提交 `c6b9b76` 一起推到
    `main`，CI（`42350766805`，8 分 19 秒）与 CodeQL（`42350766768`，3 分 30 秒）均绿；
    附注标签 `v0.9.17` 指向 `c6b9b76dbfcb96767e2a51eba090b093bbbcfa60`。`publish.yml`
    运行 `42351492324`（`latest`，11 分 33 秒）整次为绿，直接公开、未进入 staged 区：
    发布步骤输出 `Publishing to … with tag latest and public access` 与
    `+ dsh-deeppilot@0.9.17`，来源证明写入 Sigstore（logIndex `3732498541`）。注册表
    `latest = 0.9.17`；tarball SHA1 `c39823120f70aabaa100fa4f20605916fe45bfec`、69 个条目、
    解包 131,808,021 字节，与本地 `npm pack --dry-run` 一致；来源证明类型为
    `https://slsa.dev/provenance/v1`。**可见性延迟仍存在**：末尾核对第 16 次（约 4.5 分钟）
    才通过，随后 `dsh plugin add` 首次取压缩包仍报 HTTP 404，待 tarball 返回 200 后安装
    成功（与第 10 条同形态，安装验证必须带重试）。随后在全新隔离 `DSH_HOME` 中以 registry
    精确 spec 安装 `dsh-deeppilot@0.9.17`（非 link），补丁把局域网端口改到 3598 以避开本机
    已占用的 3098，用真实 `0.2.2-rc.1` 宿主启动：`/phone/health` 返回 200，`serverVersion`
    为 `0.9.17`、`protocolVersion` 2、`dataPlane: true`、`local.phase: online`；停掉宿主后
    3597/3598 端口均释放。GitHub Release 在这一步通过后才公开并标记 Latest。

16. `0.9.18` 的实际发布结果（2026-11-07）：功能提交 `139909c` 与发布提交 `44db01b` 一起推到
    `main`，CI（`42387715044`）与 CodeQL（`42387715017`）均绿；附注标签 `v0.9.18` 指向
    `44db01b`。`publish.yml` 运行 `42388432312`（`latest`）26 个步骤整次为绿，直接公开、
    未进入 staged 区。注册表 `latest = 0.9.18`；tarball SHA1
    `59b462cecd75b251911ec1e1ff14cf16af160b56`、69 个条目、解包 131,892,637 字节，与本地
    `npm pack --dry-run` 一致；来源证明类型为 `https://slsa.dev/provenance/v1`（工作流末尾
    核对步骤已验签）。本次注册表可见性正常：末尾核对一次通过，安装验证首次拉取即成功，
    未再出现 0.9.6～0.9.17 的 404 重试窗口。随后在全新隔离 `DSH_HOME`
    （`/tmp/dsh-verify-0.9.18`）中以 registry 精确 spec 安装 `dsh-deeppilot@0.9.18`
    （非 link），补丁把局域网端口改到 3598 以避开本机已占用的 3098，用真实 `0.2.2-rc.1`
    宿主（web 端口取 0 避开 3080）启动：`/phone/health` 返回 200，`serverVersion` 为
    `0.9.18`、`protocolVersion` 2、`dataPlane: true`、`local.phase: online`（端口 3598）；
    停掉宿主后 3597/3598 端口均释放。GitHub Release 在这一步通过后才公开并标记 Latest。
    **环境备注**：本机 `~/.npm/_cacache` 存在 root 所有文件，`npx`/`npm view`/
    `npm pack` 报 EPERM；本次以 `npm_config_cache=<临时目录>` 绕过，未改动缓存属主。
    后续在本机执行发布前检查时同样需要该绕法。

15. `0.9.24-alpha.1`（2026-11-16）按用户要求仅公开 npm `alpha`，不创建任何 GitHub Release/草稿。源码是测试分支 `fix/independent-phone-directory-browser` 的 `f9f2f62`，附注标签 `v0.9.24-alpha.1`；正式版仍要求 main 祖先，预发布版新增“已推送分支的确切分支头”检查，未合并 main。CI `43778004434`、CodeQL `43778004452`、OIDC 发布 `43778860268` 均成功；`latest` 保持 `0.9.23`，`alpha` 指向本版。公网元数据与包下载经历短暂 404 重试后可用，未重复上传。实际下载为 72 项、51,698,747 字节；包完整性、来源证明中的提交/标签/invocation/subject 摘要均一致。随后使用 DSH `0.2.2-rc.3` + pnpm `11.28.5` 在独立配置中从 npm 原版 `0.9.23` 真实热更新到本版，19/19 验收通过；运行版本正确、目录/工作区/鉴权/权限正常，所有监听释放。证据见 [npm 测试版验证](verification/npm-0.9.24-alpha.1.json)。

16. `0.9.24`（2026-11-16）是首个走“预发布版→正式版”全流程的版本：先由 `0.9.24-alpha.1` 交付手测，用户确认无问题后把测试分支 fast-forward 合并进 `main`，再在发布提交 `533f8d6` 上打 `v0.9.24`。CI `43796851135`、CodeQL `43796851138` 全绿，`publish.yml` 运行 `43797599734` 以 `latest` 发布成功，`alpha` 保持 `0.9.24-alpha.1`。72 项、51,700,196 字节，来源证明校验通过；随后从 npm 精确升级 `0.9.23 → 0.9.24`，19/19 验收通过。GitHub Release 在 npm 可安装后发布，未留草稿。证据见 [0.9.24 验证](verification/npm-0.9.24.json)。

