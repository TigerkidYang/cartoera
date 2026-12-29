const $ = selector => document.querySelector(selector);
const theme = $('#theme');
const system = matchMedia('(prefers-color-scheme: dark)');
function syncTheme() {
  const setting = document.documentElement.dataset.theme;
  theme.setAttribute('aria-pressed', setting ? setting === 'dark' : system.matches);
}
syncTheme();
system.addEventListener('change', syncTheme);
theme.onclick = () => {
  const value = theme.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
  document.documentElement.dataset.theme = value;
  syncTheme();
  try { localStorage.setItem('theme', value); } catch {}
};

const menu = $('#menu');
document.addEventListener('click', event => {
  menu.setAttribute('aria-expanded', menu.contains(event.target) && menu.getAttribute('aria-expanded') !== 'true');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', false);
    menu.focus();
  }
});

function segments(selector, select) {
  const group = $(selector);
  const buttons = [...group.children];
  buttons.forEach((button, index) => {
    button.onclick = () => {
      group.style.setProperty('--index', index);
      buttons.forEach(item => item.setAttribute('aria-pressed', item === button));
      select(index);
    };
    button.onkeydown = event => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const target = buttons[(index + step + buttons.length) % buttons.length];
      target.focus();
      target.click();
    };
  });
}

const maps = [
  ['tang-750-dark', 'Tang China and the Western Regions, 750'],
  ['serbia-evolution', 'Serbia and Yugoslavia, 1878–1995. The 1995 shading includes parts of Bosnia and Herzegovina.'],
  ['napoleon-1812', 'Napoleon’s 1812 campaign from Warsaw to Moscow, with schematic routes'],
  ['primitives-gallery', 'Cartographic primitives over Europe, 1812']
];
let current = 0;
function showMap(image, index) {
  const [file, caption] = maps[index];
  image.src = './assets/hero-' + file + '.png';
  image.alt = caption;
}
segments('#gallery .segments', index => {
  current = index;
  showMap($('#gallery img'), index);
  $('#gallery .stage').setAttribute('aria-label', 'Zoom in on ' + maps[index][1]);
  $('figcaption span').textContent = maps[index][1];
  $('figcaption a').href = 'https://github.com/TigerkidYang/cartoera/blob/main/examples/showcase-en/' + maps[index][0] + '.yaml';
});

const dialog = $('dialog');
const viewer = $('.viewer');
let viewing;
function sizeMap(full) {
  viewer.classList.toggle('full', full);
  $('#zoom').textContent = full ? 'Fit map' : 'Actual size';
  viewer.scrollLeft = (viewer.scrollWidth - viewer.clientWidth) / 2;
  viewer.scrollTop = (viewer.scrollHeight - viewer.clientHeight) / 2;
}
function inspect(index) {
  viewing = (index + maps.length) % maps.length;
  sizeMap(false);
  showMap($('.viewer img'), viewing);
  if (!dialog.open) dialog.showModal();
}
$('#gallery .stage').onclick = () => inspect(current);
$('section > .stage').onclick = () => inspect(3);
$('#prev').onclick = () => inspect(viewing - 1);
$('#next').onclick = () => inspect(viewing + 1);
$('#zoom').onclick = $('.viewer button').onclick = () => sizeMap(!viewer.classList.contains('full'));
$('#close').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};
dialog.onkeydown = event => {
  if (viewer.classList.contains('full')) return;
  if (event.key === 'ArrowLeft') inspect(viewing - 1);
  if (event.key === 'ArrowRight') inspect(viewing + 1);
};

const quick = $('#quickstart');
const instructions = [
  ['JSON', quick.querySelector('p').textContent, quick.querySelector('code').textContent],
  ['Shell', 'Install Node.js 20 or newer and save the Serbia example above as map.yaml.',
    'npm install -g @cartoera/cli\ncartoera pack fetch\ncartoera render map.yaml -o serbia.svg'],
  ['Agent skill', 'Open the skill in the repository and give your agent the instructions below.',
    'Read skills/cartoera/SKILL.md. Check the available polities for 1913, then render examples/serbia-1913.yaml and report any layout warnings.']
];
segments('#quickstart .segments', index => {
  const [title, hint, code] = instructions[index];
  quick.querySelector('.bar').firstChild.textContent = title;
  quick.querySelector('p').textContent = hint;
  quick.querySelector('code').textContent = code;
  quick.querySelector('a').hidden = index !== 2;
  quick.querySelector('.copy span').textContent = 'Copy';
});

for (const button of document.querySelectorAll('.copy')) {
  const label = button.querySelector('span');
  label.setAttribute('aria-live', 'polite');
  let timer;
  button.onclick = async () => {
    const code = button.closest('.snippet').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent = 'Copied';
    } catch {
      window.getSelection().selectAllChildren(code);
      label.textContent = 'Copy manually';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = 'Copy'; }, 1800);
  };
}
