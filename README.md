<p align="center"><img src="https://raw.githubusercontent.com/webship/yii-steps/2.0.x/assets/logo.svg" alt="Yii logo" width="160"></p>

# yii-steps

[![Test](https://github.com/webship/yii-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/yii-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/yii-steps) · [GitHub](https://github.com/webship/yii-steps) · [Issues](https://github.com/webship/yii-steps/issues) · [Changelog](https://github.com/webship/yii-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing apps built on the Yii framework (Yii 2), with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. A framework ships no fixed screens, so the pack covers what the framework and its official application
template give every app:

- **the session**: the login form and its refusal under the password field, "Remember me", who is signed in (the
  navigation's "Logout (editor)" link), logging out (a form sent with POST), a session that ends;
- **roles and permissions**: a page an account may open and a page the access control filter refuses (HTTP 403), as a
  single check or as a table of accounts;
- **the pages of the framework**: the welcome page of a new app, the error pages by their status, the check that a
  live app shows no debug information and no debug toolbar, and in development mode the debug page of an error and the
  debug toolbar;
- **forms**: the errors a form prints under a field, checked in the browser before anything is sent or by the app
  after, the flash messages after a redirect, a form whose security token is out of date, and a login form another
  site sends;
- **the lists the code generator makes**: the line that counts the items ("Showing 1-5 of 12 items."), the rows, the
  pagination, sorting by a column's heading, the filter fields under the headings, a row found on whichever page holds
  it, the icon links of a row ("View", "Update", "Delete"), the details of a record's page, and the browser's own
  question before a deletion.

Each step waits for the page the app answers with (a form sent and a link followed are waited for until the new page
has loaded, or until the browser refused the form) and for what it looks for. No step waits on the clock.

No step phrase names the framework: a scenario reads `Then the "Name" field should show the error "Name cannot be
blank."` and `When I click "Delete" for the "Japan" row of the list`.

Yii is under the BSD-3-Clause licence. The pack's test app (in [`site/`](site)) is made from the official basic
application template (`yiisoft/yii2-app-basic`) and adds accounts kept in the database with roles (the framework's
access manager in the database), the country table of the framework guide, and the pages the framework's code
generator makes for it, behind the access control filter, with a flash message after each change.

CI builds that app with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on every push and
pull request (Node.js 24 and 26), checks after each run that the app holds what it held before, then runs the
assertions that must fail and the development lane. See [The test app](#the-test-app) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by logging in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "editor" user` | Logs in as an account of the users registry, by its handle. The first time in a run through the login form, then its session is put back |
| `When I log in as "viewer" with the login form` | A new session through the login form ("Remember me" left unticked); fails when the app refuses it |
| `When I log in as "editor" with the login form and ask to be remembered` | The same, with "Remember me" ticked |
| `When I log in with the username "viewer" and the password "…"` | Sends the login form as typed and asserts nothing: for scenarios about the login itself |
| `Given I am an anonymous user` | webship-js's own: the browser forgets its session |
| `Then I should be logged in as "editor"` / `Then I should be logged in` / `should not be logged in` | The "Logout (editor)" link names the account; the login page sends a signed-in account away |
| `When I log out` | The "Logout" link or button of the page |
| `Then I should see the login form` / `should not see` | A form with a user name and a password field, at the login address |
| `When my session expires` | The browser drops the session cookie and keeps the others ("Remember me" among them) |

```gherkin
Scenario: An editor logs in and out
  When I log in as "editor" with the login form
  Then I should be logged in as "editor"
  When I log out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, and Node.js 24 or later with npm. The app runs
in one DDEV project (a web and a database container, about 300 MB of memory together).

**1. The app.** Either way makes the same app: the basic application template 2.0.56 with the test app, the accounts
`administrator`, `editor` and `viewer` (each `@example.com`), and the guide's twelve countries (see
[The test app](#the-test-app)).

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password
`dD.123123ddd`:

```bash
git clone https://github.com/webship/yii-steps.git
SITE_DIR="$PWD/yii-app" yii-steps/.github/scripts/build-ddev-site.sh
```

The app answers at `https://yiisteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
framework builds the same app in a sites folder and wires this pack into the testing setup of the site. Its accounts
are the same three, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-yii --with-needs
bash core/scripts/plugins.sh --activate yii --with-needs
bash core/scripts/plugins.sh --install yii
bash dev/cmd-yii-project.sh yiisite --install --add-users
bash dev/cmd-tools-testing.sh yiisite --run
```

That app answers at `https://yiisite.ddev.site`.

**2. A test project.**

```bash
mkdir app-tests && cd app-tests
npm init -y
npm install --save-dev webship-js @webship-js/yii-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/yii-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail and not @development',
worldParameters: {
  // The browser logs "Failed to load resource ... status of N" for every page that answers with an error status (a
  // forged form, a refusal, an error page): the scenarios that open them expect it.
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (400|403|404|405|500)' },
  launchUrl: process.env.LAUNCH_URL || 'https://yiisteps.ddev.site',
  users: {
    administrator: { username: 'administrator', email: 'administrator@example.com', password: process.env.CMS_ADMINISTRATOR_PASSWORD || 'dD.123123ddd' },
    editor: { username: 'editor', email: 'editor@example.com', password: process.env.CMS_EDITOR_PASSWORD || 'dD.123123ddd' },
    viewer: { username: 'viewer', email: 'viewer@example.com', password: process.env.CMS_VIEWER_PASSWORD || 'dD.123123ddd' },
  },
  // The pages of the app the steps open (these are the defaults). accountPath: a page that names the signed-in
  // account, for an app whose logout link does not.
  loginPath: '/site/login',
  logoutPath: '/site/logout',
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/yii-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
Feature: The countries
  Scenario: A viewer reads the list but may not add to it
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then the list should show items 1-5 of 12
    And the list should have a row with "United States"
    But I should not have access to "/country/create"
```

**5. Run.** Set `LAUNCH_URL` to the app's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://yiisteps.ddev.site npx cucumber-js
LAUNCH_URL=https://yiisite.ddev.site npx cucumber-js            # the Workspace's app
npx cucumber-js tests/features/countries.feature                # one feature
CUCUMBER_TAGS=@session npx cucumber-js                          # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/yii-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-yii`](https://github.com/webship/workspace-yii) plugin builds an app and wires this pack into
its tests: see [its Install section](https://github.com/webship/workspace-yii#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### Roles and permissions

| Step | What it does |
| --- | --- |
| `Then I should have access to "/country/create"` / `should not have access` | Opens the page: allowed is the page itself; not allowed is the login form, a redirect away, or HTTP 401 or 403 |
| `Then the access to "/country/create" should be:` with a table `\| account \| access \|` | Each account of the table (or `visitor`) and what the app does: `allowed`, `denied` or `login` |

### The pages of the framework

| Step | What it does |
| --- | --- |
| `Then I should see the welcome page` / `should not see` | The home page of a new app: the template's main heading and its "Get started" link |
| `Then I should see the 404 error page` / `the 500 error page` / `should not see` | The status of the page and the error page that says it (the code in its title or heading, or the name of the status in its text) |
| `Then the page should not show debug information` / `should show` | No exception, call stack, source file, class names or request data |
| `Then the debug page should name the exception "RuntimeException"` | The class or the message of the exception, on the debug page of development mode |
| `Then I should see the debug toolbar` / `should not see` | The toolbar an app in development mode adds to every page (it loads a moment after the page) |

### Forms and messages

| Step | What it does |
| --- | --- |
| `When I fill in "Your Password" with the password of "viewer"` (`username`, `email`) | A value of an account of the users registry, so no feature writes a password |
| `Then the "Your Username" field should hold the username of "viewer"` | A refused form gives back what was typed |
| `Then the "Name" field should show the error "Name cannot be blank."` | The error printed under the field, by the browser's check or after the app refused the form |
| `Then the "Name" field should not show an error` | The field shows none |
| `Then I should see the success message "Country added: …"` (`error`, `warning`, `info`) / `should not see` | A line of a message box of the page (`role="alert"`, `role="status"`, `.alert-*`) |
| `Then I should not see any error messages` | No message of that kind |
| `When the security token of the form expires` | The hidden token of the forms on the page (`_csrf`) gets a value the app never issued |
| `Then the form should be refused as a forged request` (`the login form`) | HTTP 400, 403 or 419, with an error about the form's origin or token ("Unable to verify your data submission.") |
| `When a page of another site sends the login form of "administrator" to "/site/login"` | A forged login form from another page |

### Lists

| Step | What it does |
| --- | --- |
| `Then the list should show 5 rows` | The rows (with cells) of the list on screen; the filter row and "No results found." are none |
| `Then the list should show items 1-5 of 12` | The line over the list: "Showing 1-5 of 12 items." |
| `Then the list should show no results` | No rows, "No results found." |
| `Then the list should have 3 pages` / `Then I should be on page 2 of the list` | The pagination control under the table |
| `When I go to the next page of the list` (`previous`) / `When I go to page 3 of the list` | Its links |
| `When I sort the list by "Name"` | The link of the column's heading (a second click sorts the other way) |
| `Then the list should be sorted by "Name" in ascending order` (`descending`) | The heading marks the order and the rows follow it |
| `When I filter the list by "Name" with "an"` | The filter field under the heading, then Enter; an empty value takes the filter away |
| `Then the list should have a row with "Japan"` / `should not have` | The list's pages read from the first one; the browser stays on the row's page |
| `When I click "Update" for the "Japan" row of the list` | A link or button of the row (an icon link by its title), on whichever page holds it; a link that asks the browser's question is left unanswered |
| `Then I should be asked to confirm "Are you sure you want to delete this item?"` | The question the last click asked |
| `When I confirm the deletion` / `When I cancel the deletion` | OK (the link is clicked again and answered) / Cancel |
| `When I click "Delete" and confirm the deletion` (`cancel`) | A link or button of the page that asks first, answered at once |
| `Given the list at "/country" has no row with "Webship test country"` | Deletes any such row through its "Delete" link: for the start of a scenario that adds one |
| `Then the "Name" of the record should be "Japan"` | A row of the details table of a record's own page |

The text, the clicks and the plain filling of fields are webship-js's own steps (`I go to`, `I fill in`, `I click the "…"
button`, `I should see`, `the response status code should be`).

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one.
- **What a scenario adds, it deletes**, and an item an earlier run left behind is deleted first (`the list at "…" has no
  row with "…"`): name what a scenario adds "Webship test …".
- **The test data is read, never changed**: a scenario that updates or deletes a country adds one of its own first.
- **The app runs in production mode**, as a live app does; the development lane (`@development`) runs with the app in
  development mode, apart from the default run.

## What the app does that a suite meets

- The forms check most rules in the browser: the error shows under the field and nothing is sent. A rule only the app
  can check (a code already taken, the contact form's verification code) comes back with the form, HTTP 200.
- The "Delete" links ask the browser's own question (`confirm()`), then delete with a form sent with POST (the app
  takes no other method there).
- The login form ticks "Remember me" by default; the pack's login steps untick it unless a scenario asks to be
  remembered. The template's labels are "Your Username" and "Your Password", its button "Login".
- A page that needs a session sends a visitor to `/site/login` (HTTP 302). Logging out goes back to the home page.
- A refusal answers HTTP 403 ("You are not allowed to perform this action."), a forged form 400 ("Unable to verify
  your data submission."), an error 500 ("An internal server error occurred."): the browser logs "Failed to load
  resource" for each, which `cucumber.js` leaves out. The scenarios that open such pages carry `@js-off`.
- The list holds five countries to a page, in the order of the table: a country a scenario adds may land on any page.
- The contact form keeps its message as a file in the app (`runtime/mail`): no mail is sent.

## Users and roles

The accounts this suite signs in as, each with a role of the framework's access manager (the build makes them in the
user table the login form reads).

| User | Role | What they can do |
| --- | --- | --- |
| `administrator` | `administrator` | Read the list and a country's page, add, update and delete countries |
| `editor` | `editor` | Read the list and a country's page, add and update countries |
| `viewer` | `viewer` | Read the list and a country's page |

## The test app

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the app in a DDEV
project of type `php` (the framework has no DDEV type of its own) with the `web` docroot, PHP 8.4, MariaDB, each
container capped at 1 GB:

1. `composer create-project yiisoft/yii2-app-basic:2.0.56` (framework 2.0.56);
2. the test app of [`site/`](site), wired into the template by `bin/webship-test-install.php`: the database of the
   container, pretty addresses, the access manager in the database, five items to a page, the contact form's
   verification code fixed to `testme` (as the template's own tests set it), a user table that replaces the template's
   two fixed accounts, and one fixture page that fails (`/webship-test/error`, for the 500 and debug pages);
3. the migrations: the access manager's tables, the user table and the guide's country table with twelve countries;
4. the pages of the country table, made by the framework's code generator from the console (`gii/model` on the test
   app's base record, which leaves a flash message after each change; `gii/crud` on its base controller, which holds
   the access rules);
5. the accounts and their roles, through `php yii webship-test/users` (the password goes in a file only its owner
   reads);
6. production mode (`YII_DEBUG` false, `YII_ENV` "prod" in `web/index.php`, through `bin/webship-test-mode.php`).

The test app ships in the npm package too (`site/`): the Webship Workspace's builder takes it from there.

Settings: `PROJECT_NAME`, `SITE_DIR`, `PHP_VERSION`, `TEMPLATE_VERSION`, `ACCOUNT_PASSWORD`, `ENVIRONMENT`
(`development` for the debug page and toolbar), `MEMORY_LIMIT`, `START_LOCK`; `ACCOUNTS_ONLY=1` makes the accounts
again, `COUNTS_ONLY=1` prints what the app holds.

## Test users

| Handle | Role | Used for |
| --- | --- | --- |
| `administrator` | `administrator` | the countries: add, update, delete, sort, filter, and the access tables |
| `editor` | `editor` | "Remember me", the refused forged form, an account that may not delete |
| `viewer` | `viewer` | the session, the list's pages, an account that may not add |

## Not covered

- Yii 3 (the new framework line with its own packages) and the advanced application template: only Yii 2 and the
  basic template. The steps read the rendered pages, so they should hold on the advanced template's front and back
  ends, but CI proves the basic one only.
- Pjax lists (a list that reloads in place), the code generator's own pages and the debugger's panels.
- HTTP basic, bearer-token and OAuth2 authentication, the REST controllers of an API app.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: the Yii icon from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), in the brand colour #40B3D8.
