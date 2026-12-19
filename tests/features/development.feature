@development
Feature: The debug page and the debug toolbar of development mode
  An app in development mode answers an error with the debug page (the exception, its message and the call stack), and
  every page carries the debug toolbar. This lane runs only with the app in development mode (YII_DEBUG true and
  YII_ENV "dev" in web/index.php); the default run leaves it out.

  @js-off
  Scenario: An error shows the debug page in development mode
    Given I am an anonymous user
    When I go to "/webship-test/error"
    Then the response status code should be 500
    And the page should show debug information
    And the debug page should name the exception "RuntimeException"
    And the debug page should name the exception "fails on purpose"

  Scenario: Every page carries the debug toolbar
    Given I am an anonymous user
    When I go to the homepage
    Then I should see the debug toolbar
    When I go to "/site/about"
    Then I should see the debug toolbar
