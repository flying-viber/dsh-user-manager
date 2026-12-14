/**
 * 用户管理插件 · 浏览器端 bundle 模块体。
 *
 * 构建契约（deepseek-harness packages/client/tsdown.client.ts 的闭包工厂格式）：
 * 本文件经 tsc 编译后，由 scripts/wrap-client.mjs 包上
 *   banner: window.__ModuleLoader__.load({ id, factory: (require) => {
 *   intro : var module = { exports: {} }; var exports = module.exports;
 *   footer: return module.exports; } });
 * 成为惰性 CJS bundle。副作用全部位于工厂闭包内。
 *
 * 本文件刻意不含任何 import/export 语句（除结尾的 module.exports 赋值），
 * 且不使用 TS 特有语法（enum / namespace / 参数属性 / satisfies），
 * 以便 tsc 产出的是可直接执行的经典脚本。
 *
 * 功能：
 *   1. 登录遮罩 —— 未登录时盖住应用，登录成功后刷新页面；
 *   2. 管理员设置页 —— 参照 dsh-logo-custom 的 slots 写法，把
 *        · 用户列表（管理员）
 *        · 新建用户（管理员）
 *        · 用户库配置（管理员）
 *      作为一个 section 注册进 DSH 自带设置页（无槽位时回退到设置页 DOM 挂载）；
 *   3. 我的密码（所有人）—— 仍用左下角浮动小按钮打开的弹出面板。
 */

var PLUGIN_ID = 'dsh-user-manager'
var ENDPOINT_ME = '/user-manager/me'

/** 构建外壳（scripts/wrap-client.mjs 的 intro）注入的 CJS 语义，仅类型层面使用。 */
declare const module: { exports: unknown }
/** 闭包工厂的 require 形参（运行时由 __ModuleLoader__ 注入），用于惰性取宿主已注册的 react。 */
declare function require(id: string): unknown

/** 浏览器全局的窄访问面。 */
var win = window as unknown as {
  __dshUserManagerMounted?: boolean
  __dshUserManagerLoginGateDisabled?: boolean
  __dshUserManagerSystemName?: string
  __dshUserManagerLogoDataUrl?: string
}
var doc = document

/* ── DOM 工具 ── */

interface ElProps { style?: string; [key: string]: unknown }

function el(tag: string, props?: ElProps, children?: (Node | string)[]): HTMLElement {
  var node = doc.createElement(tag)
  if (props) {
    for (var key in props) {
      if (!Object.prototype.hasOwnProperty.call(props, key)) continue
      if (key === 'style') node.setAttribute('style', props[key] as string)
      else (node as unknown as Record<string, unknown>)[key] = props[key]
    }
  }
  if (children) {
    for (var i = 0; i < children.length; i++) {
      var child: Node | string = children[i] as Node | string
      node.append(typeof child === 'string' ? doc.createTextNode(child) : child)
    }
  }
  return node
}

/** 表单控件的窄面：只用得到这些成员。 */
interface FieldElement extends HTMLElement {
  value: string
  disabled: boolean
  checked?: boolean
  cssText?: string
}

function input(placeholder: string, type: string, value: string): FieldElement {
  return el('input', {
    type: type,
    value: value,
    placeholder: placeholder,
    style: INPUT_CSS,
  }) as unknown as FieldElement
}

function button(label: string, onClick: () => void, primary?: boolean): FieldElement {
  var btn = el('button', {
    type: 'button',
    textContent: label,
    style: BTN_CSS + (primary === true ? PRIMARY_CSS : ''),
  }) as unknown as FieldElement
  btn.addEventListener('click', function (e: Event) {
    e.preventDefault()
    e.stopPropagation()
    onClick()
  })
  return btn
}

function field(labelText: string, node: HTMLElement): HTMLElement {
  return el('label', { style: 'display:block;margin-bottom:14px;font-size:13px;font-weight:500;color:#334155;' }, [
    el('div', { textContent: labelText, style: 'margin-bottom:6px;' }),
    node,
  ])
}

function row(children: (Node | string)[], gap: string): HTMLElement {
  return el('div', { style: 'display:flex;gap:' + gap + ';align-items:center;flex-wrap:wrap;' }, children)
}

/* ── 样式（与 DeepSeek Harness 浅色主题统一） ── */

var INPUT_CSS = [
  'width:100%;box-sizing:border-box;padding:9px 12px;background:#f8fafc;',
  'border:1px solid #e2e8f0;border-radius:10px;color:#0f172a;font-size:13px;line-height:1.4;outline:none;',
  'transition:border-color .15s ease,background-color .15s ease,box-shadow .15s ease;',
].join('')

var BTN_CSS = [
  'padding:7px 14px;font-size:13px;font-weight:500;cursor:pointer;border-radius:9px;',
  'border:1px solid #e2e8f0;background:#ffffff;color:#1e293b;white-space:nowrap;',
  'transition:background-color .15s ease,border-color .15s ease;',
].join('')

var PRIMARY_CSS = 'background:#4d6bfe;border-color:#4d6bfe;color:#ffffff;'

var PANEL_CSS = [
  'position:fixed;left:16px;bottom:64px;z-index:2147483646;width:440px;max-width:calc(100vw - 32px);max-height:78vh;',
  'overflow:auto;background:#ffffff;color:#0f172a;border:1px solid rgba(15,23,42,.09);border-radius:16px;',
  'box-shadow:0 16px 40px rgba(15,23,42,.12),0 2px 8px rgba(15,23,42,.04);padding:20px;',
  'font:13px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;',
].join('')

/** 内嵌进 DSH 设置页 section 时的容器样式（浅色通透，铺满设置页内容区）。 */
var SECTION_CSS = [
  'position:relative;box-sizing:border-box;width:100%;',
  'background:#ffffff;color:#0f172a;border:1px solid rgba(15,23,42,.08);border-radius:14px;',
  'box-shadow:0 2px 10px rgba(15,23,42,.03);padding:20px 22px;margin:4px 0;',
  'font:13px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;',
].join('')

var NAV_CSS = 'display:flex;gap:4px;border-bottom:1px solid #e2e8f0;margin:10px 0 18px;flex-wrap:wrap;'
var NAV_ITEM_CSS = 'padding:8px 14px;font-size:13px;font-weight:500;cursor:pointer;border:none;background:transparent;' +
  'color:#64748b;border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .15s ease,border-color .15s ease;'
var NAV_ACTIVE_CSS = 'color:#4d6bfe;border-bottom-color:#4d6bfe;'
var PAGE_TITLE_CSS = 'font-weight:600;font-size:16px;color:#0f172a;margin:0 0 4px;'

