"use strict";

// Panels keep their place in the grid. Only visibility and focusability change.
function showPanel(panel, visible) {
  panel.classList.toggle('is-active', visible);
  panel.inert = !visible;
  panel.toggleAttribute('inert', !visible);
  panel.setAttribute('aria-hidden', String(!visible));
}

function bindTabKeys(list, tabs, activate) {
  tabs.forEach((tab, index) => {
    tab.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const vertical = list.getAttribute('aria-orientation') === 'vertical';
      let next;
      if (event.key === (vertical ? 'ArrowUp' : 'ArrowLeft')) next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === (vertical ? 'ArrowDown' : 'ArrowRight')) next = (index + 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      activate(tabs[next]);
      tabs[next].focus({ preventScroll: true });
    });
  });
}

// Each browser remembers the selected feature within every category.
document.querySelectorAll('[data-feature-browser]').forEach(browser => {
  const categories = browser.querySelector('.feature-categories');
  if (!categories) return;
  const tabs = [...categories.querySelectorAll('[role="tab"]')];
  const groups = [...browser.querySelectorAll('.feature-group')];
  const descriptions = [...browser.querySelectorAll('.feature-description')];
  const groupById = new Map(groups.map(group => [group.id, group]));
  const descriptionById = new Map(descriptions.map(description => [description.id, description]));
  const selectedByGroup = new Map();
  if (!tabs.length || !descriptions.length || tabs.some(tab => !groupById.has(tab.getAttribute('aria-controls')))) return;
  if (groups.some(group => {
    const buttons = [...group.querySelectorAll('.feature-button')];
    if (!buttons.length || buttons.some(button => !descriptionById.has(button.getAttribute('aria-controls')))) return true;
    selectedByGroup.set(group, buttons.find(button => button.getAttribute('aria-pressed') === 'true') || buttons[0]);
    return false;
  })) return;

  let activeGroup;
  const selectFeature = (group, button) => {
    selectedByGroup.set(group, button);
    group.querySelectorAll('.feature-button').forEach(item => {
      item.setAttribute('aria-pressed', String(item === button));
    });
    if (group !== activeGroup) return;
    const selectedDescription = descriptionById.get(button.getAttribute('aria-controls'));
    descriptions.forEach(description => showPanel(description, description === selectedDescription));
  };
  const activateCategory = tab => {
    activeGroup = groupById.get(tab.getAttribute('aria-controls'));
    tabs.forEach(item => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    });
    groups.forEach(group => showPanel(group, group === activeGroup));
    selectFeature(activeGroup, selectedByGroup.get(activeGroup));
  };

  groups.forEach(group => {
    group.querySelectorAll('.feature-button').forEach(button => {
      button.addEventListener('click', () => selectFeature(group, button));
    });
    selectFeature(group, selectedByGroup.get(group));
  });
  tabs.forEach(tab => tab.addEventListener('click', () => activateCategory(tab)));
  bindTabKeys(categories, tabs, activateCategory);
  activateCategory(tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
  browser.classList.add('is-enhanced');
});

// Connection modes.
document.querySelectorAll('.connection-options').forEach(list => {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  if (!tabs.length || panels.some(panel => !panel)) return;
  const activate = tab => {
    tabs.forEach((item, index) => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      showPanel(panels[index], selected);
    });
    document.querySelector('.connection-visual').dataset.mode = tab.id.replace('connect-', '');
  };
  tabs.forEach(tab => tab.addEventListener('click', () => activate(tab)));
  bindTabKeys(list, tabs, activate);
  activate(tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
});

const menu = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');
if (menu && navLinks) {
  const closeMenu = () => {
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', '打开导航');
    navLinks.classList.remove('is-open');
  };
  menu.addEventListener('click', () => {
    const expanded = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(expanded));
    menu.setAttribute('aria-label', expanded ? '关闭导航' : '打开导航');
    navLinks.classList.toggle('is-open', expanded);
  });
  navLinks.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || menu.getAttribute('aria-expanded') !== 'true') return;
    event.preventDefault();
    closeMenu();
    menu.focus({ preventScroll: true });
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.nav')) closeMenu();
  });
  matchMedia('(min-width: 760px)').addEventListener('change', closeMenu);
}

