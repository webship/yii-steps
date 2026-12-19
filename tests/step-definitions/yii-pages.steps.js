'use strict';

// The pages the framework itself answers with: the welcome page of a new app,
// the error pages by their status, the debug page of an error in development
// and the check that a live app shows no debug information, and the debug
// toolbar a page of an app in development mode carries.
//
// The status a step reads is the one the browser received for the page on
// screen (webship-js records it for every navigation), so it follows the
// session and the forms the scenario sent; webship-js's own "the response
// status code should be ..." reads the same.

const { Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  settle,
  currentPath,
  pageSummary,
} = require('./yii-helpers');

// The names of the error statuses the framework's error page prints in its
// title and heading ("Not Found (#404)"), and the message it prints for an
// error that is not an HTTP one ("An internal server error occurred.").
const REASONS = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/**
 * Assert that the browser shows the error page of a status: the page answered
 * with that status, and it says so: the code in its title or main heading
 * ("Not Found (#404)"), or the name of the status in its text ("An internal
 * server error occurred." for an error that is not an HTTP one). An app with
 * error pages of its own passes as long as they print the code or the name.
 *
 * Example #1: Then I should see the 404 error page
 * Example #2: Then I should see the 500 error page
 * Example #3: And we should see the 403 error page
 * Example #4: Then I should not see the 404 error page
 * Example #5: Then I should see the 400 error page
 */
Then(/^(I |we )*should( not)* see the (\d{3}) error page$/, async function (pronounCase, notCase, code) {
  const wanted = Number(code);
  const reason = REASONS[wanted] || '';
  const says = (s) => new RegExp(`\\b${code}\\b`).test(`${s.title} ${s.heading}`)
    || (reason && new RegExp(`\\b${reason}\\b`, 'i').test(s.text));
  const shows = (s) => s.status === wanted && says(s);
  const summary = await pageSummary(this);
  if (notCase ? !shows(summary) : shows(summary)) return;
  const what = `HTTP ${summary.status === null ? '(status unknown)' : summary.status}, "${summary.title}"${summary.heading ? `, heading "${summary.heading}"` : ''}`;
  if (notCase) {
    throw friendly({ message: `Expected not to see the ${code} error page, but the browser shows it (${what}) at ${currentPath(this)}.`, hint: 'The step reads the status the browser received for the page on screen.' });
  }
  throw friendly({
    message: `Expected the ${code} error page, but the browser shows ${what} at ${currentPath(this)}: "${summary.text.slice(0, 160)}".`,
    hint: summary.status === wanted
      ? `The status is right, but the page does not say ${code}${reason ? ` or "${reason}"` : ''}: the framework's error page says "${reason || 'Error'} (#${code})".`
      : 'The step reads the status the browser received for the page on screen (the one the last navigation, link or form brought).',
  });
});

/** The signs of a debug page the page shows: what a live app must never print. */
async function debugSigns(world) {
  return world.page.evaluate(() => {
    const text = (document.body ? document.body.innerText : '').replace(/\s+/g, ' ');
    const signs = [];
    const title = document.querySelector('.header h1, .exc-title');
    if (title && /exception|error/i.test(title.textContent)) signs.push(`the exception "${title.textContent.replace(/\s+/g, ' ').trim()}"`);
    if (document.querySelector('.call-stack, .frames-container, .frame-file') || /\bStack trace\b/i.test(text)) signs.push('the call stack');
    const file = text.match(/[\w./…-]+\.php(?::| on line | at line |\s+at line\s+)\d+/);
    if (file) signs.push(`a source file "${file[0]}"`);
    if (/\b[A-Za-z]+\\[A-Z][A-Za-z]+\\[A-Z]/.test(text)) signs.push('class names of the app');
    if (document.querySelector('.request') && /\$_SERVER|\$_COOKIE|\$_SESSION/.test(text)) signs.push('the request data');
    return signs;
  }).catch(() => []);
}

/**
 * Assert that the page shows no debug information: no exception class, no
 * stack frames, no source file and line, no class names, no request or
 * environment data. A live app answers an error with its plain error page;
 * the debug page of development mode shows how the app is built to anybody.
 * "should show" asserts the other side: an app in development mode.
 *
 * Example #1: Then the page should not show debug information
 * Example #2: Then the page should show debug information
 * Example #3: And the page should not show debug information
 * Example #4: But the page should not show debug information
 * Example #5: And the page should show debug information
 */
Then(/^the page should( not)* show debug information$/, async function (notCase) {
  const signs = await debugSigns(this);
  if (notCase && signs.length) {
    throw friendly({
      message: `The page shows debug information: ${signs.join(', ')} (${currentPath(this)}).`,
      hint: 'A live app runs with debugging off (YII_DEBUG false, YII_ENV "prod" in web/index.php): an error then renders the plain error page.',
    });
  }
  if (!notCase && !signs.length) {
    const summary = await pageSummary(this);
    throw friendly({
      message: `Expected the page to show debug information, but it shows none (HTTP ${summary.status}, "${summary.title}").`,
      hint: 'Only an app with debugging on (YII_DEBUG true in web/index.php) shows its debug page for an error.',
    });
  }
});

