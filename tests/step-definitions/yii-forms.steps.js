'use strict';

// Forms as a person reads them: a field filled with a value of an account of
// the users registry (so no feature writes a password), the messages a page
// shows after a form or a redirect (errors, and the flash messages: successes,
// warnings, information), the errors the form prints under a field (checked in
// the browser before the form is sent, or by the app after), and a form whose
// security token is out of date or forged by another site.
//
// The text, the clicks and the plain filling of fields are webship-js's own
// steps (I fill in, I press, I click the "..." button, I should see): this file
// adds only what the app decides.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  settle,
  clean,
  listed,
  eventually,
  siteUrl,
  currentPath,
  resolveUser,
  findField,
  fillLikeABuiltIn,
  pageMessages,
  pageSummary,
} = require('./yii-helpers');

const PARTS = { email: 'email', 'email address': 'email', username: 'username', 'user name': 'username', password: 'password' };

/** A part of an account of the registry: its address, its user name or its password. */
function accountPart(world, part, handle) {
  const user = resolveUser(world, handle);
  const key = PARTS[String(part).toLowerCase()];
  const value = user[key];
  if (!value) {
    throw friendly({
      message: `The user "${handle}" has no ${part} in the users registry.`,
      hint: `Set worldParameters.users.${handle}.${key} in cucumber.js.`,
    });
  }
  return value;
}

/**
 * Fill in a field with the address, the user name or the password of an
 * account of the users registry, so a feature never writes a password and runs
 * against an app whose accounts have other names. The field is found as
 * webship-js's "I fill in" finds it: by its label, placeholder or name,
 * exactly as written.
 *
 * Example #1: When I fill in "Password" with the password of "viewer"
 * Example #2: When we fill in "Email" with the email of "viewer"
 * Example #3: And I fill in "Username" with the username of "administrator"
 * Example #4: When I fill in "email" with the email address of "editor"
 * Example #5: And we fill in "Population" with the password of "viewer"
 */
When(/^(I |we )*fill in "([^"]*)" with the (email|email address|username|user name|password) of "([^"]*)"$/, async function (pronounCase, field, part, handle) {
  await fillLikeABuiltIn(this, field, accountPart(this, part, handle));
});

/**
 * Assert that a field holds the address or the user name of an account of the
 * users registry: a form the app refused gives back what was typed in it.
 *
 * Example #1: Then the "Email" field should hold the email of "viewer"
 * Example #2: Then the "Username" field should hold the username of "viewer"
 * Example #3: And the "email" field should hold the email address of "administrator"
 * Example #4: Then the "Email" field should hold the email of "editor"
 * Example #5: And the "username" field should hold the user name of "administrator"
 */
Then(/^the "([^"]*)" field should hold the (email|email address|username|user name) of "([^"]*)"$/, async function (field, part, handle) {
  const wanted = accountPart(this, part, handle);
  const control = await findField(this, field);
  await eventually(this, () => control.inputValue().catch(() => ''), (value) => value === wanted, (value) => ({
    message: `Expected the "${field}" field to hold the ${part} of "${handle}" ("${wanted}"), but it holds "${value}".`,
    hint: 'A form the app refused comes back with what was typed in it, the passwords left out.',
  }));
});

/** The messages of a kind on the page, as lines. */
async function messagesOf(world, kind) {
  return (await pageMessages(world)).filter((m) => m.kind === kind).map((m) => m.text);
}

/** A line of a message box says the text: it is the text, or holds it. */
function says(lines, text) {
  const wanted = clean(text);
  return lines.some((line) => line === wanted || line.includes(wanted));
}

/**
 * Assert a message the page shows, by its kind: an error, a success (the flash
 * message "Country added: Webship test country", the contact form's "Thank
 * you for contacting us."), a warning or an information. The message is a line of a message box
 * of the page (`role="alert"` or `role="status"`, marked by its kind: an
 * `alert-danger` box is an error, `alert-success` a success); a box that
 * lists several errors (a refused form) holds one per line. The step waits
 * for the message, so it holds right after the press that sent the form.
 *
 * Example #1: Then I should see the success message "Country added: Webship test country"
 * Example #2: Then I should see the success message "You have been logged out."
 * Example #3: And I should see the error message "The form submitted did not originate from the expected site"
 * Example #4: Then we should not see the error message "Incorrect username or password."
 * Example #5: Then I should see the warning message "Your session will end in five minutes."
 */
Then(/^(I |we )*should( not)* see the (error|success|warning|info) message "([^"]*)"$/, async function (pronounCase, notCase, kind, text) {
  if (notCase) {
    const lines = await messagesOf(this, kind);
    if (says(lines, text)) {
      throw friendly({ message: `Expected not to see the ${kind} message "${text}", but the page shows it (${this.page.url()}).`, hint: 'The page shows a message after a form it refused or an action it did.' });
    }
    return;
  }
  try {
    await eventually(this, () => messagesOf(this, kind), (lines) => says(lines, text), () => ({ message: 'no match' }), budget(this));
  } catch {
    const all = await pageMessages(this);
    const same = all.filter((m) => m.kind === kind).map((m) => m.text);
    const others = all.filter((m) => m.kind !== kind).map((m) => `${m.kind}: "${m.text}"`);
    throw friendly({
      message: `Expected the ${kind} message "${text}" (${this.page.url()}). ${same.length ? `The ${kind} messages: ${listed(same)}.` : `The page shows no ${kind} message.`}${others.length ? ` Other messages: ${others.join(', ')}.` : ''}`,
      hint: `A message is a line of a message box of the page (role="alert" or role="status"); its kind comes from the box (an "alert-danger" box holds errors, "alert-success" successes).`,
    });
  }
});

