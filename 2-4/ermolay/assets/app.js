// Мобильное меню панели сотрудника
document.querySelectorAll('[data-menu-toggle]').forEach((button) => {
  const nav = document.getElementById(button.getAttribute('aria-controls'));
  const icon = button.querySelector('.material-symbols-outlined');
  button.addEventListener('click', () => {
    const open = nav.toggleAttribute('data-open');
    button.setAttribute('aria-expanded', String(open));
    icon.textContent = open ? 'close' : 'menu';
  });
});

// Зона загрузки модели: выбор файла и перетаскивание
document.querySelectorAll('[data-dropzone]').forEach((zone) => {
  const input = zone.querySelector('input[type=file]');
  const hint = zone.querySelector('[data-file-name]');
  const showName = () => {
    if (input.files.length) hint.textContent = input.files[0].name;
  };
  input.addEventListener('change', showName);
  ['dragenter', 'dragover'].forEach((type) =>
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.setAttribute('data-drag', '');
    }),
  );
  ['dragleave', 'drop'].forEach((type) =>
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.removeAttribute('data-drag');
    }),
  );
  zone.addEventListener('drop', (event) => {
    input.files = event.dataTransfer.files;
    showName();
  });
});

// Повтор пароля должен совпадать с паролем
document.querySelectorAll('[data-match]').forEach((repeat) => {
  const original = document.getElementById(repeat.dataset.match);
  const check = () =>
    repeat.setCustomValidity(repeat.value === original.value ? '' : 'Пароли не совпадают');
  repeat.addEventListener('input', check);
  original.addEventListener('input', check);
});

// Формы-заглушки: после проверки полей переходим на следующий экран
document.querySelectorAll('form[data-next]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    window.location.href = form.dataset.next;
  });
});

// Фильтры таблицы заявок
document.querySelectorAll('[data-filter-table]').forEach((table) => {
  const rows = [...table.tBodies[0].rows];
  const controls = [...document.querySelectorAll('[data-filter]')];
  const empty = document.getElementById(table.dataset.filterEmpty);
  const apply = () => {
    const query = {};
    controls.forEach((control) => (query[control.dataset.filter] = control.value.trim().toLowerCase()));
    let visible = 0;
    rows.forEach((row) => {
      const match =
        (!query.search || row.textContent.toLowerCase().includes(query.search)) &&
        (!query.status || row.dataset.status === query.status) &&
        (!query.material || row.dataset.material === query.material);
      row.hidden = !match;
      if (match) visible += 1;
    });
    if (empty) empty.hidden = visible > 0;
  };
  controls.forEach((control) => control.addEventListener('input', apply));
});
