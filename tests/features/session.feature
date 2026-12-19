@session
Feature: The session
  The login form of the application template signs an account in with its user name and its password, and refuses
  anything else with an error under the password field. The navigation bar names the signed-in account on its
  "Logout" link. A session that ends asks for a login again, unless the account asked to be remembered.

  Scenario: An editor logs in and out
    Given I am an anonymous user
    When I log in as "editor" with the login form
    Then I should be logged in
    And I should be logged in as "editor"
    When I log out
    Then I should not be logged in
    And I should see the login form

  @js-off
  Scenario: A wrong password is refused under the password field
    When I log in with the username "viewer" and the password "Not-the-password-1"
    Then I should see the login form
    And the "Your Password" field should show the error "Incorrect username or password."
    And the "Your Username" field should hold the username of "viewer"
    And I should not be logged in

  Scenario: The form checks its fields before it sends anything
    Given I am an anonymous user
    When I go to "/site/login"
    And I click the "Login" button
    Then the "Your Username" field should show the error "Username cannot be blank."
    And the "Your Password" field should show the error "Password cannot be blank."
    When I fill in "Your Username" with the username of "viewer"
    And I fill in "Your Password" with the password of "viewer"
    And I click the "Login" button
    Then I should be logged in as "viewer"

  Scenario: A session that ends asks for a login again
    Given I am an anonymous user
    When I log in as "viewer" with the login form
    And my session expires
    And I go to "/country"
    Then I should see the login form
    And I should not be logged in

  Scenario: An account that asked to be remembered stays signed in after its session ends
    Given I am an anonymous user
    When I log in as "editor" with the login form and ask to be remembered
    And my session expires
    And I go to "/country"
    Then I should see "Countries"
    And I should be logged in as "editor"
    When I log out
    Then I should not be logged in

  Scenario: A signed-in account is taken over by the next scenario
    Given I am a logged in user with the "administrator" user
    Then I should be logged in as "administrator"
    When I go to "/country"
    Then I should see "Countries"
