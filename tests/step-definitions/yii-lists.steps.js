'use strict';

// Lists in pages, as a person reads them: the table of a list page with its
// rows, the line over it that counts them ("Showing 1-5 of 12 items."), the
// pagination control under it (the current page, the number of pages, the
// next and previous links), a column the list is sorted by (a link in the
// column's heading), the filter fields of the heading, a row found on
// whichever page holds it, a link of that row ("View", "Update", "Delete"),
// the question the browser asks before a deletion, and the details table of a
// record's own page.
//
// The table is the list's grid (`.grid-view table`), else the first visible
// table with a heading of the page's main content; a row is a row of its body
// with cells (the heading, its filter row and the "No results found." row are
// not rows). The pagination control is the list with the class "pagination",
// and its current page is the item marked "active" (or aria-current="page").
// Every page change, sort and filter is a link followed or a form sent: the
// steps wait for the new page.

const { Given, When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  clean,
  listed,
  siteUrl,
  currentPath,
  afterNavigation,
  open,
  eventually,
} = require('./yii-helpers');

/** The table of the list: the list's grid, else the first visible table with a heading in the main content, else of the page. */
function listTable(world) {
  return world.page.locator('.grid-view table, main table:has(thead), [role="main"] table:has(thead), table:has(thead), main table, table').filter({ visible: true }).first();
}

/** The rows of the list on the page on screen, as the texts of their cells (the "No results found." row is none). */
async function listRows(world) {
  const table = listTable(world);
  if (!(await table.count())) return null;
  return table.evaluate((t) => {
    const body = t.tBodies.length ? [...t.tBodies].flatMap((b) => [...b.rows]) : [...t.rows];
    return body
      .filter((tr) => tr.querySelector('td') && !tr.querySelector('.empty') && !tr.classList.contains('filters'))
      .map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.replace(/\s+/g, ' ').trim()));
  });
}

/** The headings of the list's columns, as a person reads them. */
async function listHeadings(world) {
  const table = listTable(world);
  if (!(await table.count())) return [];
  return table.evaluate((t) => {
    const head = t.tHead ? [...t.tHead.rows].find((r) => r.querySelector('th')) : t.rows[0];
    return head ? [...head.cells].map((c) => c.textContent.replace(/\s+/g, ' ').trim()) : [];
  });
}

/** The index of a column by its heading (exactly, then letter case ignored), or a friendly error. */
async function columnIndex(world, heading) {
  const headings = await listHeadings(world);
  let index = headings.indexOf(clean(heading));
  if (index < 0) index = headings.findIndex((h) => h.toLowerCase() === clean(heading).toLowerCase());
  if (index < 0) {
    throw friendly({ message: `The list at ${currentPath(world)} has no column "${heading}". Its columns: ${listed(headings)}.`, hint: 'Name the column by its heading, as the page writes it.' });
  }
  return index;
}

/** The pagination control of the page: its current page, its pages and whether it has a next and a previous page. */
async function pagination(world) {
  return world.page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Pagination" i], nav[aria-label*="pagination" i]') || (document.querySelector('ul.pagination') || {}).parentElement || null;
    if (!nav) return null;
    const items = [...nav.querySelectorAll('li, a, span')];
    const numbers = items.map((el) => Number(el.textContent.trim())).filter((n) => Number.isInteger(n) && n > 0);
    const currentEl = nav.querySelector('[aria-current="page"]') || nav.querySelector('.active');
    const linkTo = (re) => [...nav.querySelectorAll('a[href]')].some((a) => re.test(a.textContent.trim()) || re.test(a.getAttribute('rel') || ''));
    return {
      current: currentEl ? Number(currentEl.textContent.trim()) || null : null,
      pages: numbers.length ? Math.max(...numbers) : 1,
      next: linkTo(/^(next|›|»|>|>>)$/i),
      previous: linkTo(/^(previous|prev|‹|«|<|<<)$/i),
    };
  }).catch(() => null);
}

const NO_LIST_HINT = 'A list page shows its rows in a table in the main content; open the list first (for example I go to "/country").';
const NO_PAGER_HINT = 'The pagination control is a list with the class "pagination" under the table.';

