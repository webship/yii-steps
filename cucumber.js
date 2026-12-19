// A feature file, a scenario (file:line), a folder or a rerun file named on
// the command line of cucumber-js runs alone: `npx cucumber-js
// tests/features/friends.feature`. cucumber-js 12 adds the paths of the command
// line to the `paths` of this file instead of using them alone, so `paths` is
// left empty when the command line names any, as in webship-js.
const OPTIONS_WITH_A_VALUE = new Set([
  '-c', '--config', '-f', '--format', '--format-options', '--i18n-keywords',
  '-i', '--import', '-l', '--loader', '--language', '--name', '--order',
  '-p', '--profile', '--parallel', '--plugin', '--plugin-options',
  '-r', '--require', '--require-module', '--retry', '--retry-tag-filter',
  '--shard', '-t', '--tags', '--world-parameters',
]);

function commandLinePaths() {
  // Only when cucumber-js itself runs, not when another script reads this file.
  if (!/cucumber(-js|\.js)?$/.test(String(process.argv[1] || ''))) return [];
  const args = process.argv.slice(2);
  const paths = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith('-')) {
      if (OPTIONS_WITH_A_VALUE.has(args[i])) i += 1;
    } else {
      paths.push(args[i]);
    }
  }
  return paths;
}

// The default is the local DDEV app that .github/scripts/build-ddev-site.sh
// builds (project "yiisteps"), never a site of somebody else: the suite signs
// in with the accounts below, adds, changes and deletes a country named
// "Webship test ..." (removed at the end of its scenario, and one an earlier
// run left behind is removed before), sends the contact form (the app keeps
// the message as a file, it sends no mail) and reads the rest.
// LAUNCH_URL points it at another app.
const launchUrl = (process.env.LAUNCH_URL || 'https://yiisteps.ddev.site').replace(/\/+$/, '');

/**
 * An account of the users registry: the CMS_<HANDLE>_USERNAME and _PASSWORD variables replace its values. An account
 * signs in with its user name; the logout button of the pages names it ("Logout (editor)").
 */
function account(handle) {
  const env = `CMS_${handle.toUpperCase()}`;
  return {
    username: process.env[`${env}_USERNAME`] || handle,
    email: process.env[`${env}_EMAIL`] || `${handle}@example.com`,
    password: process.env[`${env}_PASSWORD`] || 'dD.123123ddd',
  };
}

module.exports = {
  default: {
    // The step timeout is webship-js's (45 s, set when it loads): WEBSHIP_STEP_TIMEOUT=<milliseconds> changes it; a `timeout` key here is ignored.
    requireModule: ['tsx/cjs'],
    require: [
      'node_modules/webship-js/tests/step-definitions/**/*.js',          // Webship-js core step definitions (auto HTML report on exit; disable: WEBSHIP_REPORT_DISABLE=1).
      'tests/step-definitions/**/*.js',                                  // This pack (a project lists node_modules/@webship-js/yii-steps/tests/step-definitions/**/*.js instead).
    ],
    // FEATURES=tests/features/session.feature,tests/features/cart.feature runs a subset too.
    paths: process.env.FEATURES ? process.env.FEATURES.split(',') : (commandLinePaths().length ? [] : ['tests/features/**/*.feature']),
    // CUCUMBER_TAGS=@cart runs a lane. The default leaves out work in progress and the assertions that
    // must fail (tests/check-must-fail.js runs them), and the development lane (the app in development mode).
    tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail and not @development',
    format: [
      '@cucumber/pretty-formatter',
      // REPORT_NAME=must-fail keeps the report of another run (tests/check-must-fail.js) apart.
      `json:tests/reports/${process.env.REPORT_NAME || 'cucumber_report'}.json`,
    ],
    formatOptions: {
      // Colours follow the terminal (GitHub Actions counts as one); FORCE_COLOR=1
      // or FORCE_COLOR=0 sets them. cucumber-js 12 deprecated `colorsEnabled`.
      theme: {
        'feature keyword': ['bold', 'blue'],
        'feature name': ['blue', 'underline'],
        'feature description': ['blueBright'],
        'scenario keyword': ['bold', 'magenta'],
        'scenario name': ['magenta', 'underline'],
        'step keyword': ['bold', 'green'],
        'step text': ['greenBright', 'italic'],
      },
    },
    worldParameters: {
      launchUrl,
      // Video of the browser: 'off', 'on', 'on-failure' or 'tag' (scenarios tagged @video; @no-video opts out).
      video: { mode: process.env.WEBSHIP_VIDEO || 'off', dir: './videos', size: { width: 1280, height: 720 }, filenamePattern: '{datetime}.{feature_file}.{scenario}.{status}.{ext}' },
      // JavaScript errors the page raises: 'warn' reports them, 'fail' fails the scenario, 'off' ignores them;
      // @js-fail, @js-warn and @js-off per scenario.
      // Left out: the browser logs "Failed to load resource ... status of N" for every page that answers with an
      // error status (a refused form 400, a refusal 403, an error page 404 or 500); the scenarios that open such
      // pages expect it.
      javascript: { mode: process.env.WEBSHIP_JS_ERROR_MODE || 'warn', levels: ['error'], ignore: 'status of (400|403|404|405|500)', beforeScenario: false, afterScenario: true },
      // The accounts that "I am a logged in user with ..." uses, by handle. They are configuration, not test data: the
      // build of the app creates them (.github/scripts/build-ddev-site.sh, or the Webship Workspace's builder) and a
      // feature never creates or deletes one. administrator may add, change and delete countries; editor may add and
      // change them; viewer may only read the list and a country's page.
      users: {
        administrator: account('administrator'),
        editor: account('editor'),
        viewer: account('viewer'),
      },
      // The pages of the app the steps open: the login form and the logout address. ACCOUNT_PATH names a page that
      // names the signed-in account; without it the logout button of the pages names it.
      loginPath: process.env.LOGIN_PATH || '/site/login',
      logoutPath: process.env.LOGOUT_PATH || '/site/logout',
      accountPath: process.env.ACCOUNT_PATH || null,
      minWaitTime: {
        page: 3000,
        before_scenario: 0,
        after_scenario: 0,
        before_step: 0,
        after_step: 0,
      },
      selectors: {
        css: {},
        xpath: {},
        filesPath: './tests/selectors/',
        files: [],
        offset: 60,
        breakpoints: {
          xs:   { width: 375,  height: 667  },
          sm:   { width: 576,  height: 800  },
          md:   { width: 768,  height: 1024 },
          lg:   { width: 992,  height: 768  },
          xl:   { width: 1200, height: 900, default: true },
          xxl:  { width: 1400, height: 900  },
          xxxl: { width: 1920, height: 1080 },
        },
      },
      screenshot: {
        dir: './screenshots',
        purge: false,
        onFailed: true,
        onEveryStep: false,
        alwaysFullscreen: false,
        failedPrefix: 'failed_',
        filenamePattern: '{datetime}.{feature_file}.feature_{step_line}.{ext}',
        filenamePatternFailed: '{failed_prefix}{datetime}.{feature_file}.feature_{step_line}.{ext}',
        infoTypes: '',
      },
    },
  },
};