var SIDEBAR_BTN_CSS = [
  'display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;',
  'margin:4px 0;padding:8px 10px;font-size:13px;font-weight:500;cursor:pointer;',
  'border:1px solid #e2e8f0;background:#ffffff;color:#1e293b;',
  'border-radius:9px;',
].join('')

var FLOAT_BTN_CSS = [
  'position:fixed;left:16px;bottom:16px;z-index:2147483647;padding:9px 14px;',
  'font-size:13px;font-weight:500;background:#ffffff;color:#1e293b;',
  'border:1px solid #e2e8f0;border-radius:10px;',
  'box-shadow:0 4px 14px rgba(15,23,42,.10);margin:0;cursor:pointer;',
].join('')

/* ── 接口与请求 ── */

interface UserRecord {
  id: string
  username: string
  displayName: string
  role: string
  disabled: boolean
  source: string
  createdAt: string
}

interface MeResponse {
  ok: boolean
  user?: { userId: string; username: string; displayName: string; role: string }
  mode?: string
  enforce?: boolean
  error?: string
}

interface ConnectionResponse {
  ok: boolean
  mode: string
  database?: Record<string, unknown>
  ldap?: Record<string, unknown>
  writable?: boolean
  error?: string
}

/** 一个页面视图：自身 DOM + 可选刷新（进入该页时调用）。 */
interface PageView {
  el: HTMLElement
  refresh?: () => Promise<void> | void
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function post(endpoint: string, body: unknown): Promise<unknown> {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then(function (r) {
    return r.json().then(function (d: unknown) {
      var data = d as { ok?: boolean; error?: string }
      if (r.status !== 200 || data.ok !== true) {
        throw new Error(data.error || ('请求失败（' + r.status + '）'))
      }
      return d
    })
  })
}

function get(endpoint: string): Promise<unknown> {
  return fetch(endpoint, { headers: { accept: 'application/json' } }).then(function (r) {
    return r.json()
  })
}

/* ── 登录遮罩 ── */

var LOGIN_STYLE_ID = 'dsh-user-manager-login-style'
var LOGIN_STYLESHEET = [
  '#dsh-user-manager-overlay{',
  '  position:fixed;inset:0;z-index:2147483645;display:flex;align-items:center;justify-content:center;',
  '  padding:24px;box-sizing:border-box;color-scheme:light;',
  '  background-color:#f6f8fc;',
  '  background-image:radial-gradient(64% 52% at 50% -8%,rgba(77,107,254,.12) 0%,rgba(77,107,254,0) 100%),',
  '    radial-gradient(42% 40% at 88% 92%,rgba(56,189,248,.09) 0%,rgba(56,189,248,0) 100%);',
  '  color:#0f172a;',
  '  font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;',
  '  -webkit-font-smoothing:antialiased;',
  '}',
  '#dsh-user-manager-overlay *{box-sizing:border-box;}',
  '.dsh-um-shell{width:100%;max-width:440px;display:flex;flex-direction:column;align-items:center;}',
  '.dsh-um-card{',
  '  width:100%;padding:44px 40px 36px;background:rgba(255,255,255,.96);',
  '  border:1px solid rgba(15,23,42,.08);border-radius:20px;',
  '  box-shadow:0 20px 50px rgba(15,23,42,.06),0 2px 8px rgba(15,23,42,.03);',
  '  backdrop-filter:blur(12px);',
  '}',
  '.dsh-um-brand{display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:32px;}',
  '.dsh-um-logo{',
  '  width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;',
  '  background:linear-gradient(135deg,#4d6bfe 0%,#3b82f6 100%);',
  '  box-shadow:0 10px 24px rgba(77,107,254,.26);margin-bottom:18px;color:#fff;overflow:hidden;',
  '}',
  '.dsh-um-logo.has-custom{background:#fff;border:1px solid rgba(15,23,42,.08);box-shadow:0 8px 20px rgba(15,23,42,.08);padding:4px;}',
  '.dsh-um-logo-img{width:100%;height:100%;object-fit:contain;display:block;border-radius:10px;}',
  '.dsh-um-title{margin:0 0 6px;font-size:24px;font-weight:600;letter-spacing:-.02em;color:#0f172a;line-height:1.3;}',
  '.dsh-um-sub{margin:0;font-size:14px;color:#64748b;}',
  '.dsh-um-field{margin-bottom:18px;}',
  '.dsh-um-label{display:block;margin-bottom:7px;font-size:13px;font-weight:500;color:#334155;}',
  '.dsh-um-input-wrap{position:relative;}',
  '.dsh-um-input{',
  '  width:100%;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;',
  '  color:#0f172a;font-size:15px;line-height:1.4;outline:none;',
  '  transition:border-color .18s ease,background-color .18s ease,box-shadow .18s ease;',
  '}',
  '.dsh-um-input::placeholder{color:#94a3b8;}',
  '.dsh-um-input:hover{border-color:#cbd5e1;}',
  '.dsh-um-input:focus{background:#fff;border-color:#4d6bfe;box-shadow:0 0 0 4px rgba(77,107,254,.14);}',
  '.dsh-um-pw{padding-right:44px;}',
  '.dsh-um-pw-btn{',
  '  position:absolute;right:10px;top:50%;transform:translateY(-50%);width:30px;height:30px;',
  '  display:flex;align-items:center;justify-content:center;border:none;background:transparent;',
  '  color:#94a3b8;border-radius:8px;cursor:pointer;padding:0;transition:color .15s ease,background-color .15s ease;',
  '}',
  '.dsh-um-pw-btn:hover{color:#475569;background:rgba(15,23,42,.05);}',
  '.dsh-um-submit{',
  '  width:100%;margin-top:8px;padding:13px 16px;font-size:15px;font-weight:500;letter-spacing:.01em;',
  '  cursor:pointer;background:linear-gradient(135deg,#4d6bfe 0%,#3b5bfe 100%);color:#fff;',
  '  border:none;border-radius:12px;box-shadow:0 8px 20px rgba(77,107,254,.24);',
  '  transition:transform .15s ease,box-shadow .15s ease,filter .15s ease;',
  '}',
  '.dsh-um-submit:hover:not(:disabled){filter:brightness(1.04);box-shadow:0 10px 24px rgba(77,107,254,.30);transform:translateY(-1px);}',
  '.dsh-um-submit:active:not(:disabled){transform:translateY(0);}',
  '.dsh-um-submit:disabled{background:#94a3b8;box-shadow:none;cursor:not-allowed;transform:none;}',
  '.dsh-um-err{',
  '  margin-top:16px;padding:10px 12px;border-radius:10px;font-size:13px;line-height:1.5;',
  '  color:#dc2626;background:#fef2f2;border:1px solid #fecaca;display:none;',
  '}',
  '.dsh-um-err.show{display:block;}',
  '.dsh-um-foot{margin-top:22px;font-size:12px;color:#94a3b8;text-align:center;}',
  '@media (max-width:480px){.dsh-um-card{padding:34px 24px 28px;border-radius:16px;}}',
].join('')

function ensureLoginStyle(): void {
  if (doc.getElementById(LOGIN_STYLE_ID) !== null) return
  var style = doc.createElement('style')
  style.id = LOGIN_STYLE_ID
  style.textContent = LOGIN_STYLESHEET
  ;(doc.head || doc.documentElement).appendChild(style)
}

function showLoginOverlay(): void {
  if (doc.getElementById('dsh-user-manager-overlay') !== null) return
  ensureLoginStyle()

  var error = el('div', { className: 'dsh-um-err' })
  error.setAttribute('role', 'alert')

  function showErr(msg: string): void {
    error.textContent = msg
    error.className = msg ? 'dsh-um-err show' : 'dsh-um-err'
  }

  var username = el('input', {
    className: 'dsh-um-input',
    type: 'text',
    name: 'username',
    autocomplete: 'username',
    placeholder: '请输入用户名',
  }) as unknown as FieldElement

  var password = el('input', {
    className: 'dsh-um-input dsh-um-pw',
    type: 'password',
    name: 'password',
    autocomplete: 'current-password',
    placeholder: '请输入密码',
  }) as unknown as FieldElement

  var pwToggle = el('button', {
    className: 'dsh-um-pw-btn',
    type: 'button',
    title: '显示或隐藏密码',
  })
  pwToggle.setAttribute('aria-label', '显示或隐藏密码')
  pwToggle.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
  pwToggle.addEventListener('click', function (e: Event) {
    e.preventDefault()
    ;(password as unknown as HTMLInputElement).type =
      (password as unknown as HTMLInputElement).type === 'password' ? 'text' : 'password'
  })

  var submit = el('button', {
    className: 'dsh-um-submit',
    type: 'submit',
    textContent: '登录',
  }) as unknown as FieldElement

  var form = el('form', { autocomplete: 'on' }, [
    el('div', { className: 'dsh-um-field' }, [
      el('label', { className: 'dsh-um-label', textContent: '用户名' }),
      el('div', { className: 'dsh-um-input-wrap' }, [username]),
    ]),
    el('div', { className: 'dsh-um-field' }, [
      el('label', { className: 'dsh-um-label', textContent: '密码' }),
      el('div', { className: 'dsh-um-input-wrap' }, [password, pwToggle]),
    ]),
    submit,
    error,
  ])

  form.addEventListener('submit', function (e: Event) {
    e.preventDefault()
    showErr('')
    submit.disabled = true
    submit.textContent = '正在登录…'
    post('/user-manager/login', { username: username.value, password: password.value })
      .then(function () {
        // 应用已带着失效的登录态初始化过，刷新最干净。
        location.reload()
      })
      .catch(function (err: unknown) {
        showErr(messageOf(err))
        submit.disabled = false
        submit.textContent = '登录'
      })
  })

  var DEFAULT_LOGO_SVG = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12L20 7.5M12 12V21M12 12L4 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  var logo = el('div', { className: 'dsh-um-logo' })
  logo.setAttribute('aria-hidden', 'true')
  function applyLogo(dataUrl: string | undefined): void {
    if (dataUrl && dataUrl.indexOf('data:image/') === 0) {
      logo.className = 'dsh-um-logo has-custom'
      logo.replaceChildren(el('img', { className: 'dsh-um-logo-img', src: dataUrl, alt: 'logo' }))
    } else {
      logo.className = 'dsh-um-logo'
      logo.innerHTML = DEFAULT_LOGO_SVG
    }
  }
  applyLogo(win.__dshUserManagerLogoDataUrl)

  var titleEl = el('h1', {
    className: 'dsh-um-title',
    textContent: win.__dshUserManagerSystemName || 'DeepSeek Harness',
  })
  fetch('/user-manager/branding', { headers: { accept: 'application/json' } })
    .then(function (r) { return r.json() as Promise<{ ok?: boolean; systemName?: string; logoDataUrl?: string }> })
    .then(function (d) {
      if (d && d.ok) {
        if (d.systemName) {
          win.__dshUserManagerSystemName = d.systemName
          titleEl.textContent = d.systemName
        }
        if (typeof d.logoDataUrl === 'string') {
          win.__dshUserManagerLogoDataUrl = d.logoDataUrl
          applyLogo(d.logoDataUrl)
        }
      }
    })
    .catch(function () { /* 忽略网络错误，保持默认标题 */ })

  var card = el('div', { className: 'dsh-um-card' }, [
    el('div', { className: 'dsh-um-brand' }, [
      logo,
      titleEl,
      el('p', { className: 'dsh-um-sub', textContent: '登录以进入你的专属会话空间' }),
    ]),
    form,
  ])

  var shell = el('div', { className: 'dsh-um-shell' }, [
    card,
    el('div', { className: 'dsh-um-foot', textContent: '多用户会话隔离 · 安全登录' }),
  ])

  var overlay = el('div', { id: 'dsh-user-manager-overlay' }, [shell])
  doc.body.append(overlay)
  ;(username as unknown as HTMLInputElement).focus()
}

/* ── 页面：用户列表（管理员） ── */

function buildUserListPage(onChanged: () => void): PageView {
  var status = el('div', { style: 'margin:0 0 10px;min-height:18px;color:#64748b;font-size:12px;' })
  var userList = el('div', { style: 'border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#ffffff;' })
  var users: UserRecord[] = []

  function renderUsers(): void {
    userList.replaceChildren()
    if (users.length === 0) {
      userList.append(el('div', { textContent: '暂无用户', style: 'padding:20px;text-align:center;color:#94a3b8;font-size:13px;' }))
      return
    }
    userList.append(el('div', {
      style: 'display:flex;align-items:center;gap:12px;padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:600;color:#475569;',
    }, [
      el('div', { textContent: '用户名', style: 'flex:2;min-width:120px;' }),
      el('div', { textContent: '角色', style: 'width:72px;' }),
      el('div', { textContent: '来源', style: 'width:72px;' }),
      el('div', { textContent: '操作', style: 'width:210px;text-align:right;' }),
    ]))

    for (var i = 0; i < users.length; i++) {
      (function (u: UserRecord, isLast: boolean) {
        var smallBtn = 'padding:4px 10px;font-size:12px;font-weight:500;cursor:pointer;border-radius:7px;border:1px solid #e2e8f0;background:#ffffff;color:#334155;white-space:nowrap;'
        var roleBtn = button(u.role === 'admin' ? '设为普通' : '设为管理', function () {
          post('/user-manager/user/update', { id: u.id, role: u.role === 'admin' ? 'user' : 'admin' })
            .then(function () { return refresh() }).then(function () { status.textContent = '已更新 ' + u.username })
            .catch(function (err) { status.textContent = '错误：' + messageOf(err) })
        })
        roleBtn.style.cssText = smallBtn
        var toggleBtn = button(u.disabled ? '启用' : '停用', function () {
          post('/user-manager/user/update', { id: u.id, disabled: !u.disabled })
            .then(function () { return refresh() }).then(function () { status.textContent = '已更新 ' + u.username })
            .catch(function (err) { status.textContent = '错误：' + messageOf(err) })
        })
        toggleBtn.style.cssText = smallBtn
        var delBtn = button('删除', function () {
          if (!window.confirm('删除用户 ' + u.username + '？此操作不可撤销')) return
          post('/user-manager/user/delete', { id: u.id })
            .then(function () { return refresh() }).then(function () { status.textContent = '已删除 ' + u.username })
            .catch(function (err) { status.textContent = '错误：' + messageOf(err) })
        })
        delBtn.style.cssText = smallBtn + 'color:#dc2626;border-color:#fecaca;background:#fef2f2;'
        userList.append(el('div', {
          style: 'display:flex;align-items:center;gap:12px;padding:11px 14px;font-size:13px;color:#0f172a;'
            + (isLast ? '' : 'border-bottom:1px solid #f1f5f9;'),
        }, [
          el('div', {
            textContent: u.displayName + '（' + u.username + '）' + (u.disabled ? ' [停用]' : ''),
            style: 'flex:2;min-width:120px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
          }),
          el('div', { textContent: u.role === 'admin' ? '管理员' : '普通', style: 'width:72px;color:#475569;' }),
          el('div', { textContent: u.source === 'ldap' ? 'LDAP' : '数据库', style: 'width:72px;color:#64748b;' }),
          el('div', { style: 'width:210px;display:flex;gap:6px;justify-content:flex-end;flex-wrap:nowrap;' }, [roleBtn, toggleBtn, delBtn]),
        ]))
      })(users[i]!, i === users.length - 1)
    }
  }

  function refresh(): Promise<void> {
    return get('/user-manager/users').then(function (d: unknown) {
      var res = d as { ok?: boolean; users?: UserRecord[]; error?: string }
      if (res.ok !== true) throw new Error(res.error || '读取用户失败')
      users = res.users || []
      renderUsers()
      status.textContent = '共 ' + users.length + ' 个用户'
      onChanged()
    }).catch(function (err) {
      status.textContent = '错误：' + messageOf(err)
    })
  }

  var root = el('div', {}, [status, userList])
  return { el: root, refresh: refresh }
}

/* ── 页面：新建用户（管理员） ── */

function buildCreateUserPage(onCreated: () => void): PageView {
  var status = el('div', { style: 'margin:6px 0;min-height:18px;color:#8b919c;font-size:12px;' })

  var newName = input('用户名', 'text', '')
  var newDisplay = input('显示名（可选）', 'text', '')
  var newPass = input('初始密码（至少 8 位）', 'password', '')
  var newRole = el('select', { style: INPUT_CSS }, [
    el('option', { value: 'user', textContent: '普通用户' }),
    el('option', { value: 'admin', textContent: '管理员' }),
  ]) as unknown as FieldElement

  var createBtn = button('创建用户', function () {
    status.textContent = '创建中…'
    createBtn.disabled = true
    post('/user-manager/users', {
      username: newName.value.trim(),
      password: newPass.value,
      displayName: newDisplay.value.trim() || undefined,
      role: newRole.value,
    })
      .then(function () {
        newName.value = ''
        newDisplay.value = ''
        newPass.value = ''
        status.textContent = '已创建用户'
        onCreated()
      })
      .catch(function (err) { status.textContent = '错误：' + messageOf(err) })
      .finally(function () { createBtn.disabled = false })
  }, true)

  var root = el('div', {}, [
    el('div', { textContent: '填写新用户的登录名与初始口令。', style: 'font-size:12px;color:#8b919c;margin-bottom:10px;' }),
    field('用户名', newName),
    field('显示名', newDisplay),
    field('初始密码', newPass),
    field('角色', newRole),
    createBtn,
    status,
  ])
  return { el: root }
}

/* ── 页面：用户库配置（管理员） ── */

function buildConfigPage(onSaved: () => void): PageView {
  var status = el('div', { style: 'margin:6px 0;min-height:18px;color:#8b919c;font-size:12px;' })
  var connection: ConnectionResponse | null = null

  var modeSelect = el('select', { style: INPUT_CSS }, [
    el('option', { value: 'database', textContent: '数据库' }),
    el('option', { value: 'ldap', textContent: 'LDAP' }),
  ]) as unknown as FieldElement

  /* 数据库子表单 */
  var dbEngine = el('select', { style: INPUT_CSS }, [
    el('option', { value: 'sqlite', textContent: 'SQLite' }),
    el('option', { value: 'mysql', textContent: 'MySQL' }),
    el('option', { value: 'postgres', textContent: 'PostgreSQL' }),
  ]) as unknown as FieldElement
  var dbFile = input('dsh-users.sqlite', 'text', '')
  var dbHost = input('127.0.0.1', 'text', '')
  var dbPort = input('端口（留空用默认）', 'text', '')
  var dbName = input('库名', 'text', '')
  var dbUser = input('账号', 'text', '')
  var dbPass = input('口令', 'password', '')
  var dbSsl = el('input', { type: 'checkbox' }) as unknown as FieldElement

  var dbBox = el('div', {}, [
    field('引擎', dbEngine),
    field('SQLite 文件（相对 DSH_HOME）', dbFile),
    field('主机', dbHost),
    field('端口', dbPort),
    field('库名', dbName),
    field('账号', dbUser),
    field('口令', dbPass),
    row([dbSsl, el('span', { textContent: '使用 SSL', style: 'font-size:12px;' })], '6px'),
  ])

  /* LDAP 子表单 */
  var ldapUrl = input('ldap://host:389 或 ldaps://host:636', 'text', '')
  var ldapBindDn = input('CN=admin,DC=example,DC=com', 'text', '')
  var ldapBindPass = input('绑定口令', 'password', '')
  var ldapBase = input('OU=Users,DC=example,DC=com', 'text', '')
  var ldapFilter = input('(sAMAccountName={username})', 'text', '')
  var ldapDisplay = input('displayName', 'text', '')
  var ldapAdmins = el('textarea', {
    placeholder: '映射为管理员的 DN，一行一个',
    style: INPUT_CSS + 'min-height:56px;resize:vertical;',
  }) as unknown as FieldElement
  var ldapTls = el('input', { type: 'checkbox' }) as unknown as FieldElement

  var ldapBox = el('div', {}, [
    field('目录地址', ldapUrl),
    field('绑定 DN（留空则匿名）', ldapBindDn),
    field('绑定口令', ldapBindPass),
    field('基准 DN', ldapBase),
    field('登录名过滤模板', ldapFilter),
    field('显示名属性', ldapDisplay),
    field('管理员 DN 列表', ldapAdmins),
    row([ldapTls, el('span', { textContent: '校验证书', style: 'font-size:12px;' })], '6px'),
  ])

  var configBox = el('div', {})

  function applyMode(): void {
    configBox.replaceChildren()
    if (modeSelect.value === 'ldap') configBox.append(ldapBox)
    else configBox.append(dbBox)
  }
  modeSelect.addEventListener('change', applyMode)
  dbEngine.addEventListener('change', applyMode)

  function fillConnection(res: ConnectionResponse): void {
    connection = res
    modeSelect.value = res.mode === 'ldap' ? 'ldap' : 'database'
    var db = res.database || {}
    dbEngine.value = String(db.engine || 'sqlite')
    dbFile.value = String(db.filename || 'dsh-users.sqlite')
    dbHost.value = String(db.host || '127.0.0.1')
    dbPort.value = db.port === undefined || db.port === null ? '' : String(db.port)
    dbName.value = String(db.database || '')
    dbUser.value = String(db.user || '')
    dbPass.value = String(db.password || '')
    dbSsl.checked = db.ssl === true

    var ldap = res.ldap || {}
    ldapUrl.value = String(ldap.url || '')
    ldapBindDn.value = String(ldap.bindDn || '')
    ldapBindPass.value = String(ldap.bindPassword || '')
    ldapBase.value = String(ldap.searchBase || '')
    ldapFilter.value = String(ldap.searchFilter || '(sAMAccountName={username})')
    ldapDisplay.value = String(ldap.displayNameAttribute || 'displayName')
    var dns = ldap.adminDns
    ldapAdmins.value = Array.isArray(dns) ? dns.join('\n') : ''
    ldapTls.checked = ldap.tlsRejectUnauthorized !== false
    applyMode()
  }

  function collectBody(): unknown {
    if (modeSelect.value === 'ldap') {
      return {
        mode: 'ldap',
        ldap: {
          url: ldapUrl.value.trim(),
          bindDn: ldapBindDn.value.trim() || undefined,
          bindPassword: ldapBindPass.value || undefined,
          searchBase: ldapBase.value.trim(),
          searchFilter: ldapFilter.value.trim() || '(sAMAccountName={username})',
          displayNameAttribute: ldapDisplay.value.trim() || undefined,
          adminDns: ldapAdmins.value.split('\n').map(function (s) { return s.trim() }).filter(function (s) { return s !== '' }),
          tlsRejectUnauthorized: ldapTls.checked,
        },
      }
    }
    var engine = dbEngine.value
    var db: Record<string, unknown> = { engine: engine }
    if (engine === 'sqlite') {
      db.filename = dbFile.value.trim() || 'dsh-users.sqlite'
    } else {
      db.host = dbHost.value.trim()
      db.database = dbName.value.trim()
      db.user = dbUser.value.trim()
      if (dbPass.value !== '') db.password = dbPass.value
      if (dbPort.value.trim() !== '') db.port = Number(dbPort.value.trim())
      db.ssl = dbSsl.checked
    }
    return { mode: 'database', database: db }
  }

  var testBtn = button('测试连接', function () {
    status.textContent = '测试中…'
    post('/user-manager/connection/test', collectBody())
      .then(function (d: unknown) {
        var res = d as { users?: number; entries?: number }
        status.textContent = res.users === undefined
          ? ('连接成功，目录命中 ' + String(res.entries) + ' 条')
          : ('连接成功，已有 ' + res.users + ' 个用户')
      })
      .catch(function (err) { status.textContent = '错误：' + messageOf(err) })
  })

  var saveBtn = button('保存并切换', function () {
    status.textContent = '保存中…'
    post('/user-manager/connection', collectBody())
      .then(function () { status.textContent = '已切换用户库'; return refresh() })
      .then(function () { onSaved() })
      .catch(function (err) { status.textContent = '错误：' + messageOf(err) })
  }, true)

  var root = el('div', {}, [
    el('div', { textContent: '选择用户来源并填写连接信息，保存后即时切换。', style: 'font-size:12px;color:#8b919c;margin-bottom:10px;' }),
    field('模式', modeSelect),
    configBox,
    row([testBtn, saveBtn], '8px'),
    status,
  ])

  function refresh(): Promise<void> {
    return get('/user-manager/connection').then(function (d: unknown) {
      var res = d as ConnectionResponse
      if (res.ok !== true) throw new Error(res.error || '读取连接配置失败')
      fillConnection(res)
      var writable = res.writable !== false
      status.textContent = writable ? '当前可写入' : '当前为只读目录'
    }).catch(function (err) {
      status.textContent = '错误：' + messageOf(err)
    })
  }

  return { el: root, refresh: refresh }
}

/* ── 页面：我的密码（所有人） ── */

function buildPasswordPage(): PageView {
  var status = el('div', { style: 'margin:6px 0;min-height:18px;color:#8b919c;font-size:12px;' })
  var oldPass = input('当前密码', 'password', '')
  var nextPass = input('新密码（至少 8 位）', 'password', '')

  var passBtn = button('修改密码', function () {
    status.textContent = '修改中…'
    passBtn.disabled = true
    post('/user-manager/password', { currentPassword: oldPass.value, newPassword: nextPass.value })
      .then(function () {
        oldPass.value = ''
        nextPass.value = ''
        status.textContent = '密码已修改，请重新登录'
        setTimeout(function () { location.reload() }, 800)
      })
      .catch(function (err) { status.textContent = '错误：' + messageOf(err) })
      .finally(function () { passBtn.disabled = false })
  }, true)

  var root = el('div', {}, [
    el('div', { textContent: '修改你本人的登录口令。', style: 'font-size:12px;color:#8b919c;margin-bottom:10px;' }),
    field('当前密码', oldPass),
    field('新密码', nextPass),
    passBtn,
    status,
  ])
  return { el: root }
}

/* ── 管理员设置页 section（三页内嵌） ── */

interface SectionHandle {
  root: HTMLElement
  refresh: () => void
}

/** buildAdminSection / buildPasswordPopup 的入参：/me 返回的用户主体。 */
interface MeUser {
  userId: string
  username: string
  displayName: string
  role: string
}

function buildLoginPageSettings(): PageView {
  var root = el('div', { style: 'display:flex;flex-direction:column;gap:14px;' })
  var nameInput = el('input', {
    type: 'text',
    placeholder: '例如：财政智能助手（留空则恢复默认 DeepSeek Harness）',
    style: INPUT_CSS,
  }) as HTMLInputElement

  var currentLogoDataUrl = ''
  var previewBox = el('div', {
    style: 'width:52px;height:52px;border-radius:12px;border:1px solid #e2e8f0;background:#f8fafc;'
      + 'display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;padding:4px;box-sizing:border-box;',
  })
  function renderPreview(): void {
    if (currentLogoDataUrl && currentLogoDataUrl.indexOf('data:image/') === 0) {
      previewBox.style.background = '#ffffff'
      previewBox.replaceChildren(el('img', {
        src: currentLogoDataUrl,
        alt: 'Logo 预览',
        style: 'width:100%;height:100%;object-fit:contain;display:block;border-radius:8px;',
      }))
    } else {
      previewBox.style.background = 'linear-gradient(135deg,#4d6bfe 0%,#3b82f6 100%)'
      previewBox.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" style="color:#fff;"><path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12L20 7.5M12 12V21M12 12L4 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    }
  }
  renderPreview()

  var fileInput = el('input', {
    type: 'file',
    accept: 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/x-icon',
    style: 'display:none;',
  }) as HTMLInputElement
  var msg = el('div', { style: 'font-size:12px;min-height:18px;' })

  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0]
    if (!file) return
    if (file.size > 512 * 1024) {
      msg.textContent = '图片过大，请选择 512KB 以内的图标文件。'
      msg.style.color = '#ef4444'
      fileInput.value = ''
      return
    }
    var reader = new FileReader()
    reader.onload = function () {
      if (typeof reader.result === 'string' && reader.result.indexOf('data:image/') === 0) {
        currentLogoDataUrl = reader.result
        renderPreview()
        msg.textContent = '已选择新图标，点击「保存」生效。'
        msg.style.color = '#60a5fa'
      } else {
        msg.textContent = '无法读取该图片文件。'
        msg.style.color = '#ef4444'
      }
      fileInput.value = ''
    }
    reader.readAsDataURL(file)
  })

  var uploadBtn = button('上传图标', function () { fileInput.click() })
  var resetLogoBtn = button('恢复默认', function () {
    currentLogoDataUrl = ''
    renderPreview()
    msg.textContent = '已恢复默认图标，点击「保存」生效。'
    msg.style.color = '#9aa3b2'
  })

  var saveBtn = button('保存', function () {
    saveBtn.disabled = true
    msg.textContent = '正在保存...'
    msg.style.color = 'var(--text-muted, #888)'
    post('/user-manager/branding', { systemName: nameInput.value, logoDataUrl: currentLogoDataUrl })
      .then(function (res) {
        saveBtn.disabled = false
        var data = res as { ok?: boolean; systemName?: string; logoDataUrl?: string; error?: string }
        if (data && data.ok) {
          win.__dshUserManagerSystemName = data.systemName
          win.__dshUserManagerLogoDataUrl = data.logoDataUrl || ''
          nameInput.value = data.systemName || ''
          currentLogoDataUrl = data.logoDataUrl || ''
          renderPreview()
          msg.textContent = '已保存，下次打开登录页时生效。'
          msg.style.color = '#22c55e'
        } else {
          msg.textContent = (data && data.error) || '保存失败'
          msg.style.color = '#ef4444'
        }
      })
      .catch(function (e: unknown) {
        saveBtn.disabled = false
        msg.textContent = '保存失败：' + String(e)
        msg.style.color = '#ef4444'
      })
  }, true)

  var block = el('div', { style: 'display:flex;flex-direction:column;gap:10px;max-width:440px;' }, [
    el('div', { style: 'display:flex;flex-direction:column;gap:6px;' }, [
      el('label', { textContent: '登录页系统名称', style: 'font-size:13px;font-weight:500;' }),
      nameInput,
    ]),
    el('div', { style: 'display:flex;flex-direction:column;gap:6px;' }, [
      el('label', { textContent: '登录页 Logo 图标（支持 PNG/JPG/WebP/SVG，512KB 以内）', style: 'font-size:13px;font-weight:500;' }),
      el('div', { style: 'display:flex;align-items:center;gap:12px;' }, [
        previewBox,
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [uploadBtn, resetLogoBtn]),
        fileInput,
      ]),
    ]),
    el('div', { style: 'display:flex;gap:8px;align-items:center;margin-top:4px;' }, [saveBtn, msg]),
  ])
  root.append(block)
  function refresh(): void {
    fetch('/user-manager/branding', { headers: { accept: 'application/json' } })
      .then(function (r) { return r.json() as Promise<{ ok?: boolean; systemName?: string; logoDataUrl?: string }> })
      .then(function (d) {
        if (d && d.ok) {
          if (typeof d.systemName === 'string') nameInput.value = d.systemName
          if (typeof d.logoDataUrl === 'string') {
            currentLogoDataUrl = d.logoDataUrl
            renderPreview()
          }
        }
      })
      .catch(function () { /* ignore */ })
  }
  return { el: root, refresh: refresh }
}