/** Follow a link of the pagination control, by its text ("Next", "Previous", or a page number). */
async function followPageLink(world, text) {
  const nav = world.page.locator('nav[aria-label="Pagination" i], nav[aria-label*="pagination" i], ul.pagination').first();
  if (!(await nav.count())) {
    throw friendly({ message: `The list at ${currentPath(world)} has no pagination control: it fits on one page.`, hint: NO_PAGER_HINT });
  }
  const re = {
    next: /^\s*(next|›|»|>|>>)\s*$/i,
    previous: /^\s*(previous|prev|‹|«|<|<<)\s*$/i,
  }[text] || new RegExp(`^\\s*${text}\\s*$`);
  const link = nav.locator('a[href]').filter({ hasText: re }).first();
  if (!(await link.count())) {
    const state = await pagination(world);
    throw friendly({
      message: `The list has no link to the ${/^\d+$/.test(text) ? `page ${text}` : `${text} page`}: it is on page ${state && state.current} of ${state && state.pages}.`,
      hint: 'On the first page there is no previous page, and on the last page no next one.',
    });
  }
  await afterNavigation(world, () => link.click());
}

/** Whether a row holds a text: one of its cells is the text, or holds it. */
function rowHolds(cells, text) {
  const wanted = clean(text);
  return cells.some((cell) => cell === wanted) || cells.join(' ').includes(wanted);
}

/**
 * Find the row of the list that holds a text, on whichever page holds it: the
 * search starts at the first page and follows "Next" to the last. The browser
 * ends on the page of the row (or on the last page when no row holds it).
 *
 * @returns {Promise<boolean>}
 */
async function findRowAcrossPages(world, text) {
  if ((await listRows(world)) === null) {
    throw friendly({ message: `There is no list on ${currentPath(world)}.`, hint: NO_LIST_HINT });
  }
  let state = await pagination(world);
  if (state && state.current && state.current !== 1) await followPageLink(world, '1');
  for (let guard = 0; guard < 500; guard += 1) {
    const rows = (await listRows(world)) || [];
    if (rows.some((cells) => rowHolds(cells, text))) return true;
    state = await pagination(world);
    if (!state || !state.next) return false;
    await followPageLink(world, 'next');
  }
  return false;
}

/** The row of the page on screen that holds a text. */
function rowLocator(world, text) {
  return listTable(world).locator('tbody tr').filter({ has: world.page.locator('td') }).filter({ hasText: clean(text) }).first();
}

