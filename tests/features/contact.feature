@contact
Feature: A form checked in the browser and by the app
  The contact form of the application template checks its fields in the browser before it sends anything, and checks
  the verification code again on the server. A form it takes leaves a flash message on the next page. The test app
  fixes the verification code to "testme", as the template's own tests do, and keeps the message as a file: no mail is
  sent.

  Background:
    Given I am an anonymous user
    And I go to "/site/contact"

  Scenario: Empty fields are refused under each field
    When I click the "Submit" button
    Then the "Your Name" field should show the error "Name cannot be blank."
    And the "Your Email" field should show the error "Email cannot be blank."
    And the "Subject" field should show the error "Subject cannot be blank."
    And the "Message" field should show the error "Body cannot be blank."
    When I fill in "Your Name" with "Webship test"
    And I fill in "Your Email" with "not an address"
    And I click the "Submit" button
    Then the "Your Name" field should not show an error
    And the "Your Email" field should show the error "Email is not a valid email address."

  Scenario: A wrong verification code is refused
    When I fill in "Your Name" with "Webship test"
    And I fill in "Your Email" with "webship-test@example.com"
    And I fill in "Subject" with "Webship test message"
    And I fill in "Message" with "A message of the Webship test suite."
    And I fill in "Verification code" with "wrong"
    And I click the "Submit" button
    Then the "Verification code" field should show the error "The verification code is incorrect."
    And I should not see any success message

  Scenario: A form the app takes leaves a flash message
    When I fill in "Your Name" with "Webship test"
    And I fill in "Your Email" with "webship-test@example.com"
    And I fill in "Subject" with "Webship test message"
    And I fill in "Message" with "A message of the Webship test suite."
    And I fill in "Verification code" with "testme"
    And I click the "Submit" button
    Then I should see the success message "Thank you for contacting us. We will respond to you as soon as possible."