function buildAdminSection(me: MeUser): SectionHandle {
  var listPage = buildUserListPage(function () { /* 列表自身即数据源，无需额外动作 */ })
  var createPage = buildCreateUserPage(function () { if (listPage.refresh) listPage.refresh() })
  var configPage = buildConfigPage(function () { if (listPage.refresh) listPage.refresh() })

  var loginPage = buildLoginPageSettings()

  var views: Record<string, PageView> = {
    users: listPage,
    create: createPage,
    config: configPage,
    loginPage: loginPage,
  }

  var navItems: { id: string; label: string }[] = [
    { id: 'users', label: '用户列表' },
    { id: 'create', label: '新建用户' },
    { id: 'config', label: '用户库配置' },
    { id: 'loginPage', label: '登录页设置' },
  ]

  var content = el('div', {})
  var navButtons: Record<string, FieldElement> = {}
  var currentId = 'users'

  function navigate(id: string): void {
    var view = views[id]
    if (view === undefined) return
    currentId = id
    content.replaceChildren(view.el)
    for (var key in navButtons) {
      if (!Object.prototype.hasOwnProperty.call(navButtons, key)) continue
      var active = key === id
      navButtons[key]!.style.cssText = NAV_ITEM_CSS + (active ? NAV_ACTIVE_CSS : '')
    }
    if (view.refresh !== undefined) view.refresh()
  }

  var nav = el('div', { style: NAV_CSS })
  for (var i = 0; i < navItems.length; i++) {
    (function (item: { id: string; label: string }) {
      var btn = el('button', {
        type: 'button',
        textContent: item.label,
        style: NAV_ITEM_CSS,
      }) as unknown as FieldElement
      btn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        navigate(item.id)
      })
      navButtons[item.id] = btn
      nav.append(btn)
    })(navItems[i]!)
  }

  var header = el('div', {}, [
    el('div', { textContent: '用户管理', style: PAGE_TITLE_CSS }),
    el('div', {
      textContent: '当前登录：' + me.displayName + '（@' + me.username + '）· 管理员',
      style: 'font-size:12px;color:#64748b;margin:0 0 6px;',
    }),
  ])

  var root = el('div', { id: 'dsh-user-manager-admin-section', style: SECTION_CSS }, [
    header,
    nav,
    content,
  ])

  navigate('users')
  function refresh(): void { navigate(currentId) }
  return { root: root, refresh: refresh }
}