/** A link or button of a row, by its text or accessible name (an icon link named by its title: "View", "Update", "Delete"). */
async function rowControl(world, text, control) {
  const row = rowLocator(world, text);
  const name = new RegExp(`^\\s*${clean(control).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i');
  const target = row.getByRole('link', { name }).or(row.getByRole('button', { name })).first();
  if (!(await target.count())) {
    const controls = await row.locator('a, button, input[type="submit"]').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent || e.value || '').trim()));
    throw friendly({ message: `The "${text}" row of the list has no "${control}" link or button. It has: ${listed(controls)}.`, hint: 'Name the link or button of the row as the page writes it, or by its title (the icon links of a row: "View", "Update", "Delete").' });
  }
  return target;
}

/**
 * Assert how many rows the list shows on the page on screen (the rows with
 * cells: the header row does not count).
 *
 * Example #1: Then the list should show 5 rows
 * Example #2: And the list should show 2 rows
 * Example #3: Then the list should show 1 row
 * Example #4: And the list should show 0 rows
 * Example #5: Then the list should show 10 rows
 */
Then(/^the list should show (\d+) rows?$/, async function (count) {
  const wanted = Number(count);
  let rows = null;
  await eventually(this, async () => (rows = await listRows(this)), (r) => r !== null && r.length === wanted, () => ({
    message: rows === null ? `There is no list on ${currentPath(this)}.` : `Expected the list to show ${wanted} rows, but it shows ${rows.length} (${currentPath(this)}).`,
    hint: rows === null ? NO_LIST_HINT : 'A row is a table row with cells; the header row does not count. A list in pages shows a page of rows at a time.',
  }));
});

/**
 * Assert the page of the list the browser shows: the current page of the
 * pagination control under the table. A list that fits on one page is on page
 * 1.
 *
 * Example #1: Then I should be on page 2 of the list
 * Example #2: And I should be on page 1 of the list
 * Example #3: Then we should be on page 3 of the list
 * Example #4: And we should be on page 1 of the list
 * Example #5: Then I should be on page 3 of the list
 */
Then(/^(I |we )*should be on page (\d+) of the list$/, async function (pronounCase, number) {
  const state = await pagination(this);
  const current = state ? state.current : 1;
  if (current !== Number(number)) {
    throw friendly({ message: `Expected page ${number} of the list, but the browser shows page ${current} of ${state ? state.pages : 1} (${this.page.url()}).`, hint: 'The current page is the item of the pagination control marked aria-current="page" (or "active").' });
  }
});

/**
 * Assert how many pages the list has: the highest page number of its
 * pagination control (1 for a list without one).
 *
 * Example #1: Then the list should have 3 pages
 * Example #2: And the list should have 1 page
 * Example #3: Then the list should have 2 pages
 * Example #4: And the list should have 3 pages
 * Example #5: Then the list should have 4 pages
 */
Then(/^the list should have (\d+) pages?$/, async function (count) {
  if ((await listRows(this)) === null) throw friendly({ message: `There is no list on ${currentPath(this)}.`, hint: NO_LIST_HINT });
  const state = await pagination(this);
  const pages = state ? state.pages : 1;
  if (pages !== Number(count)) {
    throw friendly({ message: `Expected the list to have ${count} pages, but it has ${pages} (${this.page.url()}).`, hint: 'The number of pages is the highest page number of the pagination control under the table.' });
  }
});

/**
 * Go to the next or the previous page of the list, through the "Next" or
 * "Previous" link of its pagination control.
 *
 * Example #1: When I go to the next page of the list
 * Example #2: And I go to the previous page of the list
 * Example #3: When we go to the next page of the list
 * Example #4: Then I go to the next page of the list
 * Example #5: When we go to the previous page of the list
 */
When(/^(I |we )*go to the (next|previous) page of the list$/, async function (pronounCase, which) {
  await followPageLink(this, which);
});

/**
 * Go to a page of the list by its number, through the link of its pagination
 * control.
 *
 * Example #1: When I go to page 3 of the list
 * Example #2: And I go to page 1 of the list
 * Example #3: When we go to page 2 of the list
 * Example #4: Then I go to page 2 of the list
 * Example #5: When we go to page 3 of the list
 */
When(/^(I |we )*go to page (\d+) of the list$/, async function (pronounCase, number) {
  const state = await pagination(this);
  if (state && state.current === Number(number)) return;
  await followPageLink(this, String(number));
});

/**
 * Assert that a row of the list holds, or that none holds, a text, on
 * whichever page: the step reads the pages from the first one on, and the
 * browser stays on the page of the row.
 *
 * Example #1: Then the list should have a row with "Webship test country"
 * Example #2: Then the list should not have a row with "Webship test country"
 * Example #3: And the list should have a row with "Adele"
 * Example #4: But the list should not have a row with "Webship test country (edited)"
 * Example #5: Then the list should have a row with "Tide and Time"
 */
Then(/^the list should( not)* have a row with "([^"]*)"$/, { timeout: 120000 }, async function (notCase, text) {
  const found = await findRowAcrossPages(this, text);
  if (notCase && found) {
    throw friendly({ message: `Expected no row of the list to hold "${text}", but a row on ${this.page.url()} holds it.`, hint: 'A row holds a text when one of its cells holds it.' });
  }
  if (!notCase && !found) {
    const state = await pagination(this);
    throw friendly({ message: `No row of the list holds "${text}" (${state ? state.pages : 1} page(s) read, from ${currentPath(this)}).`, hint: 'A row holds a text when one of its cells holds it, as the page shows it (escaped, trimmed).' });
  }
});

/**
 * Click a link or a button of the row of the list that holds a text, on
 * whichever page holds it: an icon link of the row by its title ("View",
 * "Update", "Delete"), or the text of a cell's link. webship-js's own "I click
 * "..." in the "..." row" reads the page on screen only; this one finds the
 * row in the list's pages first. A link that asks the browser's question
 * before it acts ("Delete") is left with its question unanswered, so nothing
 * is sent: read the question and answer it with the next steps (I should be
 * asked to confirm "...", I confirm the deletion, I cancel the deletion).
 *
 * Example #1: When I click "Update" for the "Webship test country" row of the list
 * Example #2: And I click "Delete" for the "Webship test country" row of the list
 * Example #3: When we click "View" for the "Australia" row of the list
 * Example #4: When I click "Delete" for the "Webship test country (changed)" row of the list
 * Example #5: And we click "Update" for the "Japan" row of the list
 */
When(/^(I |we )*click "([^"]*)" for the "([^"]*)" row of the list$/, { timeout: 120000 }, async function (pronounCase, control, text) {
  if (!(await findRowAcrossPages(this, text))) {
    throw friendly({ message: `No row of the list holds "${text}", so there is no "${control}" to click.`, hint: 'Check the text: a row holds it when one of its cells does.' });
  }
  const target = await rowControl(this, text, control);
  this.__pendingConfirmation = null;
  const { dialog } = await afterNavigation(this, () => target.click());
  if (dialog) this.__pendingConfirmation = { control, row: text, url: this.page.url(), message: dialog.message, target: { row: text, control } };
});

/**
 * Click a link or a button of the page that asks the browser's question
 * before it acts (a "Delete" link or button), and answer the question:
 * "confirm" answers OK, so the app deletes; "cancel" answers Cancel, so
 * nothing is sent. The question is kept for the next step to read.
 *
 * Example #1: When I click "Delete" and confirm the deletion
 * Example #2: When I click "Delete" and cancel the deletion
 * Example #3: And we click "Delete" and confirm the deletion
 * Example #4: When I click "Remove" and confirm the deletion
 * Example #5: Then I click "Delete" and cancel the deletion
 */
When(/^(I |we )*click "([^"]*)" and (confirm|cancel) the deletion$/, async function (pronounCase, control, answer) {
  const name = new RegExp(`^\\s*${clean(control).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i');
  const target = this.page.getByRole('link', { name }).or(this.page.getByRole('button', { name })).filter({ visible: true }).first();
  if (!(await target.count())) {
    throw friendly({ message: `The page has no "${control}" link or button (${currentPath(this)}).`, hint: 'Name the link or button as the page writes it.' });
  }
  const from = this.page.url();
  const { dialog } = await afterNavigation(this, () => target.click(), { acceptDialog: answer === 'confirm' });
  if (!dialog) {
    throw friendly({ message: `"${control}" asked no question before it acted (${from}).`, hint: 'A link that deletes asks the browser\'s "OK / Cancel" question first (its data-confirm text). Use webship-js\'s own click steps for a link that asks nothing.' });
  }
  this.__pendingConfirmation = { control, row: null, url: from, message: dialog.message, answered: answer };
});

/** The question the last click asked, or a friendly error. */
function pending(world) {
  const asked = world.__pendingConfirmation || null;
  if (!asked) {
    throw friendly({ message: `No question was asked: the last click acted at once (${currentPath(world)}).`, hint: 'Click the "Delete" link of a row first (I click "Delete" for the "..." row of the list): it asks the browser\'s question before it deletes.' });
  }
  return asked;
}

/**
 * Assert the question the browser asked before the last click acted (the
 * "OK / Cancel" question of a link that deletes): its text is the text, or
 * holds it. The application template asks "Are you sure you want to delete
 * this item?".
 *
 * Example #1: Then I should be asked to confirm "Are you sure you want to delete this item?"
 * Example #2: Then we should be asked to confirm "Are you sure"
 * Example #3: And I should be asked to confirm "delete this item"
 * Example #4: Then I should be asked to confirm "Are you sure you want to delete this item?"
 * Example #5: And we should be asked to confirm "Are you sure you want to delete this item?"
 */
Then(/^(I |we )*should be asked to confirm "([^"]*)"$/, async function (pronounCase, text) {
  const asked = pending(this);
  if (!clean(asked.message).includes(clean(text))) {
    throw friendly({ message: `The browser asked "${asked.message}", not "${text}".`, hint: 'The question is the data-confirm text of the link that was clicked.' });
  }
});

