@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test app is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description and a hint, so that a step that would pass anywhere is caught.
  They only read the app.

  Scenario: An account is not another
    Fails with: Expected "editor" (editor) to be logged in, but the logout button names another account: "Logout (viewer)".
    Given I am a logged in user with the "viewer" user
    Then I should be logged in as "editor"

  Scenario: A signed-in account is logged in
    Fails with: Expected nobody to be logged in
    Given I am a logged in user with the "viewer" user
    Then I should not be logged in

  Scenario: A visitor is not logged in
    Fails with: Expected to be logged in, but /site/login shows the login form
    Given I am an anonymous user
    Then I should be logged in

  Scenario: A visitor has no account to name
    Fails with: but the home page offers no "Logout" button: nobody is signed in.
    Given I am an anonymous user
    Then I should be logged in as "viewer"

  @js-off
  Scenario: A wrong password is not refused with another message
    Fails with: Expected the "Your Password" field to show the error "Your account is locked", but it shows "Incorrect username or password."
    When I log in with the username "viewer" and the password "Not-the-password-1"
    Then the "Your Password" field should show the error "Your account is locked"

  Scenario: A field that is right shows no error
    Fails with: Expected the "Your Username" field to show the error "Username cannot be blank.", but it shows no error
    Given I am an anonymous user
    When I go to "/site/login"
    And I fill in "Your Username" with "viewer"
    Then the "Your Username" field should show the error "Username cannot be blank."

  Scenario: A field that is refused shows its error
    Fails with: Expected the "Your Username" field to show no error, but it shows "Username cannot be blank."
    Given I am an anonymous user
    When I go to "/site/login"
    And I click the "Login" button
    And the "Your Password" field should show the error "Password cannot be blank."
    Then the "Your Username" field should not show an error

  Scenario: A field that is not on the page
    Fails with: No field "Nickname" is on the page
    Given I am an anonymous user
    When I go to "/site/login"
    Then the "Nickname" field should show the error "Nickname cannot be blank."

  Scenario: The home page is not an error page
    Fails with: Expected the 404 error page, but the browser shows HTTP 200
    Given I am an anonymous user
    When I go to the homepage
    Then I should see the 404 error page

  @js-off
  Scenario: The error page is not the welcome page
    Fails with: Expected the welcome page at /no-such-page-of-the-app
    Given I am an anonymous user
    When I go to "/no-such-page-of-the-app"
    Then I should see the welcome page

  @js-off
  Scenario: A 404 is not a 500
    Fails with: Expected the 500 error page, but the browser shows HTTP 404
    Given I am an anonymous user
    When I go to "/no-such-page-of-the-app"
    Then I should see the 500 error page

  @js-off
  Scenario: A live app shows no debug information
    Fails with: Expected the page to show debug information, but it shows none
    Given I am an anonymous user
    When I go to "/webship-test/error"
    Then the page should show debug information

  @js-off
  Scenario: A live app shows no debug page
    Fails with: The page is not a debug page
    Given I am an anonymous user
    When I go to "/webship-test/error"
    Then the debug page should name the exception "RuntimeException"

  Scenario: A live app has no debug toolbar
    Fails with: Expected the debug toolbar at the foot of /
    Given I am an anonymous user
    When I go to the homepage
    Then I should see the debug toolbar

  Scenario: The welcome page is not another page
    Fails with: Expected not to see the welcome page, but / shows it
    Given I am an anonymous user
    When I go to the homepage
    Then I should not see the welcome page

  @js-off
  Scenario: A viewer may not add
    Fails with: Expected access to /country/create, but it refused the page (HTTP 403)
    Given I am a logged in user with the "viewer" user
    Then I should have access to "/country/create"

  @js-off
  Scenario: A visitor is sent to the login form
    Fails with: Expected access to /country, but it sent the browser to the login form
    Given I am an anonymous user
    Then I should have access to "/country"

  @js-off
  Scenario: A table of access that is wrong
    Fails with: The access to /country/create differs for 2 of 3 rows
    Then the access to "/country/create" should be:
      | account       | access  |
      | visitor       | allowed |
      | viewer        | allowed |
      | administrator | allowed |

  @js-off
  Scenario: An access the table does not know
    Fails with: "sometimes" is not an access the table knows
    Then the access to "/country" should be:
      | account | access    |
      | viewer  | sometimes |

  Scenario: The list does not show another count
    Fails with: Expected the list to show 4 rows, but it shows 5
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then the list should show 4 rows

  Scenario: The list does not count other items
    Fails with: Expected the list to show items 1-5 of 99, but it says "Showing 1-5 of 12 items."
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then the list should show items 1-5 of 99

  Scenario: The list has no fourth page
    Fails with: Expected the list to have 4 pages, but it has 3
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then the list should have 4 pages

  Scenario: The first page has no previous page
    Fails with: The list has no link to the previous page: it is on page 1 of 3
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    And I go to the previous page of the list

  Scenario: A row that is not in the list
    Fails with: No row of the list holds "No such country of the list"
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then the list should have a row with "No such country of the list"

  Scenario: A row that is in the list
    Fails with: Expected no row of the list to hold "Japan"
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then the list should not have a row with "Japan"

  Scenario: A row has no such link
    Fails with: The "Japan" row of the list has no "Archive" link or button. It has: "View"
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    And I click "Archive" for the "Japan" row of the list

  Scenario: The list is not sorted before a heading is clicked
    Fails with: Expected the list sorted by "Name" in ascending order, but the heading marks no order
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then the list should be sorted by "Name" in ascending order

  Scenario: A sorted list is not in the other order
    Fails with: Expected the list sorted by "Name" in descending order, but the heading marks ascending order
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    And I sort the list by "Name"
    Then the list should be sorted by "Name" in descending order

  Scenario: A column that is not in the list
    Fails with: The list at /country has no column "Capital".
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    And I sort the list by "Capital"

  Scenario: A filter that matches rows does not show no results
    Fails with: Expected the list to show no results, but it shows 5 rows
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    And I filter the list by "Name" with "a"
    Then the list should show no results

  Scenario: A record's details hold their own values
    Fails with: Expected the "Name" of the record to be "Austria", but it is "Australia"
    Given I am a logged in user with the "viewer" user
    When I go to "/country/view?code=AU"
    Then the "Name" of the record should be "Austria"

  Scenario: A record's details have no such row
    Fails with: The details of the record have no "Capital"
    Given I am a logged in user with the "viewer" user
    When I go to "/country/view?code=AU"
    Then the "Capital" of the record should be "Canberra"

  Scenario: The browser's question is its own
    Fails with: The browser asked "Are you sure you want to delete this item?", not "Delete everything?"
    Given I am a logged in user with the "editor" user
    When I go to "/country"
    And I click "Delete" for the "Japan" row of the list
    Then I should be asked to confirm "Delete everything?"

  Scenario: A link that asks nothing
    Fails with: No question was asked: the last click acted at once
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    And I click "View" for the "Japan" row of the list
    Then I should be asked to confirm "Are you sure you want to delete this item?"

  Scenario: No flash message without an action
    Fails with: Expected the success message "Country added: Nowhere"
    Given I am a logged in user with the "viewer" user
    When I go to "/country"
    Then I should see the success message "Country added: Nowhere"

  Scenario: A page without a form has no security token
    Fails with: No form of the page carries a security token
    Given I am an anonymous user
    When I go to "/site/about"
    And the security token of the form expires

  @js-off
  Scenario: A form the app takes is not refused as forged
    Fails with: Expected the form to be refused as a forged request, but the app answered HTTP 200
    Given I am an anonymous user
    When I go to "/site/login"
    And I fill in "Your Username" with "nobody"
    And I fill in "Your Password" with "Not-the-password-1"
    And I click the "Login" button
    Then the form should be refused as a forged request

  Scenario: An account that is not in the registry
    Fails with: The user "nobody" is not in the users registry
    Given I am a logged in user with the "nobody" user

  Scenario: A session cookie to drop
    Fails with: The browser has no session cookie of
    Given I am an anonymous user
    When my session expires
