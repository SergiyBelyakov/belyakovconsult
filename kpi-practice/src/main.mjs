import './practice.css';
import { cases, groups, periods } from './cases.mjs';
import { calculate, references } from './calculate.mjs';
import { copy, countUnit, locales, prefixes, units } from './strings.mjs';

const root = document.getElementById('root');
const language = Object.keys(copy).includes(document.documentElement.lang) ? document.documentElement.lang : 'uk';
const text = copy[language];
const format = new Intl.NumberFormat(locales[language], { maximumFractionDigits: 2 }).format;
const progressKey = 'belyakov-kpi-practice-v1';
const seriesPath = (lang = language) => `${prefixes[lang]}/cases/kpi-practice/`;
const casePath = (id) => `${seriesPath()}?case=${id}`;
const catalogPath = `${seriesPath()}?view=cases`;

const characters = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const html = (value) => String(value).replace(/[&<>"']/g, (char) => characters[char]);
const local = (messages) => messages[language];
const selected = (value, current) => value === current ? ' selected' : '';

const exercises = cases.map((exercise, index) => ({
  ...exercise,
  index,
  results: exercise.options.map((option) => {
    const calculation = calculate(option.expression, exercise.records, format, text.median);
    return { ...calculation, unit: local(units[option.unit ?? exercise.unit]) };
  }),
}));
const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey));
    return new Set(Array.isArray(saved) ? saved.filter((id) => byId.has(id)) : []);
  } catch {
    return new Set();
  }
}

function route() {
  const query = new URLSearchParams(location.search);
  return { exercise: byId.get(query.get('case')) ?? exercises[0], catalog: query.get('view') === 'cases' };
}

const state = {
  ...route(), stage: 1, choice: null, checked: null,
  solved: loadProgress(), topic: '', search: '',
};

function markSolved() {
  state.solved.add(state.exercise.id);
  try {
    localStorage.setItem(progressKey, JSON.stringify([...state.solved]));
  } catch {
    // Keep this session usable when browser storage is unavailable.
  }
}

function numberWithUnit({ value, unit }) {
  return `${format(value)}${unit && unit !== '%' ? '\u00a0' : ''}${unit}`;
}

function equation(result) {
  const rounded = Math.abs(Number(result.value.toFixed(2)) - result.value) > 1e-9;
  return `${result.formula} ${rounded ? '≈' : '='} ${numberWithUnit(result)}`;
}

function currentCaseNumber(exercise) {
  return String(exercise.index + 1).padStart(2, '0');
}

function header() {
  const query = state.catalog ? '?view=cases' : `?case=${state.exercise.id}`;
  return `<header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="${prefixes[language]}/">
        <span class="brand-mark" aria-hidden="true">BC<span class="brand-dot"></span></span>
        <span class="brand-name">Belyakov Consult</span>
      </a>
      <div class="header-links">
        <a class="back-link" href="${prefixes[language]}/cases/#demos">${text.lab}</a>
        <nav class="languages" aria-label="${text.language}">
          ${Object.keys(prefixes).map((lang) => `<a href="${seriesPath(lang)}${query}" hreflang="${lang}" lang="${lang}"${lang === language ? ' aria-current="page"' : ''}>${lang === 'uk' ? 'UA' : lang.toUpperCase()}</a>`).join('')}
        </nav>
      </div>
    </div>
  </header>`;
}

function catalogue() {
  const topics = Object.entries(groups).map(([id, group]) => (
    `<option value="${id}"${selected(id, state.topic)}>${html(local(group.label))}</option>`
  )).join('');
  return `<main class="container catalog-page">
    <div class="catalog-heading">
      <div><p class="eyebrow">${text.exercise}</p><h1 id="catalog-title" tabindex="-1">${text.catalogTitle}</h1><p>${text.catalogLead}</p></div>
      <p class="progress"><strong>${state.solved.size} / ${exercises.length}</strong> ${text.progress}</p>
    </div>
    <div class="catalog-filters">
      <label>${text.search}<input id="case-search" type="search" value="${html(state.search)}" placeholder="${text.searchHint}"></label>
      <label>${text.topic}<select id="case-topic"><option value="">${text.allTopics}</option>${topics}</select></label>
    </div>
    <p class="catalog-count" id="catalog-count" role="status"></p>
    <div class="catalog-grid" id="case-grid"></div>
    <footer>${text.synthetic}</footer>
  </main>`;
}

