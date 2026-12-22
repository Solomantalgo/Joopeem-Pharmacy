(() => {
  const $ = selector => document.querySelector(selector);
  const form = $('#appointment-form'), steps = [...document.querySelectorAll('.step')];
  const tabs = [...document.querySelectorAll('.portal-tab')];
  const state = { step: 0, date: '', time: '', requests: [] };
  const dayKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const dayFromKey = key => new Date(key + 'T12:00:00');
  const formatDate = key => dayFromKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const closed = date => date.getDay() === 0 || ['01-01', '12-25'].includes(dayKey(date).slice(5));
  const timeLabel = hour => String(hour).padStart(2, '0') + ':00';
  const error = $('#form-error');
  const setError = (message, target) => { error.textContent = message; error.hidden = false; target?.focus(); return false; };
  const clearError = () => { error.hidden = true; error.textContent = ''; };
  function showView(name) {
    tabs.forEach(tab => { const active = tab.dataset.view === name; tab.classList.toggle('active', active); active ? tab.setAttribute('aria-current', 'page') : tab.removeAttribute('aria-current'); });
    document.querySelectorAll('.view').forEach(view => { view.hidden = view.id !== name + '-view'; });
    if (name === 'appointments') renderRequests();
    if (window.matchMedia('(min-width: 901px)').matches) $('.content-column').scrollTo({ top: 0, behavior: 'smooth' });
    else $('#workspace').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function renderDates() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dates = [];
    for (let offset = 0; offset < 28 && dates.length < 18; offset++) {
      const candidate = new Date(today); candidate.setDate(today.getDate() + offset);
      if (!closed(candidate)) dates.push(candidate);
    }
    const box = $('#date-options'); box.replaceChildren();
    dates.forEach(candidate => {
      const key = dayKey(candidate), button = document.createElement('button');
      button.type = 'button'; button.className = 'date-option';
      button.setAttribute('aria-label', formatDate(key));
      button.innerHTML = '<small></small><strong></strong><small></small>';
      button.children[0].textContent = candidate.toLocaleDateString(undefined, { weekday: 'short' });
      button.children[1].textContent = String(candidate.getDate());
      button.children[2].textContent = candidate.toLocaleDateString(undefined, { month: 'short' });
      button.addEventListener('click', () => { state.date = key; state.time = ''; box.querySelectorAll('button').forEach(item => item.classList.remove('selected')); button.classList.add('selected'); renderTimes(); clearError(); });
      box.append(button);
    });
    if (!dates.some(d => dayKey(d) === state.date)) { state.date = ''; state.time = ''; }
    else box.querySelector('[aria-label="' + formatDate(state.date) + '"]')?.classList.add('selected');
    renderTimes();
  }
  function renderTimes() {
    const box = $('#time-options'); box.replaceChildren();
    if (!state.date) { const p = document.createElement('p'); p.className = 'helper'; p.textContent = 'Choose a day to see its time slots.'; box.append(p); return; }
    const selected = dayFromKey(state.date);
    const hours = selected.getDay() === 6 ? [9, 10, 11, 12] : [9, 10, 11, 12, 14, 15, 16];
    const now = new Date();
    hours.forEach((hour, index) => {
      const available = !(selected.toDateString() === now.toDateString() && hour <= now.getHours() + 1) && (selected.getDate() + selected.getMonth() + index) % 4 !== 0 && !state.requests.some(request => request.date === state.date && request.time === timeLabel(hour));
      const button = document.createElement('button'); button.type = 'button'; button.className = 'time-option'; button.textContent = timeLabel(hour);
      button.disabled = !available; button.title = available ? 'Available appointment time' : 'Unavailable appointment time'; button.setAttribute('aria-label', timeLabel(hour) + (available ? ' available' : ' unavailable'));
      if (state.time === timeLabel(hour) && available) button.classList.add('selected');
      button.addEventListener('click', () => { state.time = timeLabel(hour); box.querySelectorAll('button').forEach(item => item.classList.remove('selected')); button.classList.add('selected'); clearError(); });
      box.append(button);
    });
    if (!box.querySelector('.selected')) state.time = '';
  }
  function showStep(index) {
    state.step = index; steps.forEach((step, i) => { step.hidden = i !== index; });
    document.querySelectorAll('.step-dot').forEach((dot, i) => { dot.classList.toggle('is-active', i === index); dot.classList.toggle('is-done', i < index); });
    $('#back').hidden = index === 0; $('#next').hidden = index === 3; $('#submit').hidden = index !== 3;
    clearError(); if (index === 1) renderDates(); if (index === 3) renderReview();
    $('#booking').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function validStep() {
    if (state.step === 0 && !form.querySelector('[name="service"]:checked')) return setError('Choose a service to continue.', form.querySelector('[name="service"]'));
    if (state.step === 1 && (!state.date || !state.time)) return setError('Choose an available day and time.', $('#date-options'));
    if (state.step === 2) {
      if ($('#patient-name').value.trim().length < 2) return setError('Enter your full name.', $('#patient-name'));
      if ($('#patient-phone').value.replace(/\D/g, '').length < 7) return setError('Enter a phone number with at least seven digits.', $('#patient-phone'));
    }
    return true;
  }
  function values() { return { service: form.querySelector('[name="service"]:checked')?.value || '', date: state.date, time: state.time, name: $('#patient-name').value.trim(), phone: $('#patient-phone').value.trim(), note: $('#patient-note').value.trim() }; }
  function renderReview() {
    const data = values(), entries = [['Service', data.service], ['Date', formatDate(data.date)], ['Time', data.time], ['Name', data.name], ['Phone', data.phone]];
    if (data.note) entries.push(['Note', data.note]);
    const list = $('#review-list'); list.replaceChildren();
    entries.forEach(([key, value]) => { const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = key; dd.textContent = value; row.append(dt, dd); list.append(row); });
  }
  function renderRequests() {
    const box = $('#appointment-list'); box.replaceChildren();
    if (!state.requests.length) {
      const empty = document.createElement('div'); empty.className = 'empty-card'; empty.innerHTML = '<h2>No appointment requests yet</h2><p>Your requests will appear here after you choose a service and time.</p>';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'next'; button.textContent = 'Request a visit'; button.style.marginTop = '20px'; button.addEventListener('click', () => showView('request')); empty.append(button); box.append(empty); return;
    }
    state.requests.forEach(data => { const card = document.createElement('article'); card.className = 'appointment-card'; const badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = 'AWAITING CONFIRMATION'; const title = document.createElement('strong'); title.textContent = data.service; const detail = document.createElement('p'); detail.textContent = formatDate(data.date) + ' at ' + data.time + ' · ' + data.name; card.append(badge, title, detail); box.append(card); });
  }
  tabs.forEach(tab => tab.addEventListener('click', () => showView(tab.dataset.view)));
  $('#next').addEventListener('click', () => { if (validStep()) showStep(state.step + 1); });
  $('#back').addEventListener('click', () => showStep(state.step - 1));
  form.addEventListener('submit', event => { event.preventDefault(); if (!validStep()) return; state.requests.unshift(values()); form.hidden = true; $('.stepper').hidden = true; $('#confirmation').hidden = false; $('#booking').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('#restart').addEventListener('click', () => { form.reset(); state.date = ''; state.time = ''; form.hidden = false; $('.stepper').hidden = false; $('#confirmation').hidden = true; showView('request'); showStep(0); });
  $('#view-appointments').addEventListener('click', () => showView('appointments'));
  $('#help-start').addEventListener('click', () => showView('request'));
  $('#menu-button').addEventListener('click', () => { const open = $('#nav').classList.toggle('open'); $('#menu-button').setAttribute('aria-expanded', String(open)); });
  $('#language-toggle').addEventListener('click', () => { const open = !$('#language-menu').hidden; $('#language-menu').hidden = open; $('#language-toggle').setAttribute('aria-expanded', String(!open)); });
  $('#language-menu').addEventListener('click', event => { const option = event.target.closest('[data-language]'); if (!option) return; $('#language-current').textContent = option.dataset.language.toUpperCase(); $('#language-menu').querySelectorAll('[data-language]').forEach(item => item.setAttribute('aria-checked', String(item === option))); $('#language-menu').hidden = true; $('#language-toggle').setAttribute('aria-expanded', 'false'); });
  function updateBranchStatus() {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kampala', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const hour = Number(parts.find(part => part.type === 'hour').value), minute = Number(parts.find(part => part.type === 'minute').value);
    const open = hour * 60 + minute >= 420;
    const status = document.querySelector('[data-notice-status]'), dot = document.querySelector('[data-notice-dot]');
    const veryNarrow = window.matchMedia('(max-width: 320px)').matches;
    if (status) status.textContent = open ? (veryNarrow ? 'Open · Midnight' : 'Open now · Closes at 12 Midnight') : (veryNarrow ? 'Closed · 7 AM' : 'Closed · Opens at 7:00 AM');
    if (dot) dot.classList.toggle('is-closed', !open);
  }
  updateBranchStatus(); setInterval(updateBranchStatus, 60_000);
  renderDates();
})();