const copyButton = document.querySelector('.copy-contact');
const copyStatus = document.querySelector('.copy-status');
if (copyButton && copyStatus) {
  let copyTimer;
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copyButton.dataset.copy);
      copyStatus.textContent = '已复制';
    } catch {
      copyStatus.textContent = '请长按号码复制';
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyStatus.textContent = ''; }, 4000);
  });
}

const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();
document.documentElement.classList.add('has-js');

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = value => Math.min(1, Math.max(0, value));
function between(value, from, to) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

// Mirror Android LaunchMotion (LaunchReveal.kt) in the original 96.8-unit viewport.
function launch() {
  const cover = document.querySelector('.launch');
  const art = cover.querySelector('.launch-art');
  const dim = cover.querySelector('.launch-dim');
  let frame;
  function finish() {
    cover.hidden = true;
    cancelAnimationFrame(frame);
    for (const name of ['pointerdown', 'keydown', 'scroll', 'pagehide']) {
      window.removeEventListener(name, finish);
    }
    reducedMotion.removeEventListener('change', finish);
  }
  if (cover.hidden || scrollY || reducedMotion.matches) return finish();
  for (const name of ['pointerdown', 'keydown', 'scroll', 'pagehide']) {
    window.addEventListener(name, finish, { passive: true });
  }
  reducedMotion.addEventListener('change', finish);
  const width = cover.offsetWidth;
  const height = cover.offsetHeight;
  const unit = 288 / 96.8;
  const slope = (61.64 - 35.34) / (68.06 - 39.94);
  const clearScale = Math.max((width + slope * height) / 11.02, height / 28.12) * 1.01 / unit;
  const loadingScale = ms => .95 + .05 * (1 - clamp(ms / 1200)) ** 2;
  const hold = 780;
  const startScale = loadingScale(hold);
  const start = performance.now();
  function tick(now) {
    const elapsed = Math.max(0, now - start);
    const t = clamp((elapsed - hold) / 220);
    const progress = t * t * (.85 + .15 * t);
    const scale = t === 0 ? loadingScale(elapsed) : startScale * (clearScale / startScale) ** progress;
    dim.style.opacity = 1 - t * (.65 + .35 * t);
    art.style.transform = `translate(50%,50%) scale(${unit * scale}) translate(-54px,-54px)`;
    if (t < 1) frame = requestAnimationFrame(tick);
    else finish();
  }
  frame = requestAnimationFrame(tick);
}
launch();

const landscape = document.querySelector('.landscape');
const phonePhoto = document.querySelector('.screen img');
const photos = [...landscape.querySelectorAll('img')];
const frames = [...document.querySelectorAll('.frames button')];
const prints = [...document.querySelectorAll('.print')];
let selected = 0;
function choosePhoto(index) {
  selected = (index + photos.length) % photos.length;
  landscape.classList.toggle('alternate', selected !== 0);
  photos.forEach((photo, i) => {
    photo.classList.toggle('current', i === selected);
    frames[i + 1].setAttribute('aria-pressed', String(i === selected));
  });
  phonePhoto.src = photos[selected].src;
  phonePhoto.classList.toggle('coast', photos[selected].classList.contains('coast'));
  prints.forEach((print, i) => { print.src = photos[(selected + i + 1) % photos.length].src; });
}
frames.forEach((button, i) => button.addEventListener('click', () => {
  if (i === 0) choosePhoto(selected - 1);
  else if (i === frames.length - 1) choosePhoto(selected + 1);
  else choosePhoto(i - 1);
}));

const comparison = document.querySelector('.comparison');
const slider = comparison.querySelector('input');
slider.addEventListener('input', () => comparison.style.setProperty('--split', slider.value + '%'));

const finder = document.querySelector('.finder');
const shot = finder.querySelector('.snapshot');
finder.querySelector('button').addEventListener('click', () => {
  shot.classList.add('taken');
  if (reducedMotion.matches) return;
  finder.querySelector('img').animate([{ opacity: 0 }, { opacity: 1 }], 270);
  shot.animate([
    { transform: 'translate(150%,-110%) rotate(4deg) scale(4)', opacity: 0 },
    { opacity: 1, offset: .18 },
    { transform: 'rotate(-7deg)' }
  ], { duration: 680, easing: 'cubic-bezier(.2,.7,.25,1)' });
});

