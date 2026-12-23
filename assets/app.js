(function () {
  'use strict';

  var SETTINGS_FALLBACK = {
    event_name: '高三（10）班 · 2027 元旦联欢会',
    tagline: '把新年的第一束光，交给舞台',
    event_info: '时间、地点以班级通知为准',
    deadline_text: '节目报名与创意征集进行中'
  };

  var ERROR_TEXT = {
    invalid_name: '请填写 1–30 个字的姓名。',
    invalid_program: '请填写 1–80 个字的节目名称。',
    invalid_category: '请选择有效的类型。',
    invalid_performers: '表演人数需为 1–30 人。',
    invalid_duration: '节目时长需为 1–30 分钟。',
    intro_too_long: '节目简介请控制在 300 字以内。',
    needs_too_long: '伴奏与道具需求请控制在 200 字以内。',
    contact_too_long: '联系方式请控制在 60 字以内。',
    invalid_nickname: '昵称请控制在 20 个字以内。',
    invalid_title: '请填写 1–50 个字的创意标题。',
    invalid_detail: '请填写 1–500 个字的创意内容。',
    duplicate: '这个内容刚刚已经提交过啦，请勿重复提交。',
    service_unavailable: '云端服务暂时没有连上，请检查网络后刷新页面再试。',
    generic: '提交没有成功，请稍后再试，或直接联系筹备组。'
  };

  var state = {
    programs: [],
    ideas: [],
    regCount: 0,
    ideaCount: 0,
    settings: SETTINGS_FALLBACK,
    showAllPrograms: false,
    showAllIdeas: false
  };
  var PROGRAM_LIMIT = 4;
  var IDEA_LIMIT = 6;

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }
  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }
  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = String(value == null ? '' : value);
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function rpc(name, params) {
    if (!window.GalaCloud) {
      var err = new Error('service_unavailable');
      err.code = 'service_unavailable';
      return Promise.reject(err);
    }
    return window.GalaCloud.rpc(name, params);
  }
  function messageFor(err, serverError) {
    if (serverError && ERROR_TEXT[serverError]) return ERROR_TEXT[serverError];
    if (err && err.code === 'service_unavailable') return ERROR_TEXT.service_unavailable;
    return ERROR_TEXT.generic;
  }
  function showToast(message, type) {
    var root = document.getElementById('toastRoot');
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
  function initReveal() {
    var items = $$('.reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { observer.observe(el); });
    window.setTimeout(function () {
      items.forEach(function (el) { el.classList.add('is-visible'); });
    }, 2800);
  }

  function setActiveTab(tab, options) {
    var isSignup = tab !== 'idea';
    var tabSignup = document.getElementById('tab-signup');
    var tabIdea = document.getElementById('tab-idea');
    var panelSignup = document.getElementById('panel-signup');
    var panelIdea = document.getElementById('panel-idea');
    if (!tabSignup || !tabIdea || !panelSignup || !panelIdea) return;
    tabSignup.classList.toggle('is-active', isSignup);
    tabIdea.classList.toggle('is-active', !isSignup);
    tabSignup.setAttribute('aria-selected', String(isSignup));
    tabIdea.setAttribute('aria-selected', String(!isSignup));
    panelSignup.hidden = !isSignup;
    panelIdea.hidden = isSignup;
    if (options && options.focus) {
      var target = isSignup ? document.getElementById('signupName') : document.getElementById('ideaNickname');
      if (target) target.focus({ preventScroll: true });
    }
  }

  function initTabs() {
    var tabs = $$('.form-tab');
    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveTab(btn.dataset.tab, { focus: false });
      });
      btn.addEventListener('keydown', function (event) {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        var next = btn.dataset.tab === 'signup' ? 'idea' : 'signup';
        setActiveTab(next, { focus: false });
        var nextBtn = next === 'signup' ? document.getElementById('tab-signup') : document.getElementById('tab-idea');
        if (nextBtn) nextBtn.focus();
      });
    });
    document.addEventListener('click', function (event) {
      var trigger = event.target && event.target.closest ? event.target.closest('[data-tab-link]') : null;
      if (!trigger) return;
      setActiveTab(trigger.dataset.tabLink || trigger.getAttribute('data-tab-link'), { focus: false });
      if (trigger.tagName !== 'A') {
        var join = document.getElementById('join');
        if (join) join.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  function initHeader() {
    var header = document.getElementById('siteHeader');
    if (!header) return;
    function sync() {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
    }
    sync();
    window.addEventListener('scroll', sync, { passive: true });
  }
  function initCounters() {
    $$('[data-counter-for]').forEach(function (counter) {
      var input = document.getElementById(counter.dataset.counterFor);
      if (!input) return;
      var max = Number(input.getAttribute('maxlength')) || 0;
      function update() {
        var length = input.value.length;
        counter.textContent = length + ' / ' + max;
        counter.classList.toggle('is-near', max > 0 && length >= max * 0.9);
      }
      input.addEventListener('input', update);
      update();
    });
  }

  function showFormAlert(alertEl, message) {
    if (!alertEl) return;
    alertEl.textContent = message;
    alertEl.classList.add('is-visible');
  }

  function hideFormAlert(alertEl) {
    if (!alertEl) return;
    alertEl.classList.remove('is-visible');
    alertEl.textContent = '';
  }

  function clearFieldErrors(form) {
    $$('.has-error', form).forEach(function (el) { el.classList.remove('has-error'); });
    $$('.fieldset-error', form).forEach(function (el) { el.classList.remove('fieldset-error'); });
  }

  function failField(input, alertEl, message, fieldset) {
    if (fieldset) {
      fieldset.classList.add('fieldset-error');
    } else if (input) {
      var field = input.closest ? input.closest('.field') : null;
      if (field) field.classList.add('has-error');
    }
    showFormAlert(alertEl, message);
    if (input && input.focus) input.focus();
  }

  function bindErrorClearing(form, alertEl) {
    form.addEventListener('input', function (event) {
      var field = event.target.closest ? event.target.closest('.field') : null;
      if (field) field.classList.remove('has-error');
      hideFormAlert(alertEl);
    });
    form.addEventListener('change', function (event) {
      if (event.target.type === 'radio') {
        var fs = event.target.closest('fieldset');
        if (fs) fs.classList.remove('fieldset-error');
      }
      hideFormAlert(alertEl);
    });
  }
  function readSignup(form, alertEl) {
    clearFieldErrors(form);
    var name = form.student_name;
    var program = form.program_name;
    var performers = form.performers;
    var duration = form.duration_min;
    var intro = form.intro;
    var needs = form.needs;
    var contact = form.contact;
    var nameValue = name.value.trim();
    var programValue = program.value.trim();

    if (!nameValue || nameValue.length > 30) {
      failField(name, alertEl, '请填写 1-30 个字的姓名。');
      return null;
    }
    if (!programValue || programValue.length > 80) {
      failField(program, alertEl, '请填写 1-80 个字的节目名称。');
      return null;
    }
    var category = form.querySelector('input[name="category"]:checked');
    var categoryFs = document.getElementById('signupCategory').closest('fieldset');
    if (!category) {
      failField(null, alertEl, '请选择一个节目类型。', categoryFs);
      if (categoryFs) {
        categoryFs.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var firstRadio = categoryFs.querySelector('input');
        if (firstRadio) firstRadio.focus({ preventScroll: true });
      }
      return null;
    }

    var performersValue = Number(performers.value);
    if (!Number.isInteger(performersValue) || performersValue < 1 || performersValue > 30) {
      failField(performers, alertEl, '表演人数需为 1-30 人。');
      return null;
    }

    var durationValue = null;
    if (duration.value.trim() !== '') {
      durationValue = Number(duration.value);
      if (!Number.isInteger(durationValue) || durationValue < 1 || durationValue > 30) {
        failField(duration, alertEl, '节目时长需为 1-30 分钟。');
        return null;
      }
    }

    var introValue = intro.value.trim();
    var needsValue = needs.value.trim();
    var contactValue = contact.value.trim();
    if (introValue.length > 300) {
      failField(intro, alertEl, '节目简介请控制在 300 字以内。');
      return null;
    }
    if (needsValue.length > 200) {
      failField(needs, alertEl, '伴奏与道具需求请控制在 200 字以内。');
      return null;
    }
    if (contactValue.length > 60) {
      failField(contact, alertEl, '联系方式请控制在 60 字以内。');
      return null;
    }

    return {
      p_student_name: nameValue,
      p_program_name: programValue,
      p_category: category.value,
      p_performers: performersValue,
      p_duration_min: durationValue,
      p_intro: introValue,
      p_needs: needsValue,
      p_contact: contactValue,
      p_public_ok: document.getElementById('signupPublic').checked
    };
  }
  function readIdea(form, alertEl) {
    clearFieldErrors(form);
    var nickname = form.nickname;
    var title = form.idea_title;
    var detail = form.idea_detail;
    var nicknameValue = nickname.value.trim();
    var titleValue = title.value.trim();
    var detailValue = detail.value.trim();

    if (nicknameValue.length > 20) {
      failField(nickname, alertEl, '昵称请控制在 20 个字以内。');
      return null;
    }
    var category = form.querySelector('input[name="idea_category"]:checked');
    var categoryFs = document.getElementById('ideaCategory').closest('fieldset');
    if (!category) {
      failField(null, alertEl, '请选择一个创意类型。', categoryFs);
      if (categoryFs) {
        categoryFs.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var firstRadio = categoryFs.querySelector('input');
        if (firstRadio) firstRadio.focus({ preventScroll: true });
      }
      return null;
    }
    if (!titleValue || titleValue.length > 50) {
      failField(title, alertEl, '请填写 1-50 个字的创意标题。');
      return null;
    }
    if (!detailValue || detailValue.length > 500) {
      failField(detail, alertEl, '请填写 1-500 个字的创意内容。');
      return null;
    }
    return {
      p_nickname: nicknameValue,
      p_category: category.value,
      p_title: titleValue,
      p_detail: detailValue,
      p_public_ok: document.getElementById('ideaPublic').checked
    };
  }
  function refreshCounters(form) {
    $$('[data-counter-for]', form).forEach(function (counter) {
      var input = document.getElementById(counter.dataset.counterFor);
      if (input) input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  function initSignupForm() {
    var form = document.getElementById('signupForm');
    if (!form) return;
    var alertEl = document.getElementById('signupAlert');
    var btn = document.getElementById('signupSubmit');
    var success = document.getElementById('signupSuccess');
    var buttonHtml = btn.innerHTML;
    bindErrorClearing(form, alertEl);

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (btn.disabled) return;
      var payload = readSignup(form, alertEl);
      if (!payload) return;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.innerHTML = '<span>正在提交...</span><svg class="icon"><use href="assets/icons.svg#i-refresh"></use></svg>';
      try {
        var data = await rpc('submit_registration', payload);
        if (!data || !data.ok) {
          showFormAlert(alertEl, messageFor(null, data && data.error));
          return;
        }
        setText('successSignupName', payload.p_student_name);
        setText('successSignupProgram', payload.p_program_name);
        setText('successSignupCategory', payload.p_category);
        setText('successSignupId', '#' + String(data.id).padStart(4, '0'));
        form.hidden = true;
        success.hidden = false;
        form.reset();
        clearFieldErrors(form);
        refreshCounters(form);
        showToast('节目报名已提交，等筹备组确认。', 'success');
        success.scrollIntoView({ behavior: 'smooth', block: 'center' });
        loadHome(true);
      } catch (err) {
        showFormAlert(alertEl, messageFor(err));
      } finally {
        btn.disabled = false;
        btn.classList.remove('is-loading');
        btn.innerHTML = buttonHtml;
      }
    });

    var again = document.getElementById('signupAgain');
    if (again) {
      again.addEventListener('click', function () {
        success.hidden = true;
        form.hidden = false;
        clearFieldErrors(form);
        hideFormAlert(alertEl);
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var name = document.getElementById('signupName');
        if (name) name.focus({ preventScroll: true });
      });
    }
  }
  function initIdeaForm() {
    var form = document.getElementById('ideaForm');
    if (!form) return;
    var alertEl = document.getElementById('ideaAlert');
    var btn = document.getElementById('ideaSubmit');
    var success = document.getElementById('ideaSuccess');
    var buttonHtml = btn.innerHTML;
    bindErrorClearing(form, alertEl);

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (btn.disabled) return;
      var payload = readIdea(form, alertEl);
      if (!payload) return;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.innerHTML = '<span>正在提交...</span><svg class="icon"><use href="assets/icons.svg#i-refresh"></use></svg>';
      try {
        var data = await rpc('submit_idea', payload);
        if (!data || !data.ok) {
          showFormAlert(alertEl, messageFor(null, data && data.error));
          return;
        }
        setText('successIdeaCategory', payload.p_category);
        setText('successIdeaTitle', payload.p_title);
        setText('successIdeaId', '#' + String(data.id).padStart(4, '0'));
        form.hidden = true;
        success.hidden = false;
        form.reset();
        clearFieldErrors(form);
        refreshCounters(form);
        showToast('金点子已送达，感谢你的创意。', 'success');
        success.scrollIntoView({ behavior: 'smooth', block: 'center' });
        loadHome(true);
      } catch (err) {
        showFormAlert(alertEl, messageFor(err));
      } finally {
        btn.disabled = false;
        btn.classList.remove('is-loading');
        btn.innerHTML = buttonHtml;
      }
    });

    var again = document.getElementById('ideaAgain');
    if (again) {
      again.addEventListener('click', function () {
        success.hidden = true;
        form.hidden = false;
        clearFieldErrors(form);
        hideFormAlert(alertEl);
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var title = document.getElementById('ideaTitle');
        if (title) title.focus({ preventScroll: true });
      });
    }
  }
  function applySettings(settings) {
    var s = settings || SETTINGS_FALLBACK;
    setText('heroEventName', s.event_name);
    setText('heroEventInfo', s.event_info);
    setText('heroDeadline', s.deadline_text);
    document.title = s.event_name + ' · 节目报名与创意征集';
  }

  function renderStats() {
    setText('statRegs', state.regCount);
    setText('statPrograms', state.programs.length);
    setText('statIdeas', state.ideaCount);
    setText('statAdopted', state.ideas.length);
  }

  function programCard(item, index) {
    var meta = '<span>表演者：' + esc(item.student_name) + '</span><span class="dot">·</span><span>' + esc(item.performers) + ' 人</span>';
    if (item.duration_min) {
      meta += '<span class="dot">·</span><span>约 ' + esc(item.duration_min) + ' 分钟</span>';
    }
    var intro = item.intro ? '<p class="program-intro">' + esc(item.intro) + '</p>' : '';
    return '<article class="program-card">' +
      '<div class="program-index">' + String(index + 1).padStart(2, '0') + '</div>' +
      '<div class="program-info">' +
        '<h4>' + esc(item.program_name) + '</h4>' +
        '<div class="program-meta">' + meta + '</div>' +
        intro +
      '</div>' +
      '<div class="program-side">' +
        '<span class="type-tag">' + esc(item.category) + '</span>' +
        '<span class="status-badge">✦ 已入选</span>' +
      '</div>' +
    '</article>';
  }

  function emptyPrograms() {
    return '<div class="empty-stage">' +
      '<div class="empty-icon"><svg class="icon"><use href="assets/icons.svg#i-mic"></use></svg></div>' +
      '<h4>舞台还空着，第一个节目等你来报。</h4>' +
      '<p>不用完美，敢站上来就很酷。填个节目名和类型，筹备组就会看到。</p>' +
      '<button class="btn btn-primary" type="button" data-tab-link="signup">我要报名节目<svg class="icon"><use href="assets/icons.svg#i-arrow"></use></svg></button>' +
    '</div>';
  }

  function ideaNote(item) {
    return '<article class="idea-note">' +
      '<div class="idea-note-head">' +
        '<span class="idea-cat">' + esc(item.category) + '</span>' +
        '<span class="idea-adopted">✦ 已采纳</span>' +
      '</div>' +
      '<h4>' + esc(item.title) + '</h4>' +
      '<p>' + esc(item.detail) + '</p>' +
      '<div class="idea-note-foot">— 来自一位同学的金点子</div>' +
    '</article>';
  }

  function emptyIdeas() {
    return '<div class="empty-stage">' +
      '<div class="empty-icon"><svg class="icon"><use href="assets/icons.svg#i-bulb"></use></svg></div>' +
      '<h4>灵感墙还空着，来丢第一个金点子。</h4>' +
      '<p>一个小游戏、一个活动环节，或者你想要的联欢会样子，都可以一键提交，还能匿名。</p>' +
      '<button class="btn btn-primary" type="button" data-tab-link="idea">一键提创意<svg class="icon"><use href="assets/icons.svg#i-spark"></use></svg></button>' +
    '</div>';
  }
  function renderPrograms() {
    var list = document.getElementById('programList');
    if (!list) return;
    var items = state.programs;
    var count = document.getElementById('programLineupCount');
    var more = document.getElementById('programsMore');
    if (count) {
      count.textContent = items.length ? '共 ' + items.length + ' 个节目已亮相' : '等待第一个节目';
    }
    if (!items.length) {
      list.innerHTML = emptyPrograms();
      if (more) more.hidden = true;
      return;
    }
    var visible = state.showAllPrograms ? items : items.slice(0, PROGRAM_LIMIT);
    list.innerHTML = visible.map(programCard).join('');
    if (more) {
      more.hidden = items.length <= PROGRAM_LIMIT;
      more.classList.toggle('is-open', state.showAllPrograms);
      var moreLabel = state.showAllPrograms
        ? '收起节目'
        : '展开更多节目（还有 ' + (items.length - PROGRAM_LIMIT) + ' 个）';
      more.innerHTML = moreLabel + '<svg class="icon"><use href="assets/icons.svg#i-chevron"></use></svg>';
    }
  }
  function renderIdeas() {
    var wall = document.getElementById('ideasWall');
    if (!wall) return;
    var items = state.ideas;
    var count = document.getElementById('ideaWallCount');
    var more = document.getElementById('ideasMore');
    if (count) {
      count.textContent = items.length ? '共 ' + items.length + ' 条创意已上线' : '灵感正在酝酿';
    }
    if (!items.length) {
      wall.innerHTML = emptyIdeas();
      if (more) more.hidden = true;
      return;
    }
    var visible = items;
    if (!state.showAllIdeas) {
      visible = items.slice(0, 6);
    }
    wall.innerHTML = visible.map(ideaNote).join('');
    if (more) {
      more.hidden = items.length <= 6;
      more.classList.toggle('is-open', state.showAllIdeas);
      var label = '展开更多创意（还有 ' + Math.max(0, items.length - 6) + ' 条）';
      if (state.showAllIdeas) {
        label = '收起创意';
      }
      more.textContent = label;
    }
  }
  function showCloudWarning(message) {
    var box = document.getElementById('cloudWarning');
    if (!box) {
      var layout = document.querySelector('.join-layout');
      if (!layout || !layout.parentNode) return;
      box = document.createElement('div');
      box.id = 'cloudWarning';
      box.className = 'cloud-warning';
      layout.parentNode.insertBefore(box, layout);
    }
    box.innerHTML = '<div class="cloud-warning-text"><strong>实时数据暂时没连上</strong><span>' +
      esc(message) + '</span></div><button type="button" class="btn btn-outline-dark btn-sm" id="cloudRetry">重新连接</button>';
    var retry = document.getElementById('cloudRetry');
    if (retry) retry.addEventListener('click', function () { loadHome(true); });
  }

  function hideCloudWarning() {
    var box = document.getElementById('cloudWarning');
    if (box && box.parentNode) box.parentNode.removeChild(box);
  }
  async function loadHome(silent) {
    var hadWarning = !!document.getElementById('cloudWarning');
    try {
      var data = await rpc('public_gala_home', {});
      if (!data || data.ok === false) throw new Error('bad_response');
      state.settings = data.settings || SETTINGS_FALLBACK;
      state.programs = Array.isArray(data.programs) ? data.programs : [];
      state.ideas = Array.isArray(data.ideas) ? data.ideas : [];
      state.regCount = Number(data.registration_count) || 0;
      state.ideaCount = Number(data.idea_count) || 0;
      applySettings(state.settings);
      renderStats();
      renderPrograms();
      renderIdeas();
      hideCloudWarning();
      if (hadWarning) showToast('已重新连接，实时数据已更新。', 'success');
    } catch (err) {
      renderPrograms();
      renderIdeas();
      showCloudWarning('请检查网络后点「重新连接」；如果仍然失败，请稍后刷新页面。');
    }
  }
  function initProgramMore() {
    var btn = document.getElementById('programsMore');
    if (!btn) return;
    btn.addEventListener('click', function () {
      state.showAllPrograms = !state.showAllPrograms;
      renderPrograms();
    });
  }
  function initIdeaMore() {
    var btn = document.getElementById('ideasMore');
    if (!btn) return;
    btn.addEventListener('click', function () {
      state.showAllIdeas = !state.showAllIdeas;
      renderIdeas();
    });
  }
  function initHome() {
    var shareMatch = window.location.search.match(/[?&]sharecode=([^&#]+)/);
    if (shareMatch) {
      try { window.localStorage.setItem('gala_sharecode', shareMatch[1]); } catch (err) {}
    }
    applySettings(SETTINGS_FALLBACK);
    initHeader();
    initReveal();
    initTabs();
    initCounters();
    initSignupForm();
    initIdeaForm();
    initProgramMore();
    initIdeaMore();
    loadHome(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHome);
  } else {
    initHome();
  }
})();
