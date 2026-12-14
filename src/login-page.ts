/**
 * 独立登录页。浏览器半的遮罩也可以完成登录，这一页是给"整页登录"场景
 * 用的（例如在外部入口直接跳过来），样式不依赖前端应用。
 */

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 渲染登录页 HTML。 */
export function renderLoginPage(systemName = 'DeepSeek Harness', logoDataUrl?: string): string {
  const title = escapeHtml(systemName.trim() || 'DeepSeek Harness')
  const customLogo = typeof logoDataUrl === 'string' && logoDataUrl.startsWith('data:image/')
    ? escapeHtml(logoDataUrl)
    : ''
  const logoHtml = customLogo
    ? `<div class="logo has-custom"><img class="logo-img" src="${customLogo}" alt="${title}"></div>`
    : `<div class="logo" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M12 12L20 7.5M12 12V21M12 12L4 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>`
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>登录 · ${title}</title>
<style>
  :root {
    color-scheme: light;
    --bg: #f6f8fc;
    --surface: rgba(255, 255, 255, 0.96);
    --border: rgba(15, 23, 42, 0.08);
    --text: #0f172a;
    --text-secondary: #64748b;
    --label: #334155;
    --input-bg: #f8fafc;
    --input-border: #e2e8f0;
    --accent: #4d6bfe;
    --accent-hover: #3b5bfe;
    --accent-ring: rgba(77, 107, 254, 0.14);
    --danger-bg: #fef2f2;
    --danger-border: #fecaca;
    --danger-text: #dc2626;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background-color: var(--bg);
    background-image:
      radial-gradient(64% 52% at 50% -8%, rgba(77, 107, 254, 0.12) 0%, rgba(77, 107, 254, 0) 100%),
      radial-gradient(42% 40% at 88% 92%, rgba(56, 189, 248, 0.09) 0%, rgba(56, 189, 248, 0) 100%);
    color: var(--text);
    font: 14px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .shell {
    width: 100%;
    max-width: 440px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .card {
    width: 100%;
    padding: 44px 40px 36px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    box-shadow:
      0 20px 50px rgba(15, 23, 42, 0.06),
      0 2px 8px rgba(15, 23, 42, 0.03);
    backdrop-filter: blur(12px);
  }
  .brand {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    margin-bottom: 32px;
  }
  .logo {
    width: 48px;
    height: 48px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #4d6bfe 0%, #3b82f6 100%);
    box-shadow: 0 10px 24px rgba(77, 107, 254, 0.26);
    margin-bottom: 18px;
    color: #fff;
    overflow: hidden;
  }
  .logo.has-custom {
    background: #ffffff;
    border: 1px solid rgba(15, 23, 42, 0.08);
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
    padding: 4px;
  }
  .logo-img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    border-radius: 10px;
  }
  h1 {
    margin: 0 0 6px;
    font-size: 24px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--text);
    line-height: 1.3;
  }
  p.sub {
    margin: 0;
    font-size: 14px;
    color: var(--text-secondary);
  }
  .field {
    margin-bottom: 18px;
  }
  .field label {
    display: block;
    margin-bottom: 7px;
    font-size: 13px;
    font-weight: 500;
    color: var(--label);
  }
  .input-wrap {
    position: relative;
  }
  input {
    width: 100%;
    padding: 12px 14px;
    background: var(--input-bg);
    border: 1px solid var(--input-border);
    border-radius: 12px;
    color: var(--text);
    font-size: 15px;
    line-height: 1.4;
    outline: none;
    transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
  }
  input::placeholder { color: #94a3b8; }
  input:hover { border-color: #cbd5e1; }
  input:focus {
    background: #ffffff;
    border-color: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-ring);
  }
  .pw-input { padding-right: 44px; }
  .pw-toggle {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: transparent;
    color: #94a3b8;
    border-radius: 8px;
    cursor: pointer;
    padding: 0;
    transition: color 0.15s ease, background-color 0.15s ease;
  }
  .pw-toggle:hover { color: #475569; background: rgba(15, 23, 42, 0.05); }
  .submit-btn {
    width: 100%;
    margin-top: 8px;
    padding: 13px 16px;
    font-size: 15px;
    font-weight: 500;
    letter-spacing: 0.01em;
    cursor: pointer;
    background: linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%);
    color: #ffffff;
    border: none;
    border-radius: 12px;
    box-shadow: 0 8px 20px rgba(77, 107, 254, 0.24);
    transition: transform 0.15s ease, box-shadow 0.15s ease, filter 0.15s ease;
  }
  .submit-btn:hover:not(:disabled) {
    filter: brightness(1.04);
    box-shadow: 0 10px 24px rgba(77, 107, 254, 0.30);
    transform: translateY(-1px);
  }
  .submit-btn:active:not(:disabled) { transform: translateY(0); }
  .submit-btn:disabled {
    background: #94a3b8;
    box-shadow: none;
    cursor: not-allowed;
    transform: none;
  }
  .err {
    margin-top: 16px;
    padding: 10px 12px;
    border-radius: 10px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--danger-text);
    background: var(--danger-bg);
    border: 1px solid var(--danger-border);
    display: none;
  }
  .err.show { display: block; }
  .foot {
    margin-top: 22px;
    font-size: 12px;
    color: #94a3b8;
    text-align: center;
  }
  @media (max-width: 480px) {
    .card { padding: 34px 24px 28px; border-radius: 16px; }
  }
</style>
</head>
<body>
<div class="shell">
  <div class="card">
    <div class="brand">
      ${logoHtml}
      <h1>${title}</h1>
      <p class="sub">登录以进入你的专属会话空间</p>
    </div>
    <form id="form" autocomplete="on">
      <div class="field">
        <label for="username">用户名</label>
        <div class="input-wrap">
          <input id="username" name="username" autocomplete="username" placeholder="请输入用户名" autofocus>
        </div>
      </div>
      <div class="field">
        <label for="password">密码</label>
        <div class="input-wrap">
          <input id="password" class="pw-input" name="password" type="password" autocomplete="current-password" placeholder="请输入密码">
          <button id="pw-toggle" class="pw-toggle" type="button" aria-label="显示或隐藏密码" title="显示或隐藏密码">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </button>
        </div>
      </div>
      <button id="submit" class="submit-btn" type="submit">登录</button>
      <div class="err" id="err" role="alert"></div>
    </form>
  </div>
  <div class="foot">多用户会话隔离 · 安全登录</div>
</div>
<script>
  var form = document.getElementById('form');
  var err = document.getElementById('err');
  var submit = document.getElementById('submit');
  var pwInput = document.getElementById('password');
  var pwToggle = document.getElementById('pw-toggle');
  pwToggle.addEventListener('click', function () {
    var next = pwInput.type === 'password' ? 'text' : 'password';
    pwInput.type = next;
  });
  function showErr(msg) {
    err.textContent = msg || '';
    err.className = msg ? 'err show' : 'err';
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showErr('');
    submit.disabled = true;
    submit.textContent = '正在登录…';
    fetch('/user-manager/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: document.getElementById('username').value,
        password: pwInput.value
      })
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (res.status === 200 && res.data.ok) { location.replace('/'); return; }
        showErr((res.data && res.data.error) || '登录失败');
        submit.disabled = false;
        submit.textContent = '登录';
      })
      .catch(function () {
        showErr('网络错误，请重试');
        submit.disabled = false;
        submit.textContent = '登录';
      });
  });
</script>
</body>
</html>
`
}