// Preserve native links and browser history even when opening a folded guide.
function openGuide(hash) {
  const section = document.getElementById(hash.slice(1))?.closest('details');
  if (section) section.open = true;
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (link) openGuide(link.hash);
});
window.addEventListener('hashchange', () => openGuide(location.hash));
openGuide(location.hash);

// Scroll is the only clock. Each frame is a pure function of where the reader is,
// including on reverse scroll, history restoration, and chapter jumps.
function setupStory() {
  const header = document.querySelector('.site-header');
  const story = document.querySelector('.story');
  const stage = story.querySelector('.stage');
  const scenes = [...stage.querySelectorAll('.scene')];
  const hero = stage.querySelector('.hero');
  const copy = hero.querySelector('.hero-copy');
  const base = hero.querySelector('.hero-base');
  const shade = hero.querySelector('.shade');
  const ring = hero.querySelector('.focus-ring');
  const phone = stage.querySelector('.handset');
  const screen = phone.querySelector('.screen');
  const status = phone.querySelector('.transfer-state');
  const percent = phone.querySelector('.percent');
  const proof = stage.querySelector('.proof');
  const focus = finder.querySelector('.focus-ring');
  const chapters = stage.querySelector('.chapters');
  const links = [...chapters.querySelectorAll('a')];
  const headings = scenes.map(scene => scene.querySelector('.copy'));
  const stops = scenes.map(scene => {
    const stop = document.createElement('span');
    stop.className = 'stop';
    story.append(stop);
    return { stop, scene, id: scene.id };
  });
  const available = matchMedia('(min-height: 615px) and (min-width: 320px), (min-height: 350px) and (min-width: 600px)');
  let pinned, size, pending, previous;
  const show = (node, amount, transform = '') => {
    node.style.opacity = amount;
    node.style.visibility = amount <= 0 ? 'hidden' : 'visible';
    node.style.transform = transform;
  };
  function configure() {
    const enabled = available.matches && !reducedMotion.matches && CSS.supports('height', '100svh') && 'inert' in hero;
    if (enabled !== pinned) {
      pinned = enabled;
      story.classList.toggle('pinned', pinned);
      // A sticky child cannot itself be a scroll destination.
      stops.forEach(({ stop, scene, id }, i) => {
        (pinned ? scene : stop).removeAttribute('id');
        (pinned ? stop : scene).id = id;
        stop.style.top = (i + 1) * 100 + 'svh';
      });
      if (!pinned) {
        for (const el of [hero, ...scenes, chapters]) el.inert = false;
        for (const el of [stage, landscape, shade, ring, copy, base, phone, phonePhoto,
          ...headings, ...prints, status, ...scenes, proof, finder, focus, comparison]) {
          el.removeAttribute('style');
        }
        comparison.style.setProperty('--split', slider.value + '%');
        percent.textContent = '100%';
      }
    }
    if (pinned) {
      const box = stage.getBoundingClientRect();
      phone.style.transform = '';
      const rect = screen.getBoundingClientRect();
      const scale = Math.max(rect.width / box.width, rect.height / box.height);
      // Scale to cover the screen, then crop the excess around the photo's focal point.
      size = {
        height: box.height, scale,
        cropWidth: box.width - rect.width / scale,
        cropHeight: box.height - rect.height / scale,
        left: rect.left - box.left,
        top: rect.top - box.top,
        radius: rect.width * .13 / scale
      };
    }
    previous = null;
    draw();
  }

  function photograph(p) {
    const t = between(p, .115, .74);
    const { cropWidth, cropHeight, scale, left, top, radius } = size;
    const dx = cropWidth * (phonePhoto.classList.contains('coast') ? .28 : .74);
    const dy = cropHeight * .57;
    const x = left - dx * scale;
    const y = top - dy * scale;
    landscape.style.visibility = t === 1 ? 'hidden' : 'visible';
    phonePhoto.style.visibility = t === 1 ? 'visible' : 'hidden';
    landscape.style.transform = `translate3d(${x*t}px,${y*t}px,0) scale(${1+(scale-1)*t})`;
    landscape.style.clipPath = `inset(${dy*t}px ${(cropWidth-dx)*t}px ${(cropHeight-dy)*t}px ${dx*t}px round ${radius*t}px)`;
    shade.style.opacity = 1 - t;
    show(ring, 1 - between(p, .03, .32), `translate(-50%,-50%) scale(${1 - t*.45})`);
    const fade = between(p, .025, .215);
    show(copy, 1 - fade, `translateY(${-64*fade}px)`);
    show(base, 1 - fade, `translateY(${36*fade}px)`);
    const fan = between(p, .54, 1);
    prints[0].style.transform = `translate(${-47*fan}%,5%) rotate(${-15*fan}deg)`;
    prints[1].style.transform = `translate(${44*fan}%,-4%) rotate(${13*fan}deg)`;
    const sent = between(p, .74, 1);
    show(status, between(p, .74, .82), `translateY(${18*(1-sent)}px)`);
    status.style.setProperty('--sent', sent);
    const label = Math.round(sent * 100) + '%';
    if (percent.textContent !== label) percent.textContent = label;
  }

  function draw() {
    pending = false;
    header.classList.toggle('solid', scrollY > (pinned ? size.height * .095 : hero.offsetHeight - header.offsetHeight));
    if (!pinned) return;
    const p = Math.min(3, Math.max(0, -story.getBoundingClientRect().top / size.height));
    if (p === previous) return;
    if (previous === null || previous <= 1 || p <= 1) photograph(p);
    previous = p;
    const mix = between(p, 1.19, 1.82);
    const dark = between(p, 2.18, 2.8);
    const channel = (a, b, c) => Math.round(a + (b - a) * mix + (c - b) * dark);
    stage.style.backgroundColor = `rgb(${channel(238,251,24)},${channel(243,244,35)},${channel(240,236,32)})`;
    stage.style.color = dark > .52 ? 'white' : '';
    hero.inert = p > .17;
    chapters.inert = p < .65;
    show(chapters, between(p, .5, .8), 'translateX(-50%)');
    const active = Math.max(1, Math.round(p));
    headings.forEach((heading, i) => {
      const d = p - (i + 1);
      const fade = i === 0 && d < 0 ? 1 - between(p,.43,.72) : between(Math.abs(d), .24, .5);
      show(heading, 1 - fade, `translateY(${-Math.sign(d)*fade*70}px)`);
      scenes[i].inert = i + 1 !== active || fade > .7;
      if (i + 1 !== active) links[i].removeAttribute('aria-current');
      else if (!links[i].hasAttribute('aria-current')) links[i].setAttribute('aria-current', 'step');
    });
    // Pull a print out of the fan, then open the remote viewfinder over it.
    const leave = between(p, 1.28, 1.79);
    show(phone, between(p, .44, .74)*(1-leave),
      `translate(-${leave*36}%, -${leave*17}%) rotate(${-leave*15}deg) scale(${1-.23*leave})`);
    const enter = between(p, 1.22, 1.85);
    const turn = between(p, 2.25, 2.78);
    show(proof, between(p,1.22,1.46)*(1-between(p,2.51,2.79)),
      `translate(${(1-enter)*29}%,${(1-enter)*10}%) rotate(${3+(1-enter)*12-turn*5}deg) scale(${.48+.52*enter-.27*turn})`);
    comparison.style.setProperty('--split', (100 + (slider.value-100)*between(p,1.46,2))+'%');
    const view = between(p, 2.2, 2.87);
    show(finder, between(view,0,.15), `scale(${.72+.28*view}) rotate(${(1-view)*6}deg)`);
    finder.style.clipPath = view === 1 ? 'none' : `circle(${view*85}% at 43% 32%)`;
    const lock = between(p, 2.64, 3);
    focus.style.transform = `translate(-50%,-50%) scale(${2.8-lock*1.8})`;
  }
  window.addEventListener('scroll', () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }, { passive: true });
  window.addEventListener('resize', configure);
  reducedMotion.addEventListener('change', configure);
  configure();
}
setupStory();
