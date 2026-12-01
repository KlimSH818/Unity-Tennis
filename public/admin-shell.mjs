import {safeText as e} from './academy-store.mjs';

const sections = [['planner', '▦'], ['requests', '↗'], ['overview', '◒'], ['media', '▧'], ['settings', '⚙']];
const languages = {de: 'Deutsch', en: 'English', es: 'Español', ar: 'العربية', ru: 'Русский'};

export function planningControls(c, {date = '', peopleOpen = false, pending = false} = {}) {
  const disabled = pending ? ' disabled' : '';
  return `<div class="plan-heading">
    <div><p class="eyebrow">ACADEMY OS</p><h1>${e(c.planning)}</h1><p>${e(c.planningSubtitle)}</p></div>
    <div class="plan-heading-actions">
      <button class="plan-button" data-new-resource${disabled}>＋ ${e(c.newResourceShort)}</button>
      <button class="plan-button primary" data-new-session${disabled}>＋ ${e(c.newSession)}</button>
    </div>
  </div>
  <div class="planner-toolbar">
    <div class="planner-date">
      <button data-day-shift="-1" aria-label="${e(c.dayBefore)}"${disabled}>‹</button>
      <input id="people-date" type="date" value="${e(date)}" aria-label="${e(c.date)}"${disabled}>
      <button data-day-shift="1" aria-label="${e(c.dayAfter)}"${disabled}>›</button>
      <button data-people-today${disabled}>${e(c.today)}</button>
    </div>
    <div class="planner-view-switch" role="group" aria-label="${e(c.planning)}">
      <button aria-pressed="true"${disabled}>▦ ${e(c.assignments)}</button>
      <button data-show-calendar aria-pressed="false"${disabled}>▤ ${e(c.schedule)}</button>
    </div>
    <button class="plan-button pool-toggle${peopleOpen ? ' is-active' : ''}" data-pool-toggle aria-expanded="${peopleOpen}"${disabled}>☷ ${e(c.teamPool)}</button>
  </div>`;
}

export function adminShell(c, lang) {
  const navigation = sections.map(([key, icon]) => `<button data-view="${key}"${key === 'planner' ? ' class="active"' : ''} disabled><span aria-hidden="true">${icon}</span>${e(key === 'planner' ? c.planning : c[key])}</button>`).join('');
  const languageOptions = Object.entries(languages).map(([key, label]) => `<option value="${key}"${lang === key ? ' selected' : ''}>${label}</option>`).join('');
  return `<aside class="admin-sidebar">
    <a href="/${lang}/index.html" class="admin-brand"><img src="/assets/logo_01.png" alt="Unity Tennis" width="220" height="74"></a>
    <p class="admin-wordmark">ACADEMY OS <span>BETA</span></p>
    <nav>${navigation}</nav>
    <div class="sidebar-bottom"><p>${e(c.adminDemoNote)}</p><a href="/${lang}/index.html">← ${e(c.backSite)}</a></div>
  </aside>
  <div class="admin-workspace">
    <header class="admin-header">
      <div><p class="eyebrow">UNITY TENNIS · MALLORCA</p><span>${e(c.admin)}</span></div>
      <div class="admin-header-actions">
        <select id="admin-language" aria-label="${e(c.interfaceLanguage)}" disabled>${languageOptions}</select>
        <button class="button button-outline" data-signout hidden>${e(c.signOut)}</button>
        <button class="admin-icon-button" data-refresh aria-label="${e(c.refreshPlan)}" disabled>↻</button>
        <button class="button button-green" data-new-session-global hidden>+ ${e(c.newSession)}</button>
      </div>
    </header>
    <main id="admin-main">
      <div class="admin-connection"><span class="connection-dot" aria-hidden="true"></span><span data-connection-label role="status">${e(c.loadingPlan)}</span><span id="save-indicator" hidden></span></div>
      <section id="admin-view">
        ${planningControls(c, {pending: true})}
        <div class="plan-start-preview" aria-hidden="true"><i></i><div class="people-session-grid">${'<div class="plan-start-card"><i></i><i></i><i></i></div>'.repeat(3)}</div></div>
        <div class="plan-start-error" role="alert"><p>${e(c.planUnavailable)}</p><a class="plan-button" href="/admin/" data-retry-plan>${e(c.retryPlan)}</a></div>
        <noscript><p class="plan-start-note">${e(c.enablePlanningScripts)}</p></noscript>
      </section>
    </main>
  </div>
  <dialog id="admin-dialog" aria-labelledby="admin-modal-title"><button class="modal-close" aria-label="${e(c.close)}">×</button><div id="admin-dialog-inner"></div></dialog>`;
}
