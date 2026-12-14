# dsh-user-manager

English | [简体中文](./README.md)

A multi-user management and per-user session isolation plugin for **DeepSeek Harness (dsh)**. It provides a light-theme login page with customizable system title and logo upload, local database (SQLite / MySQL / PostgreSQL) and LDAP authentication, per-user session and event-stream isolation, and an in-app admin console inside DSH Settings.

## Features

- **Multi-user Authentication**: Supports local database (`sqlite` out of the box—uses `better-sqlite3` when available and automatically falls back to Node.js built-in `node:sqlite` on Node 22.5+/24 with zero native build dependencies; `mysql` and `postgres` also supported) and LDAP directories.
- **Per-user Session Isolation**: Gates `/api/*` RPC calls and real-time event streams (SSE / WebSocket) so each user only sees their own sessions and workspaces, while restricting admin-only methods.
- **Role-based Access Control**: Supports `admin` and `user` roles. Admins manage users, directory settings, and login branding inside DSH Settings; regular users can only change their own password and sign out.
- **Unified Light UI & Custom Branding**: Login page, login overlay, Settings admin panel, and the "My Password" popup share a clean light theme aligned with DeepSeek Harness. Admins can customize the login system name and upload a custom logo (PNG/JPG/WebP/SVG/GIF/ICO, up to 512KB).

## Screenshots

### 1. Light Login Page (Custom Title & Logo)
![Login Page](docs/images/01-login-page.png)

### 2. Admin Home View
![Admin Home](docs/images/02-admin-home.png)

### 3. Settings · User List
![User List](docs/images/03-settings-users.png)

### 4. Settings · Login Page Branding & Logo Upload
![Login Page Settings](docs/images/04-settings-login-page.png)

### 5. Regular User View (Isolated Workspace & Password Popup)
![Regular User View](docs/images/05-user-lisi-home.png)

## Installation

### Via GitHub Release Tarball (Recommended)

```bash
dsh plugin --profile web add https://github.com/flying-viber/dsh-user-manager/releases/download/v1.1.0/dsh-user-manager-1.1.0.tgz
```

### Via GitHub Repository

```bash
dsh plugin --profile web add github:flying-viber/dsh-user-manager
```

Restart `dsh` after installation.

## Quick Start

1. Optionally set bootstrap admin environment variables:
   ```bash
   export DSH_ADMIN_USERNAME=admin
   export DSH_ADMIN_PASSWORD='YourStrongPassword'
   ```
2. Open DSH Web UI (or `/user-manager/login.html`) and sign in as an administrator.
3. Open **Settings → User Management** to create users, configure SQLite/MySQL/Postgres/LDAP, or customize the login page title and logo.

## Configuration

| Option | Default | Description |
| :--- | :--- | :--- |
| `mode` | `database` | User directory mode: `database` or `ldap` |
| `database.engine` | `sqlite` | Database engine: `sqlite`, `mysql`, or `postgres` |
| `database.filename` | `$DSH_HOME/dsh-users.sqlite` | SQLite database file path |
| `auth.sessionTtlSeconds` | `43200` (12h) | Session cookie TTL in seconds |
| `auth.cookieName` | `dsh_user` | Session cookie name |
| `auth.unownedSessions` | `admin` | Visibility of pre-existing unowned sessions: `admin`, `everyone`, or `none` |
| `enforce` | `true` | Enable `/api` authorization and session isolation |
| `loginGate` | `true` | Show frontend login overlay when unauthenticated |

## Compatibility

- DeepSeek Harness (`dsh`): `0.2.2-rc.3`+ (Node.js >= 22.5 / 24 recommended)

## Credits & License

Forked and enhanced from [awol2005ex3/dsh-user-manager](https://github.com/awol2005ex3/dsh-user-manager). Licensed under the [MIT License](./LICENSE).