const searchable = (value) => value.toLocaleLowerCase(locales[language]).normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/[’ʼ']/g, '');

function filterCatalog() {
  const query = searchable(state.search.trim());
  const matches = exercises.filter((exercise) => (!state.topic || exercise.group === state.topic) &&
    (!query || searchable(`${local(exercise.title)} ${local(exercise.question)} ${local(groups[exercise.group].label)}`).includes(query)));
  const catalogCount = root.querySelector('#catalog-count');
  catalogCount.textContent = matches.length ? `${text.found} ${matches.length} / ${exercises.length}` : text.empty;
  root.querySelector('#case-grid').innerHTML = matches.map((exercise) => (
    `<a class="catalog-card" data-route href="${casePath(exercise.id)}">
      <span class="catalog-meta"><span>${currentCaseNumber(exercise)}</span>${html(local(groups[exercise.group].label))}</span>
      <strong>${html(local(exercise.title))}</strong>
      ${state.solved.has(exercise.id) ? `<span class="solved-mark"><span aria-hidden="true">✓</span> ${text.solved}</span>` : ''}
    </a>`
  )).join('');
}

function caseNavigation(beforeHero = false) {
  const { exercise } = state;
  if (beforeHero) {
    return `<div class="case-navigation container">
      <a class="catalog-button" href="${catalogPath}" data-route>${text.catalogLink}</a>
      <span class="case-position">${text.case} ${currentCaseNumber(exercise)} / ${exercises.length}</span>
      <span class="progress"><span>${text.progress}</span> <strong>${state.solved.size} / ${exercises.length}</strong></span>
    </div>`;
  }
  const previous = exercises[exercise.index - 1];
  const next = exercises[exercise.index + 1];
  return `<nav class="case-pagination" aria-label="${text.catalogLink}">
    ${previous ? `<a href="${casePath(previous.id)}" data-route>${text.previous}</a>` : '<span></span>'}
    <a href="${next ? casePath(next.id) : catalogPath}" data-route>${next ? text.next : text.catalogLink}</a>
  </nav>`;
}

function caseHero() {
  const { exercise } = state;
  return `<section class="hero" aria-labelledby="series-title">
    <div class="container hero-inner">
      <div>
        <p class="eyebrow">${text.exercise}</p>
        <h1 id="series-title" tabindex="-1">${text.title[0]} <span>${text.title[1]}</span></h1>
        <p class="hero-case">${html(local(exercise.title))}</p>
        <p class="hero-topic">${html(local(groups[exercise.group].label))}</p>
      </div>
      <aside class="brief" aria-labelledby="brief-title">
        <h2 id="brief-title">${text.brief}</h2>
        <blockquote>${html(local(exercise.question))}</blockquote>
        <p class="brief-meta">${html(local(periods[exercise.period]))}</p>
      </aside>
    </div>
  </section>`;
}

function stepper() {
  const labels = [text.sources, text.review, text.passport];
  const max = state.checked === state.exercise.answer ? 3 : state.checked !== null ? 2 : 1;
  return `<nav class="steps" aria-label="${text.steps}">${labels.map((label, index) => {
    const step = index + 1;
    return `<button class="step" type="button" data-step="${step}"${step === state.stage ? ' aria-current="step"' : ''}${step > max ? ' disabled' : ''}><span class="step-index" aria-hidden="true">${step}</span>${label}</button>`;
  }).join('')}</nav>`;
}

function choices() {
  const { exercise } = state;
  return `<section class="stage" aria-labelledby="stage-title">
    <h2 id="stage-title" tabindex="-1">${text.compare}</h2>
    <div class="source-grid" role="radiogroup" aria-labelledby="stage-title">
      ${exercise.options.map((option, index) => {
        const result = exercise.results[index];
        return `<div class="source-option">
          <input class="sr-only" id="choice-${index}" type="radio" name="source" value="${index}"${state.choice === index ? ' checked' : ''}>
          <label class="source-card" for="choice-${index}">
            <span class="source-top"><span class="source-letter" aria-hidden="true">${['A', 'B', 'C'][index]}</span><span class="radio-dot" aria-hidden="true"></span></span>
            <span class="source-value">${format(result.value)}${result.unit ? `<span class="unit"> ${html(result.unit)}</span>` : ''}</span>
            <span class="source-caption">${html(local(option.label))}</span>
          </label>
        </div>`;
      }).join('')}
    </div>
  </section>`;
}

function evidence() {
  const { exercise } = state;
  const acceptedRows = state.stage > 1 ? new Set(references(exercise.options[exercise.answer].expression)) : null;
  return `<section class="evidence" aria-labelledby="evidence-title">
    <div class="evidence-head"><h2 id="evidence-title">${text.records}</h2>${acceptedRows ? `<p><span class="evidence-key" aria-hidden="true"></span> ${text.reference}</p>` : ''}</div>
    <table><thead><tr><th scope="col">${text.record}</th><th scope="col">${text.figure}</th></tr></thead>
      <tbody>${exercise.records.map(([label, value], index) => (
        `<tr${acceptedRows?.has(index) ? ' class="used-row"' : ''}><td>${acceptedRows?.has(index) ? `<span class="sr-only">${text.reference}. </span>` : ''}${html(local(label))}</td><td>${format(value)}</td></tr>`
      )).join('')}</tbody>
    </table>
  </section>`;
}

function breakdown() {
  const { exercise, checked } = state;
  const isCorrect = checked === exercise.answer;
  return `<section class="stage" aria-labelledby="stage-title">
    <div class="result${isCorrect ? ' is-correct' : ''}">
      <p class="result-label">${isCorrect ? text.correct : text.tryAgain}</p>
      <h2 id="stage-title" tabindex="-1">${html(numberWithUnit(exercise.results[checked]))}</h2>
      <p>${html(local(exercise.options[checked].explanation))}</p>
    </div>
    <h3 class="review-title">${text.allMethods}</h3>
    <div class="review-list">${exercise.options.map((option, index) => (
      `<article class="method${index === exercise.answer ? ' method-correct' : ''}">
        <div class="method-heading"><h4>${html(local(option.label))}</h4>${index === exercise.answer ? `<span>${text.correctMethod}</span>` : ''}</div>
        <p class="equation">${html(equation(exercise.results[index]))}</p>
        <p>${html(local(option.explanation))}</p>
      </article>`
    )).join('')}</div>
  </section>`;
}

function passportFields() {
  const { exercise } = state;
  const option = exercise.options[exercise.answer];
  const rows = [...new Set(references(option.expression))].map((index) => {
    const [label, value] = exercise.records[index];
    return `${local(label)} · ${format(value)}`;
  });
  return [
    [text.indicator, local(exercise.title)],
    [text.brief, local(exercise.question)],
    [text.method, local(option.label)],
    [text.period, local(periods[exercise.period])],
    [text.sourceRows, rows.join('\n')],
    [text.formula, equation(exercise.results[exercise.answer])],
    [text.unit, local(units[exercise.unit]) || local(countUnit)],
    [text.owner, local(groups[exercise.group].owner)],
    [text.result, numberWithUnit(exercise.results[exercise.answer])],
  ];
}

function passport() {
  return `<section class="stage" aria-labelledby="stage-title"><h2 id="stage-title" tabindex="-1">${text.passport}</h2>
    <div class="passport"><dl>${passportFields().map(([label, value]) => (
    `<div class="passport-row"><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`
  )).join('')}</dl></div></section>`;
}

function selectionSummary() {
  const { choice, exercise } = state;
  return choice === null
    ? `<small>${text.forReport}</small><strong>${text.choose}</strong>`
    : `<small>${html(local(exercise.options[choice].label))}</small><strong>${html(numberWithUnit(exercise.results[choice]))}</strong>`;
}

function decision() {
  const { stage, exercise, checked } = state;
  const isCorrect = checked === exercise.answer;
  if (stage === 1) {
    return `<aside class="decision" aria-labelledby="decision-title">
      <h2 id="decision-title">${text.choice}</h2>
      <div class="decision-value" id="choice-summary" aria-live="polite">${selectionSummary()}</div>
      <button class="action" type="button" data-action="check">${text.check}</button>
      <p class="decision-error" id="missing-choice" role="status" hidden>${text.missing}</p>
    </aside>`;
  }
  if (stage === 2) {
    return `<aside class="decision" aria-labelledby="decision-title">
      <h2 id="decision-title">${isCorrect ? text.passport : text.tryAgain}</h2>
      <p>${isCorrect ? text.passportPrompt : text.reviewAgain}</p>
      <button class="action" type="button" data-step="${isCorrect ? 3 : 1}">${isCorrect ? text.passportAction : text.backToData}</button>
    </aside>`;
  }
  const next = exercises[exercise.index + 1];
  return `<aside class="decision" aria-labelledby="decision-title">
    <h2 id="decision-title">${text.passportReady}</h2>
    <button class="action" type="button" data-action="download">${text.download}</button>
    <a class="decision-next" href="${next ? casePath(next.id) : catalogPath}" data-route>${next ? text.next : text.catalogLink}</a>
  </aside>`;
}

function exercisePage() {
  const { stage } = state;
  const content = [choices, breakdown, passport][stage - 1]();
  return `<main>${caseNavigation(true)}${caseHero()}
    <div class="container">
      ${stepper()}
      <div class="workbench${stage < 3 ? ' with-evidence' : ''}">${content}${decision()}${stage < 3 ? evidence() : ''}</div>
      ${caseNavigation()}
      <footer>${text.synthetic}</footer>
    </div>
  </main>`;
}

function render(focusId) {
  root.innerHTML = header() + (state.catalog ? catalogue() : exercisePage());
  if (state.catalog) filterCatalog();
  if (focusId) {
    const heading = document.getElementById(focusId);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'nearest' });
  }
}