/* ── 我的密码（所有人，浮动小按钮打开） ── */

function buildPasswordPopup(me: MeUser): HTMLElement {
  var page = buildPasswordPage()

  var logoutBtn = button('退出登录', function () {
    post('/user-manager/logout', {}).then(function () { location.reload() }).catch(function () { location.reload() })
  })

  var closeBtn = el('button', {
    type: 'button',
    textContent: '✕',
    title: '关闭',
    style: 'width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1;cursor:pointer;border:1px solid #e2e8f0;' +
      'background:#f8fafc;color:#64748b;border-radius:8px;padding:0;',
  }) as unknown as FieldElement

  var header = el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid #f1f5f9;' }, [
    el('div', {}, [
      el('div', { textContent: '我的密码', style: PAGE_TITLE_CSS }),
      el('div', {
        textContent: '当前登录：' + me.displayName + '（@' + me.username + '）',
        style: 'font-size:12px;color:#64748b;margin:0;',
      }),
    ]),
    el('div', { style: 'display:flex;gap:8px;align-items:center;' }, [logoutBtn, closeBtn]),
  ])

  var root = el('div', { id: 'dsh-user-manager-password', style: PANEL_CSS }, [header, page.el])
  root.style.display = 'none'
  closeBtn.addEventListener('click', function (e) {
    e.preventDefault()
    e.stopPropagation()
    root.style.display = 'none'
  })
  return root
}

