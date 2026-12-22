(() => {
  const form = document.getElementById('appointment-form');
  const steps = [...document.querySelectorAll('.step')];
  const error = document.getElementById('form-error');
  const back = document.getElementById('back');
  const next = document.getElementById('next');
  const submit = document.getElementById('submit');
  const date = document.getElementById('visit-date');
  let current = 0;
  const localToday = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
  date.min = localToday();
  function show(index) {
    current = index;
    steps.forEach((step, i) => { step.hidden = i !== index; });
    document.getElementById('step-number').textContent = String(index + 1).padStart(2, '0');
    document.getElementById('progress-fill').style.width = `${(index + 1) * 25}%`;
    back.hidden = index === 0;
    next.hidden = index === 3;
    submit.hidden = index !== 3;
    error.hidden = true;
    if (index === 3) review();
    document.querySelector('.booking-heading').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function fail(message, target) { error.textContent = message; error.hidden = false; target?.focus(); return false; }
  function validStep() {
    if (current === 0 && !form.querySelector('[name="service"]:checked')) return fail('Choose the type of care you need.', form.querySelector('[name="service"]'));
    if (current === 1) {
      if (!date.value || date.value < localToday()) return fail('Choose a future date for your visit.', date);
      if (!document.getElementById('visit-time').value) return fail('Choose a preferred time of day.', document.getElementById('visit-time'));
    }
    if (current === 2) {
      const name = document.getElementById('patient-name');
      const phone = document.getElementById('patient-phone');
      if (name.value.trim().length < 2) return fail('Enter your full name.', name);
      if (phone.value.replace(/\D/g, '').length < 7) return fail('Enter a phone number with at least seven digits.', phone);
    }
    return true;
  }
  function review() {
    const values = [
      ['Care', form.querySelector('[name="service"]:checked')?.value || ''],
      ['Preferred date', new Date(`${date.value}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })],
      ['Preferred time', document.getElementById('visit-time').value],
      ['Name', document.getElementById('patient-name').value.trim()],
      ['Phone', document.getElementById('patient-phone').value.trim()]
    ];
    const note = document.getElementById('patient-note').value.trim();
    if (note) values.push(['Note', note]);
    const list = document.getElementById('review-list');
    list.replaceChildren();
    values.forEach(([label, value]) => { const row = document.createElement('div'); const dt = document.createElement('dt'); const dd = document.createElement('dd'); dt.textContent = label; dd.textContent = value; row.append(dt, dd); list.append(row); });
  }
  next.addEventListener('click', () => { if (validStep()) show(current + 1); });
  back.addEventListener('click', () => show(current - 1));
  form.addEventListener('submit', event => { event.preventDefault(); if (!validStep()) return; form.hidden = true; document.querySelector('.progress').hidden = true; document.querySelector('.booking-heading').hidden = true; document.getElementById('confirmation').hidden = false; document.getElementById('confirmation').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  document.getElementById('restart').addEventListener('click', () => { form.reset(); date.min = localToday(); form.hidden = false; document.querySelector('.progress').hidden = false; document.querySelector('.booking-heading').hidden = false; document.getElementById('confirmation').hidden = true; show(0); });
})();
