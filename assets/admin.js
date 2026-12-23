(function () {
  'use strict';

  var TOKEN_KEY = 'gala_admin_token_2027';
  var state = {
    token: window.localStorage.getItem(TOKEN_KEY) || '',
    admin: '',
    registrations: [],
    ideas: [],
    settings: null,
    activeView: 'programs'
  };

  var REG_STATUS = { pending: { label: '待确认' }, accepted: { label: '已入选' }, backup: { label: '备选' }, declined: { label: '暂不安排' } };
  var IDEA_STATUS = { new: { label: '新点子' }, reviewing: { label: '考虑中' }, adopted: { label: '已采纳' }, archived: { label: '已存档' } };
  var STAMP = {
    '声乐': ['#FFE9E3', '#B5382D'], '舞蹈': ['#FCE8F1', '#A62E66'], '器乐': ['#EAF0FF', '#2F4D9E'],
    '语言类': ['#FFF1D6', '#8C5A12'], '魔术杂技': ['#EEE8FF', '#5B3FA6'], '创意表演': ['#E6F6EE', '#1B6E58'],
    '其他': ['#EEF1F6', '#4A5670'], '互动游戏': ['#FFE9E3', '#B5382D'], '活动环节': ['#EAF0FF', '#2F4D9E'],
    '节目创意': ['#FCE8F1', '#A62E66'], '布置氛围': ['#FFF1D6', '#8C5A12']
  };
  var DEFAULT_SETTINGS = {
    event_name: '高三（10）班 · 2027 元旦联欢会',
    tagline: '把新年的第一束光，交给舞台',
    event_info: '时间、地点以班级通知为准',
    deadline_text: '节目报名与创意征集进行中'
  };

  function $(selector) { return document.querySelector(selector); }
  function $$(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }
  function byId(id) { return document.getElementById(id); }
  function setText(id, value) { var el = byId(id); if (el) el.textContent = String(value == null ? '' : value); }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function padId(id) { return '#' + String(id).padStart(4, '0'); }
  function formatDate(value) {
    if (!value) return '—';
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function showToast(message, type) {
    var root = byId('toastRoot');
    if (!root) return;
    var item = document.createElement('div');
    item.className = 'toast' + (type ? ' is-' + type : '');
    item.textContent = message;
    root.appendChild(item);
    window.setTimeout(function () {
      item.style.opacity = '0';
      item.style.transform = 'translateY(8px)';
      item.style.transition = 'opacity .25s, transform .25s';
      window.setTimeout(function () { if (item.parentNode) item.parentNode.removeChild(item); }, 280);
    }, 3200);
  }
  function rpc(name, params) {
    if (!window.GalaCloud) {
      var err = new Error('service_unavailable');
      err.code = 'service_unavailable';
      return Promise.reject(err);
    }
    return window.GalaCloud.rpc(name, params);
  }
  var LOGIN_ERRORS = {
    invalid_credentials: '账号或密码不正确，请再试一次。',
    too_many_attempts: '尝试次数过多，请 15 分钟后再试。',
    service_unavailable: '云端服务暂时没连上，请检查网络后重试。'
  };

  function loginMessage(err, serverError) {
    if (serverError && LOGIN_ERRORS[serverError]) return LOGIN_ERRORS[serverError];
    if (err && err.code === 'service_unavailable') return LOGIN_ERRORS.service_unavailable;
    return '登录没有成功，请稍后再试。';
  }

  function setLoginError(message) {
    var box = byId('loginError');
    if (!box) return;
    box.textContent = message || '';
    box.classList.toggle('is-visible', !!message);
  }

  function showLogin(message) {
    byId('appView').hidden = true;
    byId('loginView').hidden = false;
    document.title = '筹备组后台 · 2027 元旦联欢会';
    setLoginError(message || '');
    var submit = byId('loginSubmit');
    if (submit) {
      submit.disabled = false;
      submit.innerHTML = '<span>进入后台</span><svg class="icon"><use href="assets/icons.svg#i-arrow"></use></svg>';
    }
  }

  function enterApp() {
    byId('loginView').hidden = true;
    byId('appView').hidden = false;
    document.title = '联欢会筹备台 · 2027 元旦联欢会';
    loadDashboard(false);
  }

  function logout(message) {
    state.token = '';
    window.localStorage.removeItem(TOKEN_KEY);
    state.registrations = [];
    state.ideas = [];
    showLogin(message);
  }
  function initLogin() {
    var form = byId('loginForm');
    var btn = byId('loginSubmit');
    var pwd = byId('loginPassword');
    var user = byId('loginUsername');
    var toggle = byId('togglePassword');
    if (!form || !btn || !pwd || !user) return;

    if (toggle) {
      toggle.addEventListener('click', function () {
        var show = pwd.type === 'password';
        pwd.type = show ? 'text' : 'password';
        toggle.textContent = show ? '隐藏密码' : '显示密码';
        toggle.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
      });
    }

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (btn.disabled) return;
      var username = user.value.trim();
      var password = pwd.value;
      if (!username || !password) {
        setLoginError('请输入管理员账号和密码。');
        (username ? pwd : user).focus();
        return;
      }
      setLoginError('');
      btn.disabled = true;
      btn.innerHTML = '<span>正在登录...</span>';
      try {
        var data = await rpc('admin_login', { p_username: username, p_password: password });
        if (!data || !data.ok) {
          setLoginError(loginMessage(null, data && data.error));
          pwd.select();
          return;
        }
        state.token = data.token;
        state.admin = data.username || username;
        window.localStorage.setItem(TOKEN_KEY, data.token);
        pwd.value = '';
        enterApp();
      } catch (err) {
        setLoginError(loginMessage(err));
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<span>进入后台</span><svg class="icon"><use href="assets/icons.svg#i-arrow"></use></svg>';
      }
    });
  }
  async function loadDashboard(showSuccess) {
    if (!state.token) {
      showLogin('');
      return;
    }
    var btn = byId('refreshBtn');
    if (btn) btn.disabled = true;
    setText('syncText', '正在读取最新数据...');
    try {
      var data = await rpc('admin_dashboard', { p_token: state.token });
      if (!data || !data.ok) {
        if (data && data.error === 'session_expired') {
          logout('登录已过期，请重新登录。');
          return;
        }
        throw new Error('request_failed');
      }
      state.admin = data.admin || state.admin;
      state.registrations = Array.isArray(data.registrations) ? data.registrations : [];
      state.ideas = Array.isArray(data.ideas) ? data.ideas : [];
      state.settings = data.settings || DEFAULT_SETTINGS;
      applyData();
      setText('syncText', '已同步 ' + formatDate(new Date().toISOString()) + ' · 管理员 ' + state.admin);
      if (showSuccess) showToast('数据已刷新。', 'success');
    } catch (err) {
      setText('syncText', '同步失败，点击「刷新数据」重试');
      showToast(err.code === 'service_unavailable' ? '云端服务没连上，请检查网络。' : '读取数据失败，请稍后重试。', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  function applyData() {
    renderStats();
    fillSettings();
    renderPrograms();
    renderIdeas();
  }

  function countStatus(list, status) {
    return list.filter(function (item) { return item.status === status; }).length;
  }

  function renderStats() {
    var regs = state.registrations;
    var ideas = state.ideas;
    setText('statRegTotal', regs.length);
    setText('statRegAccepted', countStatus(regs, 'accepted'));
    setText('statRegSub', '待确认 ' + countStatus(regs, 'pending') + ' 个');
    setText('statIdeaTotal', ideas.length);
    setText('statIdeaAdopted', countStatus(ideas, 'adopted'));
    setText('statIdeaSub', '新点子 ' + countStatus(ideas, 'new') + ' 条');
    setText('tabCountPrograms', regs.length);
    setText('tabCountIdeas', ideas.length);
  }

  function fillSettings() {
    var s = state.settings || DEFAULT_SETTINGS;
    byId('settingName').value = s.event_name || '';
    byId('settingTagline').value = s.tagline || '';
    byId('settingInfo').value = s.event_info || '';
    byId('settingDeadline').value = s.deadline_text || '';
  }
  function setView(view) {
    state.activeView = view;
    var views = { programs: 'viewPrograms', ideas: 'viewIdeas', settings: 'viewSettings' };
    Object.keys(views).forEach(function (key) {
      var panel = byId(views[key]);
      if (panel) panel.hidden = key !== view;
    });
    $$('.admin-tab').forEach(function (tab) {
      var active = tab.dataset.view === view;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
  }
  function filterPrograms() {
    var q = (byId('searchPrograms').value || '').trim().toLowerCase();
    var status = byId('filterPrograms').value;
    return state.registrations.filter(function (r) {
      if (status !== 'all' && r.status !== status) return false;
      if (!q) return true;
      var text = [r.student_name, r.program_name, r.category, r.intro, r.needs, r.contact].join(' ').toLowerCase();
      return text.indexOf(q) !== -1;
    });
  }

  function filterIdeas() {
    var q = (byId('searchIdeas').value || '').trim().toLowerCase();
    var status = byId('filterIdeas').value;
    return state.ideas.filter(function (idea) {
      if (status !== 'all' && idea.status !== status) return false;
      if (!q) return true;
      var text = [idea.nickname, idea.category, idea.title, idea.detail].join(' ').toLowerCase();
      return text.indexOf(q) !== -1;
    });
  }
  function emptyAdmin(icon, title, text, showButton) {
    var button = showButton ? '<a class="btn btn-primary btn-sm" href="./#join" target="_blank" rel="noopener">去前台看看</a>' : '';
    return '<div class="empty-admin"><div class="empty-admin-icon"><svg class="icon"><use href="assets/icons.svg#' + icon + '"></use></svg></div><h3>' +
      esc(title) + '</h3><p>' + esc(text) + '</p>' + button + '</div>';
  }

  function statusOptions(map, current) {
    return Object.keys(map).map(function (key) {
      return '<option value="' + key + '"' + (key === current ? ' selected' : '') + '>' + esc(map[key].label) + '</option>';
    }).join('');
  }

  function stampColors(category) {
    return STAMP[category] || ['#EEF1F6', '#4A5670'];
  }
  function programRecordHtml(r) {
    var colors = stampColors(r.category);
    var meta = '<span>' + esc(r.student_name) + '</span><span class="dot">·</span><span>' + esc(r.performers) + ' 人</span>';
    if (r.duration_min) {
      meta += '<span class="dot">·</span><span>约 ' + esc(r.duration_min) + ' 分钟</span>';
    }
    var intro = r.intro ? '<p class="record-text">' + esc(r.intro) + '</p>' : '';
    var needs = r.needs ? '<div class="record-box"><strong>伴奏 / 道具 / 设备</strong><p>' + esc(r.needs) + '</p></div>' : '';
    var contact = r.contact ? esc(r.contact) : '未填写';
    return '<article class="record-card" data-id="' + r.id + '">' +
      '<div class="record-stamp" style="background:' + colors[0] + ';color:' + colors[1] + '">' + esc(String(r.category || '').charAt(0)) + '</div>' +
      '<div class="record-main">' +
        '<div class="record-headline"><div><h3 class="record-title">' + esc(r.program_name) + '</h3><div class="record-meta">' + meta + '</div></div>' +
        '<div class="record-tags"><span class="soft-tag">' + esc(r.category) + '</span><span class="soft-tag ' + (r.public_ok ? 'tag-public' : 'tag-private') + '">' + (r.public_ok ? '同意公开展示' : '不公开展示') + '</span></div></div>' +
        intro + needs +
        '<div class="record-contact"><svg class="icon"><use href="assets/icons.svg#i-lock"></use></svg><span>联系方式（仅后台可见）：</span><strong>' + contact + '</strong></div>' +
        '<p class="record-time">提交于 ' + esc(formatDate(r.created_at)) + ' · 编号 ' + esc(padId(r.id)) + '</p>' +
      '</div>' +
      '<div class="record-side">' +
        '<label class="side-label" for="reg-status-' + r.id + '">处理状态</label>' +
        '<select id="reg-status-' + r.id + '" class="status-select status-' + esc(r.status) + '" data-action="status" data-kind="reg" data-id="' + r.id + '">' + statusOptions(REG_STATUS, r.status) + '</select>' +
        '<label class="side-label" for="reg-note-' + r.id + '">筹备组备注</label>' +
        '<textarea id="reg-note-' + r.id + '" class="note-input" data-role="note" maxlength="300" rows="3" placeholder="例如：已确认伴奏，安排在第 3 个">' + esc(r.admin_note || '') + '</textarea>' +
        '<button class="admin-save-btn" type="button" data-action="save-note" data-kind="reg" data-id="' + r.id + '">保存备注</button>' +
        '<div class="record-actions"><button class="text-btn danger" type="button" data-action="delete" data-kind="reg" data-id="' + r.id + '"><svg class="icon"><use href="assets/icons.svg#i-trash"></use></svg>删除这条</button></div>' +
      '</div>' +
    '</article>';
  }
  function renderPrograms() {
    var list = byId('programList');
    if (!list) return;
    if (!state.registrations.length) {
      list.innerHTML = emptyAdmin('i-mic', '还没有收到节目报名', '把主页链接发到班级群，同学们提交后就会出现在这里。', true);
      return;
    }
    var items = filterPrograms();
    if (!items.length) {
      list.innerHTML = emptyAdmin('i-search', '没有匹配的节目', '换个关键词或状态筛选试试，也可以把筛选切回「全部状态」。', false);
      return;
    }
    list.innerHTML = items.map(programRecordHtml).join('');
  }
  function ideaRecordHtml(it) {
    var colors = stampColors(it.category);
    return '<article class="record-card" data-id="' + it.id + '">' +
      '<div class="record-stamp" style="background:' + colors[0] + ';color:' + colors[1] + '">✦</div>' +
      '<div class="record-main">' +
        '<div class="record-headline"><div><h3 class="record-title">' + esc(it.title) + '</h3><div class="record-meta"><span>' + esc(it.nickname) + '</span><span class="dot">·</span><span>提交于 ' + esc(formatDate(it.created_at)) + '</span></div></div>' +
        '<div class="record-tags"><span class="soft-tag">' + esc(it.category) + '</span><span class="soft-tag ' + (it.public_ok ? 'tag-public' : 'tag-private') + '">' + (it.public_ok ? '同意公开展示' : '不公开昵称') + '</span></div></div>' +
        '<p class="record-text">' + esc(it.detail) + '</p>' +
        '<p class="record-time">编号 ' + esc(padId(it.id)) + ' · 公开展示不会显示昵称</p>' +
      '</div>' +
      '<div class="record-side">' +
        '<label class="side-label" for="idea-status-' + it.id + '">处理状态</label>' +
        '<select id="idea-status-' + it.id + '" class="status-select status-' + esc(it.status) + '" data-action="status" data-kind="idea" data-id="' + it.id + '">' + statusOptions(IDEA_STATUS, it.status) + '</select>' +
        '<label class="side-label" for="idea-note-' + it.id + '">筹备组备注</label>' +
        '<textarea id="idea-note-' + it.id + '" class="note-input" data-role="note" maxlength="300" rows="3" placeholder="例如：已排进流程，需要准备音响">' + esc(it.admin_note || '') + '</textarea>' +
        '<button class="admin-save-btn" type="button" data-action="save-note" data-kind="idea" data-id="' + it.id + '">保存备注</button>' +
        '<div class="record-actions"><button class="text-btn danger" type="button" data-action="delete" data-kind="idea" data-id="' + it.id + '"><svg class="icon"><use href="assets/icons.svg#i-trash"></use></svg>删除这条</button></div>' +
      '</div>' +
    '</article>';
  }
  function renderIdeas() {
    var list = byId('ideaList');
    if (!list) return;
    if (!state.ideas.length) {
      list.innerHTML = emptyAdmin('i-bulb', '还没有收到创意点子', '把主页链接发到班级群，邀请大家一键提交游戏、活动环节和节目创意。', true);
      return;
    }
    var items = filterIdeas();
    if (!items.length) {
      list.innerHTML = emptyAdmin('i-search', '没有匹配的创意', '换个关键词或状态筛选试试，也可以把筛选切回「全部状态」。', false);
      return;
    }
    list.innerHTML = items.map(ideaRecordHtml).join('');
  }
  function isExpired(data) {
    if (data && data.error === 'session_expired') {
      logout('登录已过期，请重新登录。');
      return true;
    }
    return false;
  }

  function findRecord(kind, id) {
    var list = kind === 'reg' ? state.registrations : state.ideas;
    return list.find(function (item) { return Number(item.id) === Number(id); });
  }

  async function changeStatus(kind, id, status, selectEl) {
    var item = findRecord(kind, id);
    if (!item) return;
    selectEl.disabled = true;
    try {
      var data;
      if (kind === 'reg') {
        data = await rpc('admin_update_registration', { p_token: state.token, p_id: Number(id), p_status: status, p_note: item.admin_note || '' });
        if (isExpired(data)) return;
        if (!data || !data.ok) throw new Error('update_failed');
        Object.assign(item, data.registration);
      } else {
        data = await rpc('admin_update_idea', { p_token: state.token, p_id: Number(id), p_status: status, p_note: item.admin_note || '' });
        if (isExpired(data)) return;
        if (!data || !data.ok) throw new Error('update_failed');
        Object.assign(item, data.idea);
      }
      renderStats();
      renderPrograms();
      renderIdeas();
      showToast('状态已更新为「' + (kind === 'reg' ? REG_STATUS[status].label : IDEA_STATUS[status].label) + '」。', 'success');
    } catch (err) {
      showToast('状态没有保存成功，请检查网络后重试。', 'error');
      renderPrograms();
      renderIdeas();
    }
  }
  async function saveNote(kind, id, btn) {
    var card = btn.closest('.record-card');
    var textarea = card ? card.querySelector('[data-role="note"]') : null;
    var item = findRecord(kind, id);
    if (!item || !textarea) return;
    var note = textarea.value.trim();
    if (note.length > 300) {
      showToast('备注请控制在 300 字以内。', 'error');
      textarea.focus();
      return;
    }
    var original = btn.textContent;
    btn.disabled = true;
    btn.textContent = '保存中...';
    try {
      var data;
      if (kind === 'reg') {
        data = await rpc('admin_update_registration', { p_token: state.token, p_id: Number(id), p_status: item.status, p_note: note });
        if (isExpired(data)) return;
        if (!data || !data.ok) throw new Error('update_failed');
        Object.assign(item, data.registration);
      } else {
        data = await rpc('admin_update_idea', { p_token: state.token, p_id: Number(id), p_status: item.status, p_note: note });
        if (isExpired(data)) return;
        if (!data || !data.ok) throw new Error('update_failed');
        Object.assign(item, data.idea);
      }
      showToast('备注已保存。', 'success');
    } catch (err) {
      showToast('备注没有保存成功，请检查网络后重试。', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = original;
    }
  }
  function askConfirm(title, text) {
    var dialog = byId('confirmDialog');
    return new Promise(function (resolve) {
      byId('confirmTitle').textContent = title;
      byId('confirmText').textContent = text;
      function onClose() {
        dialog.removeEventListener('close', onClose);
        resolve(dialog.returnValue === 'confirm');
      }
      dialog.addEventListener('close', onClose);
      dialog.returnValue = '';
      dialog.showModal();
    });
  }
  async function deleteRecord(kind, id) {
    var item = findRecord(kind, id);
    if (!item) return;
    var title = kind === 'reg' ? '确认删除这条节目报名？' : '确认删除这条创意？';
    var text = kind === 'reg'
      ? '「' + item.program_name + '」的报名记录将被永久删除，无法恢复。'
      : '「' + item.title + '」这条创意将被永久删除，无法恢复。';
    var ok = await askConfirm(title, text);
    if (!ok) return;
    try {
      var data;
      if (kind === 'reg') {
        data = await rpc('admin_delete_registration', { p_token: state.token, p_id: Number(id) });
        if (isExpired(data)) return;
        if (!data || !data.ok) throw new Error('delete_failed');
        state.registrations = state.registrations.filter(function (r) { return Number(r.id) !== Number(id); });
      } else {
        data = await rpc('admin_delete_idea', { p_token: state.token, p_id: Number(id) });
        if (isExpired(data)) return;
        if (!data || !data.ok) throw new Error('delete_failed');
        state.ideas = state.ideas.filter(function (it) { return Number(it.id) !== Number(id); });
      }
      applyData();
      showToast('已删除这条记录。', 'success');
    } catch (err) {
      showToast('删除失败，请检查网络后重试。', 'error');
    }
  }
  function setAdminAlert(id, message, ok) {
    var el = byId(id);
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('is-visible', !!message);
    el.classList.toggle('is-success', !!ok);
  }

  async function saveSettings(event) {
    event.preventDefault();
    var btn = byId('settingsSubmit');
    if (btn.disabled) return;
    var payload = {
      p_token: state.token,
      p_event_name: byId('settingName').value.trim(),
      p_tagline: byId('settingTagline').value.trim(),
      p_event_info: byId('settingInfo').value.trim(),
      p_deadline_text: byId('settingDeadline').value.trim()
    };
    if (!payload.p_event_name || !payload.p_tagline || !payload.p_event_info || !payload.p_deadline_text) {
      setAdminAlert('settingsAlert', '四项都请填写完整后再保存。', false);
      return;
    }
    btn.disabled = true;
    setAdminAlert('settingsAlert', '', false);
    try {
      var data = await rpc('admin_update_settings', payload);
      if (isExpired(data)) return;
      if (!data || !data.ok) {
        setAdminAlert('settingsAlert', '保存失败，请检查填写内容后重试。', false);
        return;
      }
      state.settings = data.settings;
      fillSettings();
      setAdminAlert('settingsAlert', '展示设置已保存，刷新前台即可看到。', true);
      showToast('展示设置已保存。', 'success');
    } catch (err) {
      setAdminAlert('settingsAlert', '保存失败，请检查网络后重试。', false);
    } finally {
      btn.disabled = false;
    }
  }
  var PASSWORD_ERRORS = {
    weak_password: '新密码长度需为 8-64 位。',
    same_password: '新密码不能与当前密码相同。',
    wrong_password: '当前密码不正确。'
  };

  async function changePassword(event) {
    event.preventDefault();
    var btn = byId('passwordSubmit');
    if (btn.disabled) return;
    var oldPw = byId('oldPassword').value;
    var newPw = byId('newPassword').value;
    var confirmPw = byId('confirmPassword').value;
    setAdminAlert('passwordAlert', '', false);
    if (!oldPw || !newPw) {
      setAdminAlert('passwordAlert', '请把当前密码和新密码都填上。', false);
      return;
    }
    if (newPw.length < 8 || newPw.length > 64) {
      setAdminAlert('passwordAlert', '新密码长度需为 8-64 位。', false);
      return;
    }
    if (newPw !== confirmPw) {
      setAdminAlert('passwordAlert', '两次输入的新密码不一致。', false);
      return;
    }
    if (newPw === oldPw) {
      setAdminAlert('passwordAlert', '新密码不能与当前密码相同。', false);
      return;
    }
    btn.disabled = true;
    btn.textContent = '更新中...';
    try {
      var data = await rpc('admin_change_password', { p_token: state.token, p_old: oldPw, p_new: newPw });
      if (isExpired(data)) return;
      if (!data || !data.ok) {
        var code = data && data.error;
        setAdminAlert('passwordAlert', PASSWORD_ERRORS[code] || '密码没有更新成功，请重试。', false);
        return;
      }
      byId('passwordForm').reset();
      setAdminAlert('passwordAlert', '密码已更新，其他设备上的登录已退出。', true);
      showToast('管理员密码已更新。', 'success');
    } catch (err) {
      setAdminAlert('passwordAlert', '更新失败，请检查网络后重试。', false);
    } finally {
      btn.disabled = false;
      btn.textContent = '更新密码';
    }
  }
  function getShareCode() {
    var match = window.location.search.match(/[?&]sharecode=([^&#]+)/);
    if (match) {
      try { window.localStorage.setItem('gala_sharecode', match[1]); } catch (err) {}
      return match[1];
    }
    try { return window.localStorage.getItem('gala_sharecode') || ''; } catch (err) { return ''; }
  }

  function buildNotice() {
    var s = state.settings || DEFAULT_SETTINGS;
    var share = getShareCode();
    var baseUrl = window.location.origin + window.location.pathname.replace(/admin\.html$/i, '');
    var homeUrl = baseUrl + (share ? '?sharecode=' + encodeURIComponent(share) : '');
    return '【' + s.event_name + ' · 节目征集】\n' +
      '舞台已经亮灯啦！\n' +
      '不管你想唱歌、跳舞、整活，还是只想贡献一个好玩的活动点子，都欢迎来填：\n' +
      homeUrl + '\n\n' +
      '· 节目报名：填姓名 + 节目名就行\n' +
      '· 创意征集：可以匿名，一键提交\n\n' +
      s.deadline_text + '\n' +
      '快来把你的名字写进新年～';
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    var area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = document.execCommand('copy');
    document.body.removeChild(area);
    if (!ok) throw new Error('copy_failed');
  }

  async function copyNotice() {
    try {
      await copyText(buildNotice());
      showToast('征集文案已复制，可以粘贴到班级群了。', 'success');
    } catch (err) {
      showToast('复制失败了，请手动复制浏览器地址栏里的主页链接。', 'error');
    }
  }
  function csvCell(value) {
    return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
  }

  function downloadCsv(filename, rows) {
    var csv = '\ufeff' + rows.map(function (row) {
      return row.map(csvCell).join(',');
    }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function dateSlug() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function exportPrograms() {
    var items = filterPrograms();
    if (!items.length) {
      showToast('当前筛选下没有可导出的节目。', 'error');
      return;
    }
    var rows = [['编号', '姓名', '节目名称', '类型', '人数', '预计时长(分钟)', '简介', '伴奏道具设备需求', '联系方式(仅后台)', '同意公开', '状态', '筹备组备注', '提交时间']];
    items.forEach(function (r) {
      rows.push([padId(r.id), r.student_name, r.program_name, r.category, r.performers, r.duration_min || '', r.intro || '', r.needs || '', r.contact || '', r.public_ok ? '是' : '否', REG_STATUS[r.status] ? REG_STATUS[r.status].label : r.status, r.admin_note || '', formatDate(r.created_at)]);
    });
    downloadCsv('元旦联欢会-节目报名-' + dateSlug() + '.csv', rows);
    showToast('已导出 ' + items.length + ' 条节目报名。', 'success');
  }
  function exportIdeas() {
    var items = filterIdeas();
    if (!items.length) {
      showToast('当前筛选下没有可导出的创意。', 'error');
      return;
    }
    var rows = [['编号', '昵称', '类型', '创意标题', '具体内容', '同意公开', '状态', '筹备组备注', '提交时间']];
    items.forEach(function (it) {
      rows.push([padId(it.id), it.nickname, it.category, it.title, it.detail, it.public_ok ? '是' : '否', IDEA_STATUS[it.status] ? IDEA_STATUS[it.status].label : it.status, it.admin_note || '', formatDate(it.created_at)]);
    });
    downloadCsv('元旦联欢会-创意征集-' + dateSlug() + '.csv', rows);
    showToast('已导出 ' + items.length + ' 条创意。', 'success');
  }
  function initDashboardEvents() {
    $$('.admin-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var view = tab.dataset.view || 'programs';
        setView(view);
        if (view === 'settings') fillSettings();
      });
    });
    byId('refreshBtn').addEventListener('click', function () { loadDashboard(true); });
    byId('logoutBtn').addEventListener('click', function () { logout(''); });
    byId('copyNoticeBtn').addEventListener('click', copyNotice);
    byId('exportPrograms').addEventListener('click', exportPrograms);
    byId('exportIdeas').addEventListener('click', exportIdeas);

    var onProgramFilter = function () { renderPrograms(); };
    byId('searchPrograms').addEventListener('input', onProgramFilter);
    byId('filterPrograms').addEventListener('change', onProgramFilter);
    var onIdeaFilter = function () { renderIdeas(); };
    byId('searchIdeas').addEventListener('input', onIdeaFilter);
    byId('filterIdeas').addEventListener('change', onIdeaFilter);

    byId('settingsForm').addEventListener('submit', saveSettings);
    byId('passwordForm').addEventListener('submit', changePassword);

    document.addEventListener('change', function (event) {
      var select = event.target.closest ? event.target.closest('select[data-action="status"]') : null;
      if (!select) return;
      changeStatus(select.dataset.kind, select.dataset.id, select.value, select);
    });
    document.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('button[data-action]') : null;
      if (!btn) return;
      if (btn.dataset.action === 'save-note') saveNote(btn.dataset.kind, btn.dataset.id, btn);
      if (btn.dataset.action === 'delete') deleteRecord(btn.dataset.kind, btn.dataset.id);
    });
  }
  function initAdmin() {
    var share = getShareCode();
    if (share) {
      $$('a[href="./"]').forEach(function (a) { a.setAttribute('href', './?sharecode=' + encodeURIComponent(share)); });
    }
    initLogin();
    initDashboardEvents();
    if (state.token) {
      byId('loginView').hidden = true;
      byId('appView').hidden = false;
      document.title = '联欢会筹备台 · 2027 元旦联欢会';
      setView('programs');
      loadDashboard(false);
    } else {
      showLogin('');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdmin);
  } else {
    initAdmin();
  }
})();