/**
 * Answer the question the last click of a row asked (I click "Delete" for the
 * "..." row of the list): "confirm" clicks the link again and answers OK, so
 * the app deletes, and waits for the page it goes to; "cancel" answers Cancel
 * (the step that clicked left it unanswered, so nothing was sent) and the
 * browser stays on the list.
 *
 * Example #1: When I confirm the deletion
 * Example #2: When I cancel the deletion
 * Example #3: And we confirm the deletion
 * Example #4: Then I cancel the deletion
 * Example #5: When we cancel the deletion
 */
When(/^(I |we )*(confirm|cancel) the deletion$/, { timeout: 120000 }, async function (pronounCase, answer) {
  const asked = pending(this);
  this.__pendingConfirmation = null;
  if (answer === 'cancel') return;
  if (!asked.target) {
    throw friendly({ message: 'The question was answered already, by the step that clicked.', hint: 'Use "I click "..." for the "..." row of the list" to leave the question open for this step.' });
  }
  if (this.page.url() !== asked.url) await open(this, asked.url);
  if (!(await findRowAcrossPages(this, asked.target.row))) {
    throw friendly({ message: `The "${asked.target.row}" row is no longer in the list, so there is nothing to confirm.`, hint: 'Confirm right after the click that asked.' });
  }
  const target = await rowControl(this, asked.target.row, asked.target.control);
  const { dialog } = await afterNavigation(this, () => target.click(), { acceptDialog: true });
  if (!dialog) throw friendly({ message: `"${asked.target.control}" asked no question this time (${currentPath(this)}).`, hint: 'The link of the row asks the browser\'s question before it deletes.' });
});

