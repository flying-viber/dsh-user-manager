# dsh-user-manager

[English](./README.en.md) | 简体中文

面向 **DeepSeek Harness (dsh)** 的多用户管理与会话隔离插件：提供浅色现代登录页（支持自定义系统名称与上传 Logo 图标）、本地数据库（SQLite / MySQL / PostgreSQL）与 LDAP 目录认证、按用户隔离会话列表与实时事件流，以及内嵌于 DSH 设置页的管理员控制台。

## 核心功能

- **多用户认证**：支持本地数据库（SQLite 开箱即用，优先使用 `better-sqlite3`，缺失时自动降级到 Node 22.5+/24 内置 `node:sqlite`，零原生编译依赖；亦支持 MySQL / PostgreSQL）与 LDAP 目录服务。
- **按用户会话隔离**：接管 `/api/*` 与实时事件流（SSE / WebSocket），确保普通用户仅能访问自己的会话与工作区；管理员专享方法受权限拦截。
- **角色权限分级**：支持 `admin`（管理员）与 `user`（普通用户）。管理员可在设置页管理用户、切换用户库与自定义登录页；普通用户仅可修改本人密码与退出登录，无权访问用户管理接口。
- **浅色统一 UI 与品牌定制**：登录页、前端登录遮罩、设置页用户管理面板及底部「我的密码」弹窗均采用与 DeepSeek Harness 一致的浅色设计风格；管理员可在「登录页设置」中自定义系统名称并上传 Logo 图标（支持 PNG/JPG/WebP/SVG/GIF/ICO，512KB 以内）。

## 界面预览

### 1. 浅色登录页（支持自定义系统名称与 Logo）
<img width="1563" height="1351" alt="image" src="https://github.com/user-attachments/assets/ec3bce5e-3b7a-410b-81af-f07ba98e9276" />

### 2. 管理员登录后视图
![管理员首页](docs/images/02-admin-home.png)

### 3. 设置页 · 登录页设置（自定义系统名与上传 Logo）
![登录页设置](docs/images/04-settings-login-page.png)

### 4. 普通用户登录后视图（会话隔离 + 我的密码弹窗）
![普通用户视图](docs/images/05-user-lisi-home.png)

## 安装

### 方式一：通过 GitHub Release 离线包安装（推荐）

```bash
dsh plugin --profile web add https://github.com/flying-viber/dsh-user-manager/releases/download/v1.1.0/dsh-user-manager-1.1.0.tgz
```

### 方式二：通过 GitHub 仓库安装

```bash
dsh plugin --profile web add github:flying-viber/dsh-user-manager
```

安装后重启 `dsh` 即可生效。

## 快速上手

### 1. 配置兜底管理员环境变量（首次启动推荐）

```bash
export DSH_ADMIN_USERNAME=admin
export DSH_ADMIN_PASSWORD='YourStrongPassword'
```

### 2. 登录与管理用户

1. 打开 DSH Web 界面（未登录时自动弹出浅色登录遮罩，也可直接访问 `/user-manager/login.html`）。
2. 使用管理员账号登录后，打开 DSH **设置 → 用户管理**：
   - **用户列表**：查看所有用户，支持切换角色（管理员/普通）、启用/停用、删除。
   - **新建用户**：填写用户名、显示名、初始密码（至少 6 位）与角色。
   - **用户库配置**：在线切换 SQLite / MySQL / PostgreSQL 或 LDAP 配置。
   - **登录页设置**：自定义登录页系统名称，上传/预览/重置自定义 Logo 图标。
3. 所有用户均可通过左下角 **我的密码** 按钮修改本人密码或退出登录。

## 主要配置项

| 配置项 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `mode` | `database` | 用户来源：`database`（本地数据库）或 `ldap`（目录服务） |
| `database.engine` | `sqlite` | 数据库引擎：`sqlite` / `mysql` / `postgres` |
| `database.filename` | `$DSH_HOME/dsh-users.sqlite` | SQLite 数据库文件路径 |
| `auth.sessionTtlSeconds` | `43200`（12 小时） | 登录态 Cookie 有效期（秒） |
| `auth.cookieName` | `dsh_user` | 登录态 Cookie 名称 |
| `auth.unownedSessions` | `admin` | 插件启用前无主历史会话的可见性：`admin` / `everyone` / `none` |
| `enforce` | `true` | 是否启用 `/api` 鉴权与会话隔离 |
| `loginGate` | `true` | 未登录时是否显示前端登录遮罩 |

## 环境变量

| 变量名 | 说明 |
| :--- | :--- |
| `DSH_ADMIN_USERNAME` | 本地兜底管理员用户名 |
| `DSH_ADMIN_PASSWORD` | 本地兜底管理员明文口令（与 `DSH_ADMIN_PASSWORD_HASH` 二选一） |
| `DSH_ADMIN_PASSWORD_HASH` | 本地兜底管理员口令哈希 |
| `DSH_SESSION_SECRET` | 登录态签名密钥（缺省时每次启动随机生成） |

## 兼容版本

- DeepSeek Harness (`dsh`): `0.2.2-rc.3` 及以上（Node.js >= 22.5 / 24 推荐）

## 变更记录

### v1.1.0
- 全新浅色大气登录页与前端登录遮罩，支持密码显隐切换与自定义品牌展示。
- 「登录页设置」新增自定义 Logo 图标上传、实时预览与一键恢复默认。
- 统一设置页、用户列表表格与底部「我的密码 / 退出登录」弹窗为浅色风格并修复排版挤压。
- SQLite 驱动新增 Node 内置 `node:sqlite` 自动降级，Docker / Alpine 环境下零原生编译依赖即可新建用户。
- 口令最小长度调整为 6 位。

## 致谢与许可

基于 [awol2005ex3/dsh-user-manager](https://github.com/awol2005ex3/dsh-user-manager) 二次开发与优化，遵循 [MIT License](./LICENSE)。
