@forgery
Feature: Forms protected from forged requests
  Every form of the app carries a security token (the hidden "_csrf" field, checked against a cookie of the app). A form
  whose token is out of date, or a form another site sends, is refused with HTTP 400 and does nothing.

  @js-off
  Scenario: A form with an out-of-date token is refused and adds nothing
    Given I am a logged in user with the "editor" user
    When I go to "/country/create"
    And I fill in "Code" with "WF"
    And I fill in "Name" with "Webship test forged country"
    And the security token of the form expires
    And I click the "Save" button
    Then the form should be refused as a forged request
    And I should see the 400 error page
    And I should see "Unable to verify your data submission."
    When I go to "/country"
    Then the list should not have a row with "Webship test forged country"

  @js-off
  Scenario: A login form sent by another site is refused
    When a page of another site sends the login form of "administrator" to "/site/login"
    Then the login form should be refused as a forged request
    And I should not be logged in