/**
 * Make sure the list at an address has no row that holds a text: each such
 * row (on any page) is deleted through its "Delete" link, answering OK to the
 * browser's question, as a person would, by the account in the browser. For
 * the start of a scenario that adds the item, so a run that stopped half way
 * leaves nothing in the way.
 *
 * Example #1: Given the list at "/country" has no row with "Webship test country"
 * Example #2: Given the list at "/country" has no row with "WT"
 * Example #3: And the list at "/country" has no row with "Webship test country (changed)"
 * Example #4: Given the list at "/country?sort=name" has no row with "Webship test"
 * Example #5: And the list at "/country" has no row with "Webship test"
 */
Given(/^the list at "([^"]*)" has no row with "([^"]*)"$/, { timeout: 300000 }, async function (path, text) {
  for (let guard = 0; guard < 20; guard += 1) {
    await open(this, siteUrl(this, path));
    if ((await listRows(this)) === null) {
      throw friendly({ message: `There is no list at ${path} (${this.page.url()}).`, hint: 'Log in first as an account that may delete the list\'s items.' });
    }
    if (!(await findRowAcrossPages(this, text))) return;
    const del = await rowControl(this, text, 'Delete');
    await afterNavigation(this, () => del.click(), { acceptDialog: true });
  }
  throw friendly({ message: `Rows that hold "${text}" are still in the list at ${path} after 20 deletions.`, hint: 'Check that the account in the browser may delete them.' });
});

/** The line over the list that counts its items: "Showing 1-5 of 12 items." */
async function summaryLine(world) {
  return clean(await world.page.locator('.grid-view .summary, .summary').first().innerText({ timeout: 1000 }).catch(() => ''));
}

/**
 * Assert the line over the list that counts its items: the items the page
 * shows and how many there are in all ("Showing 1-5 of 12 items."); "of 1
 * item" for a single one.
 *
 * Example #1: Then the list should show items 1-5 of 12
 * Example #2: Then the list should show items 11-12 of 12
 * Example #3: And the list should show items 1-1 of 1
 * Example #4: Then the list should show items 6-10 of 13
 * Example #5: But the list should show items 1-5 of 12
 */
Then(/^the list should show items (\d+)-(\d+) of (\d+)$/, async function (first, last, total) {
  const wanted = new RegExp(`\\b${first}\\s*-\\s*${last}\\s+of\\s+${total}\\b`);
  let line = '';
  await eventually(this, async () => (line = await summaryLine(this)), (l) => wanted.test(l), () => ({
    message: line ? `Expected the list to show items ${first}-${last} of ${total}, but it says "${line}" (${currentPath(this)}).` : `The list at ${currentPath(this)} has no line that counts its items.`,
    hint: 'The line over the list reads "Showing <first>-<last> of <total> items.".',
  }));
});

/**
 * Assert that the list shows no rows and says so ("No results found."), as a
 * filter that matches nothing leaves it.
 *
 * Example #1: Then the list should show no results
 * Example #2: And the list should show no results
 * Example #3: Then the list should show no results
 * Example #4: But the list should show no results
 * Example #5: Then the list should show no results
 */
Then(/^the list should show no results$/, async function () {
  let rows = null;
  await eventually(this, async () => (rows = await listRows(this)), (r) => r !== null && r.length === 0, () => ({
    message: rows === null ? `There is no list on ${currentPath(this)}.` : `Expected the list to show no results, but it shows ${rows.length} rows (${currentPath(this)}).`,
    hint: rows === null ? NO_LIST_HINT : 'A list with no rows says "No results found.".',
  }));
});

/**
 * Sort the list by a column, as a person does: click the link of the column's
 * heading. A first click sorts the column from the lowest value up, a second
 * one the other way. The step waits for the sorted page.
 *
 * Example #1: When I sort the list by "Name"
 * Example #2: When we sort the list by "Population"
 * Example #3: And I sort the list by "Code"
 * Example #4: When I sort the list by "Name"
 * Example #5: Then I sort the list by "Population"
 */
When(/^(I |we )*sort the list by "([^"]*)"$/, async function (pronounCase, heading) {
  const index = await columnIndex(this, heading);
  const link = listTable(this).locator('thead tr').first().locator('th').nth(index).locator('a[href]').first();
  if (!(await link.count())) {
    throw friendly({ message: `The column "${heading}" of the list cannot be sorted: its heading is not a link.`, hint: 'A column the list can be sorted by has a link in its heading.' });
  }
  await afterNavigation(this, () => link.click());
});

