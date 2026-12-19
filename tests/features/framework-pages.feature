@framework-pages
Feature: The pages of the framework
  A new app made from the application template answers its home address with the welcome page. An address it does not
  know answers the 404 error page, and an error answers the 500 error page, with no debug information and no debug
  toolbar while the app runs in production mode.

  Scenario: The home address shows the welcome page
    Given I am an anonymous user
    When I go to the homepage
    Then I should see the welcome page
    And the response status code should be 200
    And I should not see the debug toolbar

  @js-off
  Scenario: An unknown address shows the 404 error page
    Given I am an anonymous user
    When I go to "/no-such-page-of-the-app"
    Then I should see the 404 error page
    And I should see "Page not found."
    And I should not see the welcome page
    And the page should not show debug information

  @js-off
  Scenario: An error shows the 500 error page and no debug information
    Given I am an anonymous user
    When I go to "/webship-test/error"
    Then I should see the 500 error page
    And I should see "An internal server error occurred."
    And the page should not show debug information
    And I should not see the debug toolbar