/* ── 设置页挂载：优先 slots 注册 section，失败回退 DOM ── */

var SECTION_LABEL = '用户管理'

function findSettingsHost(): HTMLElement | null {
  var selectors = [
    '[data-slot="settings.plugin.item"]',
    '[data-slot="settings.plugins.tab"]',
    '[data-slot="settings.section"]',
    '[data-slot="settings.content"]',
    '[data-slot="settings.body"]',
  ]
  for (var i = 0; i < selectors.length; i++) {
    var node = doc.querySelector(selectors[i]!)
    if (node instanceof HTMLElement) return node
  }
  return null
}

function mountSectionInSettings(handle: SectionHandle): void {
  var host = findSettingsHost()
  if (!host) {
    if (handle.root.parentElement) handle.root.remove()
    return
  }
  if (handle.root.parentElement !== host) {
    host.append(handle.root)
    handle.refresh()
  }
}

/** 若设置页导航里出现了我们 section 对应的空标签（图标在、无文字），补上可读标签。 */
function fillEmptySettingsNav(): void {
  var dialog = doc.querySelector('[role="dialog"]')
  if (!dialog) return
  dialog.querySelectorAll('button, [role="tab"]').forEach(function (btn) {
    if (!(btn instanceof HTMLElement)) return
    if (btn.dataset.dshUserNav === 'true') return
    if (btn.closest('#dsh-user-manager-admin-section')) return
    if (btn.getAttribute('aria-label')) return
    var text = (btn.textContent || '').replace(/\s+/g, ' ').trim()
    if (text) return
    if (btn.offsetWidth < 72) return
    btn.dataset.dshUserNav = 'true'
    var span = doc.createElement('span')
    span.textContent = SECTION_LABEL
    btn.appendChild(span)
  })
}