/** The order the heading of a column shows, "ascending", "descending" or "", from its link's class (asc, desc). */
async function headingOrder(world, index) {
  return listTable(world).locator('thead tr').first().locator('th').nth(index).evaluate((th) => {
    const a = th.querySelector('a');
    const cls = `${th.className} ${a ? a.className : ''} ${th.getAttribute('aria-sort') || ''}`;
    if (/\b(desc|descending)\b/i.test(cls)) return 'descending';
    if (/\b(asc|ascending)\b/i.test(cls)) return 'ascending';
    return '';
  });
}

/** Compare two cells as a person reads them: as numbers when both are numbers (thousands separators ignored), else as text. */
function compareCells(a, b) {
  const num = (v) => (/^-?[\d,. ]+$/.test(v) && /\d/.test(v) ? Number(v.replace(/[, ]/g, '')) : NaN);
  const x = num(a);
  const y = num(b);
  if (!Number.isNaN(x) && !Number.isNaN(y)) return x - y;
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

/**
 * Assert that the list is sorted by a column, in an order: the heading of the
 * column marks it (its link's class "asc" or "desc"), and the rows of the page
 * on screen follow it (numbers as numbers, text as text).
 *
 * Example #1: Then the list should be sorted by "Name" in ascending order
 * Example #2: Then the list should be sorted by "Population" in descending order
 * Example #3: And the list should be sorted by "Code" in ascending order
 * Example #4: Then the list should be sorted by "Name" in descending order
 * Example #5: But the list should be sorted by "Population" in ascending order
 */
Then(/^the list should be sorted by "([^"]*)" in (ascending|descending) order$/, async function (heading, order) {
  const index = await columnIndex(this, heading);
  const marked = await headingOrder(this, index);
  const rows = (await listRows(this)) || [];
  const values = rows.map((cells) => cells[index] || '');
  const sign = order === 'ascending' ? 1 : -1;
  const outOfOrder = values.findIndex((v, i) => i > 0 && sign * compareCells(values[i - 1], v) > 0);
  if (marked !== order || outOfOrder > 0) {
    throw friendly({
      message: `Expected the list sorted by "${heading}" in ${order} order, but ${marked !== order ? `the heading marks ${marked ? `${marked} order` : 'no order'}` : `"${values[outOfOrder - 1]}" comes before "${values[outOfOrder]}"`} (values: ${listed(values)}).`,
      hint: 'Sort it first (I sort the list by "..."): a first click on a heading sorts from the lowest value up, a second one the other way.',
    });
  }
});