/**
 * Assert that the page shows no message of a kind at all: no error after a
 * form the app took, no success after one it refused.
 *
 * Example #1: Then I should not see any error message
 * Example #2: And we should not see any success message
 * Example #3: Then I should not see any error messages
 * Example #4: But I should not see any warning message
 * Example #5: Then we should not see any info message
 */
Then(/^(I |we )*should not see any (error|success|warning|info) messages?$/, async function (pronounCase, kind) {
  const lines = await messagesOf(this, kind);
  if (lines.length) {
    throw friendly({ message: `Expected no ${kind} message, but the page shows: ${listed(lines)} (${this.page.url()}).`, hint: 'The page shows a message after a form it refused or an action it did.' });
  }
});

/**
 * Make the security token of the forms on the page out of date, as a form
 * left open in a tab while the session behind it was renewed: the hidden
 * field that carries the token (named like "csrf" or "token") gets a value the
 * app never issued. Send the form next, and assert the refusal.
 *
 * Example #1: When the security token of the form expires
 * Example #2: And the security token of the form expires
 * Example #3: Given the security token of the form expires
 * Example #4: When the security tokens of the forms expire
 * Example #5: And the security tokens of the forms expire
 */
When(/^the security tokens? of the forms? (?:expires|expire)$/, async function () {
  const changed = await this.page.evaluate(() => {
    const names = [];
    for (const input of document.querySelectorAll('form input[type="hidden"]')) {
      if (!/csrf|xsrf|token/i.test(input.name || '')) continue;
      input.value = 'an-out-of-date-token-' + Date.now();
      names.push(input.name);
    }
    return names;
  });
  if (!changed.length) {
    throw friendly({
      message: `No form of the page carries a security token (${this.page.url()}): no hidden field named like "csrf" or "token".`,
      hint: 'Open a page with a form first (the login form, the contact form). A form without a token is not protected from forged requests.',
    });
  }
});

/**
 * The errors the form prints for a field: the `invalid-feedback` (or
 * `help-block`) text after the input, in the field's group, a list rendered
 * next to it, and the field's own `aria-describedby` text. The field is the
 * one a person reads by that label.
 */
async function fieldErrors(world, label) {
  const field = await findField(world, label);
  return field.evaluate((el) => {
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const out = [];
    // The field's group: the container the form names after the field (".field-country-name"), else the nearest
    // group; an input in an input group has its error after the group, not after itself.
    const group = el.closest('[class*="field-"]') || el.closest('.form-group, .mb-3, .field, fieldset, label, div') || el.parentElement;
    for (let n = el.nextElementSibling; n; n = n.nextElementSibling) {
      if (/^(INPUT|SELECT|TEXTAREA|LABEL)$/.test(n.tagName)) break;
      if (n.matches('ul, ol')) out.push(...[...n.querySelectorAll('li')].map((li) => norm(li.textContent)));
      else if (n.matches('.invalid-feedback, .help-block, .errors, .error')) out.push(norm(n.textContent));
    }
    if (!out.length && group) {
      for (const n of group.querySelectorAll('ul.help-block li, ul.errors li, .invalid-feedback, .help-block:not(ul)')) out.push(norm(n.textContent));
    }
    // An error the browser does not show is none (an empty or hidden error box stays in the form).
    if (group && !group.matches('.has-error, :has(.is-invalid)') && !el.matches('.is-invalid, [aria-invalid="true"]')) return [];
    for (const id of (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)) {
      const d = document.getElementById(id);
      if (d && !out.includes(norm(d.textContent))) out.push(norm(d.textContent));
    }
    return out.filter(Boolean);
  });
}

/**
 * Assert an error the form prints for one field: the message of a rule of the
 * field ("Name cannot be blank.", "Population must be an integer.", "Code
 * "AU" has already been taken."), under the field. The form checks most rules
 * in the browser before it sends anything; the app checks the rest after, and
 * gives the form back with the errors. The step waits for either.
 *
 * Example #1: Then the "Name" field should show the error "Name cannot be blank."
 * Example #2: And the "Code" field should show the error "Code cannot be blank."
 * Example #3: Then the "Code" field should show the error "Code should contain at most 2 characters."
 * Example #4: And the "Email" field should show the error "The input is not a valid email address"
 * Example #5: Then the "population" field should show the error "must be an integer."
 */