/**
 * Assert the exception the debug page of an error names: its class
 * ("RuntimeException") or its message, as the page's title of the error
 * shows them. Only an app in development mode shows a debug page.
 *
 * Example #1: Then the debug page should name the exception "RuntimeException"
 * Example #2: Then the debug page should name the exception "A page of the test app that fails on purpose."
 * Example #3: And the debug page should name the exception "RuntimeException"
 * Example #4: Then the debug page should name the exception "InvalidArgumentException"
 * Example #5: And the debug page should name the exception "fails on purpose"
 */
Then(/^the debug page should name the exception "([^"]*)"$/, async function (wanted) {
  const seen = await this.page.evaluate(() => {
    const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
    const name = document.querySelector('.header h1 a, .header h1, .exc-title');
    return { name: text(name).replace(/^.*[–-]\s*/, ''), message: text(document.querySelector('.header h2, .exc-message')) };
  }).catch(() => ({ name: '', message: '' }));
  if (!seen.name && !seen.message) {
    const summary = await pageSummary(this);
    throw friendly({
      message: `The page is not a debug page (HTTP ${summary.status}, "${summary.title}" at ${currentPath(this)}): it names no exception.`,
      hint: 'Only an app with debugging on (YII_DEBUG true in web/index.php) shows its debug page for an error.',
    });
  }
  const hit = seen.name === wanted || seen.name.endsWith(`\\${wanted}`) || seen.message.includes(wanted);
  if (!hit) {
    throw friendly({
      message: `Expected the debug page to name the exception "${wanted}", but it names ${seen.name}: "${seen.message}".`,
      hint: 'Name the class of the exception (its short name will do) or a part of its message.',
    });
  }
});

/**
 * Assert that the browser shows, or does not show, the welcome page of a new
 * app made from the official application template: its main heading ("Build
 * with … Framework" on the current template, "Congratulations!" on older ones)
 * and its "Get started" link. A real app replaces it.
 *
 * Example #1: Then I should see the welcome page
 * Example #2: Then I should not see the welcome page
 * Example #3: And we should see the welcome page
 * Example #4: But I should not see the welcome page
 * Example #5: Then we should not see the welcome page
 */
Then(/^(I |we )*should( not)* see the welcome page$/, async function (pronounCase, notCase) {
  const read = () => this.page.evaluate(() => {
    const heading = document.querySelector('main h1, h1');
    return {
      heading: heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '',
      started: [...document.querySelectorAll('a')].some((a) => /^get started\b/i.test(a.textContent.replace(/\s+/g, ' ').trim())),
    };
  }).catch(() => ({ heading: '', started: false }));
  const HEADING = /^(Congratulations!?|Build with \S+(?: \S+)? Framework)$/i;
  const seen = await read();
  const welcome = HEADING.test(seen.heading) && seen.started;
  if (notCase && welcome) {
    throw friendly({ message: `Expected not to see the welcome page, but ${currentPath(this)} shows it ("${seen.heading}").`, hint: 'A new app shows the welcome page at its home address until the app replaces it.' });
  }
  if (!notCase && !welcome) {
    const missing = [];
    if (!HEADING.test(seen.heading)) missing.push(`the main heading of the template ("Build with … Framework", or "Congratulations!"; it is "${seen.heading}")`);
    if (!seen.started) missing.push('the "Get started" link');
    throw friendly({ message: `Expected the welcome page at ${currentPath(this)}, but it has no ${missing.join(', no ')}.`, hint: 'The welcome page is the home page of a new app made from the application template: open "/".' });
  }
});

/** The debug toolbar of the page: the bar the debug module adds to every page of an app in development mode. */
function debugToolbar(world) {
  return world.page.locator('#yii-debug-toolbar, .yii-debug-toolbar').first();
}

/**
 * Assert that the page carries, or does not carry, the debug toolbar an app
 * in development mode adds at the foot of every page (it loads a moment after
 * the page, so the step waits for it). A live app shows none.
 *
 * Example #1: Then I should see the debug toolbar
 * Example #2: Then I should not see the debug toolbar
 * Example #3: And we should see the debug toolbar
 * Example #4: But I should not see the debug toolbar
 * Example #5: Then we should not see the debug toolbar
 */
Then(/^(I |we )*should( not)* see the debug toolbar$/, async function (pronounCase, notCase) {
  if (notCase) {
    await settle(this);
    const there = await this.page.locator('#yii-debug-toolbar, .yii-debug-toolbar, script[src*="/debug/default/toolbar"]').count().catch(() => 0);
    if (there) {
      throw friendly({ message: `Expected no debug toolbar, but ${currentPath(this)} carries it.`, hint: 'A live app runs with YII_ENV "prod" (web/index.php): the debug module and its toolbar are left out.' });
    }
    return;
  }
  try {
    await debugToolbar(this).waitFor({ state: 'attached', timeout: budget(this) });
    await this.page.locator('#yii-debug-toolbar .yii-debug-toolbar__bar, .yii-debug-toolbar__bar, .yii-debug-toolbar').first().waitFor({ state: 'visible', timeout: budget(this) });
  } catch {
    throw friendly({ message: `Expected the debug toolbar at the foot of ${currentPath(this)}, but it did not appear within ${budget(this)} ms.`, hint: 'Only an app in development mode (YII_ENV "dev") loads the debug module, and only for the addresses its allowedIPs list lets in.' });
  }
});