/**
 * Filter the list by a column, as a person does: type a value in the filter
 * field under the column's heading and press Enter; the app answers with the
 * rows that match. An empty value takes the filter away.
 *
 * Example #1: When I filter the list by "Name" with "an"
 * Example #2: When we filter the list by "Code" with "DE"
 * Example #3: And I filter the list by "Name" with ""
 * Example #4: When I filter the list by "Population" with "0"
 * Example #5: Then I filter the list by "Name" with "No such country"
 */
When(/^(I |we )*filter the list by "([^"]*)" with "([^"]*)"$/, async function (pronounCase, heading, value) {
  const index = await columnIndex(this, heading);
  const field = listTable(this).locator('thead tr.filters, thead tr:has(input)').first().locator('td, th').nth(index).locator('input, select').first();
  if (!(await field.count())) {
    throw friendly({ message: `The column "${heading}" of the list has no filter field.`, hint: 'The filter fields are in the row under the headings of the list.' });
  }
  const tag = await field.evaluate((el) => el.tagName);
  await afterNavigation(this, async () => {
    if (tag === 'SELECT') await field.selectOption({ label: value });
    else {
      await field.fill(value);
      await field.press('Enter');
    }
  });
});

/**
 * Assert a value of the details table of a record's own page: the row whose
 * heading is the label holds the value (exactly, or a number written with
 * thousands separators).
 *
 * Example #1: Then the "Name" of the record should be "Australia"
 * Example #2: Then the "Population" of the record should be "24016400"
 * Example #3: And the "Code" of the record should be "AU"
 * Example #4: Then the "Name" of the record should be "Webship test country"
 * Example #5: But the "Population" of the record should be "0"
 */
Then(/^the "([^"]*)" of the record should be "([^"]*)"$/, async function (label, value) {
  let details = {};
  const read = () => this.page.evaluate(() => {
    const table = document.querySelector('table.detail-view') || document.querySelector('main table') || document.querySelector('table');
    const out = {};
    if (!table) return out;
    for (const tr of table.querySelectorAll('tr')) {
      const th = tr.querySelector('th');
      const td = tr.querySelector('td');
      if (th && td) out[th.textContent.replace(/\s+/g, ' ').trim()] = td.textContent.replace(/\s+/g, ' ').trim();
    }
    return out;
  }).catch(() => ({}));
  const same = (a, b) => a === b || (/^[\d, ]+$/.test(a) && a.replace(/[, ]/g, '') === b.replace(/[, ]/g, ''));
  await eventually(this, async () => (details = await read()), (d) => label in d && same(d[label], clean(value)), () => ({
    message: label in details
      ? `Expected the "${label}" of the record to be "${value}", but it is "${details[label]}" (${currentPath(this)}).`
      : `The details of the record have no "${label}" (${currentPath(this)}). They have: ${listed(Object.keys(details))}.`,
    hint: 'The details of a record are the table of its own page, a heading and a value a row.',
  }));
});