Then(/^the "([^"]*)" field should show the error "([^"]*)"$/, async function (label, text) {
  const wanted = clean(text);
  let last = [];
  try {
    await eventually(this, async () => (last = await fieldErrors(this, label)), (lines) => lines.some((l) => l === wanted || l.includes(wanted)), () => ({ message: 'no match' }), budget(this));
  } catch (err) {
    if (err && /No field/.test(String(err.message))) throw err;
    throw friendly({
      message: `Expected the "${label}" field to show the error "${text}", but ${last.length ? `it shows ${listed(last)}` : 'it shows no error'} (${currentPath(this)}).`,
      hint: 'The form prints the message of a field\'s rule under the field: in the browser as soon as the field is left or the form is sent, or after the app refused the form.',
    });
  }
});

/**
 * Assert that a field shows no error: the app took what was typed in it, or
 * the form was not sent yet.
 *
 * Example #1: Then the "Name" field should not show an error
 * Example #2: And the "Population" field should not show an error
 * Example #3: Then the "Username" field should not show an error
 * Example #4: But the "Name" field should not show an error
 * Example #5: And the "population" field should not show an error
 */
Then(/^the "([^"]*)" field should not show an error$/, async function (label) {
  const lines = await fieldErrors(this, label);
  if (lines.length) {
    throw friendly({ message: `Expected the "${label}" field to show no error, but it shows ${listed(lines)} (${currentPath(this)}).`, hint: 'The form prints the message of a field\'s rule under the field.' });
  }
});

/**
 * Assert that the app refused the form it was just sent as a forged request:
 * the security token of the form was out of date, or was not one the session
 * issued. The app answers the form's page again with HTTP 400 or 403 (419 in
 * some apps) and an error message about the form's origin or its token, and
 * did not do what the form asked.
 *
 * Example #1: Then the form should be refused as a forged request
 * Example #2: And the form should be refused as a forged request
 * Example #3: Then the login form should be refused as a forged request
 * Example #4: But the form should be refused as a forged request
 * Example #5: And the login form should be refused as a forged request
 */
Then(/^the (login )?form should be refused as a forged request$/, async function (loginCase) {
  const summary = await pageSummary(this);
  const errors = (await pageMessages(this)).filter((m) => m.kind === 'error').map((m) => m.text);
  const statusRefused = [400, 403, 419].includes(summary.status);
  const said = errors.some((line) => /unable to verify|expected site|origin|token|csrf|forg|expired/i.test(line))
    || /unable to verify your data submission|did not originate from the expected site|csrf token|page has expired/i.test(summary.text);
  if (!statusRefused || !said) {
    throw friendly({
      message: `Expected the ${loginCase ? 'login ' : ''}form to be refused as a forged request, but the app answered HTTP ${summary.status} at ${currentPath(this)}${errors.length ? ` with the errors ${listed(errors)}` : ' with no error message about the form\'s origin'}.`,
      hint: 'An app that protects its forms checks the security token each form carries (the hidden field "_csrf") against the one it gave the browser, and refuses a form without a valid one with HTTP 400 ("Unable to verify your data submission.").',
    });
  }
});

/**
 * Send the login form of an account to an address of the app from a page of
 * another site, as a forged form on somebody else's page does: the browser
 * posts the user name and the password of the account (a handle of the users
 * registry) with a security token the app never issued. An app that protects
 * its forms refuses it; assert that with the next steps ("the login form
 * should be refused as a forged request", "I should not be logged in").
 *
 * Example #1: When a page of another site sends the login form of "viewer" to "/site/login"
 * Example #2: When a page of another site sends the login form of "administrator" to "/site/login"
 * Example #3: And a page of another site sends the login form of "editor" to "/site/login"
 * Example #4: When a page of another site sends the login form of "viewer" to "/site/login"
 * Example #5: Given a page of another site sends the login form of "administrator" to "/site/login"
 */
When(/^a page of another site sends the login form of "([^"]*)" to "([^"]*)"$/, async function (handle, path) {
  const user = resolveUser(this, handle);
  const action = siteUrl(this, path);
  const page = this.page;
  const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  await page.context().clearCookies();
  await page.goto('about:blank');
  await page.setContent(`<!doctype html><title>Another site</title><form method="post" action="${esc(action)}">`
    + '<input type="hidden" name="_csrf" value="a-token-of-another-site">'
    + `<input type="hidden" name="LoginForm[username]" value="${esc(user.username)}"><input type="hidden" name="LoginForm[password]" value="${esc(user.password)}">`
    + `<input type="hidden" name="username" value="${esc(user.username)}"><input type="hidden" name="password" value="${esc(user.password)}">`
    + '<button type="submit">Send</button></form>');
  try {
    await Promise.all([
      page.waitForNavigation({ timeout: budget(this) }),
      page.locator('button[type="submit"]').click(),
    ]);
  } catch (err) {
    throw friendly({ message: `The form of the other site did not reach ${action}.`, cause: err, hint: 'Check launchUrl in cucumber.js.' });
  }
  await page.waitForLoadState('load', { timeout: budget(this) }).catch(() => {});
  await settle(this);
});