function refreshRoute() {
  Object.assign(state, route(), { stage: 1, choice: null, checked: null });
  window.scrollTo(0, 0);
  render(state.catalog ? 'catalog-title' : 'series-title');
}

function downloadPassport() {
  const delimiter = language === 'en' ? ',' : ';';
  const escape = (value) => {
    const safe = /^[=+@\-\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [[text.field, text.figure], ...passportFields()];
  const csv = rows.map((row) => row.map(escape).join(delimiter)).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `kpi-${state.exercise.id}-${language}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

root.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-route]');
  if (link && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    history.pushState(null, '', link.getAttribute('href'));
    refreshRoute();
    return;
  }

  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.step) {
    state.stage = Number(button.dataset.step);
    render('stage-title');
  } else if (button.dataset.action === 'check') {
    if (state.choice === null) {
      root.querySelector('#missing-choice').hidden = false;
      root.querySelector('#choice-0').focus();
      return;
    }
    state.checked = state.choice;
    if (state.checked === state.exercise.answer) markSolved();
    state.stage = 2;
    render('stage-title');
  } else if (button.dataset.action === 'download') {
    downloadPassport();
  }
});

root.addEventListener('change', (event) => {
  const input = event.target;
  if (input.name === 'source') {
    state.choice = Number(input.value);
    if (state.choice !== state.checked) {
      state.checked = null;
      root.querySelector('[data-step="2"]').disabled = true;
      root.querySelector('[data-step="3"]').disabled = true;
    }
    root.querySelector('#choice-summary').innerHTML = selectionSummary();
    root.querySelector('#missing-choice').hidden = true;
  } else if (input.id === 'case-topic') {
    state.topic = input.value;
    filterCatalog();
  }
});

root.addEventListener('input', (event) => {
  if (event.target.id === 'case-search') {
    state.search = event.target.value;
    filterCatalog();
  }
});

window.addEventListener('popstate', refreshRoute);
render();