function tryRegisterSettingsSlot(ctx: any, handle: SectionHandle): boolean {
  function register(slots: any): boolean {
    var React: any
    try { React = require('react') } catch { return false }
    if (!React || typeof React.createElement !== 'function') return false

    function UserSettings(): any {
      var ref = React.useRef(null)
      React.useEffect(function () {
        var node = ref.current as HTMLElement | null
        if (!node) return
        node.appendChild(handle.root)
        handle.refresh()
      }, [])
      return React.createElement('div', { ref: ref, 'data-dsh-user-manager-settings': 'true' })
    }

    function NavIcon(props: any): any {
      return React.createElement(
        'svg',
        Object.assign({ width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': true }, props),
        React.createElement('path', { d: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' }),
        React.createElement('circle', { cx: 9, cy: 7, r: 4 }),
        React.createElement('path', { d: 'M23 21v-2a4 4 0 0 0-3-3.87' }),
        React.createElement('path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' }),
      )
    }

    var sectionOpts = { id: PLUGIN_ID, label: SECTION_LABEL, title: SECTION_LABEL, icon: NavIcon }

    function tryOne(slotName: string, opts: any): boolean {
      try {
        if (typeof slots.inject === 'function') {
          slots.inject(slotName, function () {
            return slots.register(Object.assign({ name: slotName }, opts), UserSettings)
          })
          return true
        }
        slots.register(Object.assign({ name: slotName }, opts), UserSettings)
        return true
      } catch {
        return false
      }
    }

    if (tryOne('settings.section', sectionOpts)) return true
    if (tryOne('settings.plugin.item', { key: PLUGIN_ID, label: SECTION_LABEL })) return true
    if (tryOne('settings.plugins.tab', { id: PLUGIN_ID, label: SECTION_LABEL })) return true
    return false
  }

  try {
    if (typeof ctx?.inject === 'function') {
      ctx.inject(['slots'], function (scope: any) { register(scope.slots) })
      return true
    }
    var slots = ctx?.get?.('slots') ?? ctx?.slots
    if (slots) return register(slots)
  } catch { /* fall back to DOM mount */ }
  return false
}

/* ── 侧边栏挂载（缺失时回退浮动按钮） ── */

var SIDEBAR_SLOT = 'sidebar.footer.action'

function mountLauncher(launcher: FieldElement): void {
  function sidebarHost(): Element | null {
    return doc.querySelector('[data-slot="' + SIDEBAR_SLOT + '"]')
  }
  function ensureMounted(): void {
    var host = sidebarHost()
    if (host) {
      if (launcher.parentElement !== host) {
        host.append(launcher)
        launcher.style.cssText = SIDEBAR_BTN_CSS
      }
    } else if (launcher.parentElement !== doc.body) {
      doc.body.append(launcher)
      launcher.style.cssText = FLOAT_BTN_CSS
    }
  }
  ensureMounted()
  var observer = new MutationObserver(function () { ensureMounted() })
  observer.observe(doc.documentElement, { childList: true, subtree: true })
}

function mountPasswordLauncher(user: MeUser): void {
  var popup = buildPasswordPopup(user)
  doc.body.append(popup)

  var pwdBtn = button('🔑 我的密码', function () {
    popup.style.display = popup.style.display === 'none' ? 'block' : 'none'
  })
  pwdBtn.title = '我的密码（' + user.displayName + '）'
  var logoutBtn = button('退出登录', function () {
    post('/user-manager/logout', {})
      .then(function () { location.reload() })
      .catch(function () { location.reload() })
  })
  logoutBtn.title = '退出当前账号（' + user.displayName + '）'
  var wrap = el('div', {
    id: 'dsh-user-manager-launcher',
    style: 'display:flex;gap:6px;align-items:center;',
  }, [pwdBtn, logoutBtn])
  mountLauncher(wrap as unknown as FieldElement)
}

/* ── 普通用户界面屏蔽（插件、自动化任务下“更多”、左下角“更多”菜单、右侧边栏） ── */

var ORDINARY_HIDE_STYLE_ID = 'dsh-user-manager-ordinary-hide'

var ORDINARY_HIDE_CSS = [
  /* 1. 左侧全局面板里的“插件” */
  '[class*="panelEntry"]:has(button[aria-label="插件"]),',
  '[class*="panelEntry"]:has(button[aria-label="Plugins"]),',
  '[class*="panelEntry"]:has(button[aria-label="プラグイン"]),',
  /* 2. 自动化任务下的“更多” */
  '[class*="panelList"] [class*="moreAnchor"],',
  '[class*="panelList"] button[aria-haspopup="menu"][aria-label="更多"],',
  '[class*="panelList"] button[aria-haspopup="menu"][aria-label="More"],',
  '[class*="panelList"] button[aria-haspopup="menu"][aria-label="その他"],',
  /* 3. 左侧最底下的“更多”（包含设置、意见反馈、登录）菜单 */
  '[class*="footArea"] [class*="settingsArea"],',
  /* 4. 右侧边栏及其开关/引导入口 */
  '[data-rightbar-col],',
  '[data-sidebar-right-toggle],',
  '[data-sidebar-right-panel],',
  '[data-sidebar-right-guide],',
  '[data-sidebar-right-guide-entry],',
  '[data-sidebar-right-expand] {',
  '  display: none !important;',
  '}',
].join('\n')

function hideOrdinaryUserElements(): void {
  var pluginLabels: Record<string, boolean> = { '插件': true, Plugins: true, 'プラグイン': true }
  var navs = doc.querySelectorAll('nav[class*="panelList"], nav[aria-label="全局面板"], nav[aria-label="Global panels"]')
  for (var i = 0; i < navs.length; i++) {
    var nav = navs[i]
    if (!nav) continue
    var buttons = nav.querySelectorAll('button[aria-label]')
    for (var j = 0; j < buttons.length; j++) {
      var btn = buttons[j]
      if (!(btn instanceof HTMLElement)) continue
      var label = btn.getAttribute('aria-label') || ''
      if (pluginLabels[label]) {
        var entry = btn.closest('[class*="panelEntry"]')
        if (entry instanceof HTMLElement) entry.style.display = 'none'
        else btn.style.display = 'none'
      } else if (btn.getAttribute('aria-haspopup') === 'menu') {
        var anchor = btn.closest('[class*="moreAnchor"]')
        if (anchor instanceof HTMLElement) anchor.style.display = 'none'
        else btn.style.display = 'none'
      }
    }
  }
}

function applyOrdinaryUserUiRestrictions(): void {
  if (!doc.getElementById(ORDINARY_HIDE_STYLE_ID)) {
    var style = doc.createElement('style')
    style.id = ORDINARY_HIDE_STYLE_ID
    style.textContent = ORDINARY_HIDE_CSS
    ;(doc.head || doc.documentElement).appendChild(style)
  }
  hideOrdinaryUserElements()
  var observer = new MutationObserver(function () {
    hideOrdinaryUserElements()
  })
  observer.observe(doc.documentElement, { childList: true, subtree: true })
}

/* ── 插件契约 ── */

function apply(ctx: unknown): void {
  if (win.__dshUserManagerMounted === true) return
  win.__dshUserManagerMounted = true

  function boot(): void {
    fetch(ENDPOINT_ME, { headers: { accept: 'application/json' } })
      .then(function (r) { return r.json() as Promise<MeResponse> })
      .then(function (me) {
        if (me.ok !== true || !me.user) {
          if (win.__dshUserManagerLoginGateDisabled !== true) showLoginOverlay()
          return
        }
        var user = me.user
        // 「我的密码」对所有登录用户保留浮动小按钮。
        mountPasswordLauncher(user)
        // 管理员三页迁进 DSH 自带设置页；普通用户不注册设置分区，并屏蔽插件/更多/侧边栏等入口。
        if (user.role === 'admin') {
          var handle = buildAdminSection(user)
          var slotted = tryRegisterSettingsSlot(ctx, handle)
          var observer = new MutationObserver(function () {
            fillEmptySettingsNav()
            if (!slotted) mountSectionInSettings(handle)
          })
          observer.observe(doc.documentElement, { childList: true, subtree: true })
          if (!slotted) mountSectionInSettings(handle)
        } else {
          applyOrdinaryUserUiRestrictions()
        }
      })
      .catch(function () {
        if (win.__dshUserManagerLoginGateDisabled !== true) showLoginOverlay()
      })
  }

  if (doc.body) boot()
  else doc.addEventListener('DOMContentLoaded', boot)
}

// 工厂返回值即插件模块表：loader 从中读取 name / inject / apply 组装 fiber。
module.exports = { name: PLUGIN_ID, inject: ['connection'], apply: apply }
