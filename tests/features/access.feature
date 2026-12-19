@access
Feature: Roles and permissions
  The pages of the country list need a session: the access control filter sends a visitor to the login form. A viewer
  may read the list and a country's page, an editor may also add and change countries, an administrator may also
  delete them. The app refuses the rest with HTTP 403.

  @js-off
  Scenario: Who may open the list and its forms
    Then the access to "/country" should be:
      | account       | access  |
      | visitor       | login   |
      | viewer        | allowed |
      | editor        | allowed |
      | administrator | allowed |
    And the access to "/country/create" should be:
      | account       | access  |
      | visitor       | login   |
      | viewer        | denied  |
      | editor        | allowed |
      | administrator | allowed |
    And the access to "/country/update?code=AU" should be:
      | account       | access  |
      | visitor       | login   |
      | viewer        | denied  |
      | editor        | allowed |
      | administrator | allowed |

  @js-off
  Scenario: A viewer may read the list but not add to it
    Given I am a logged in user with the "viewer" user
    Then I should have access to "/country"
    And I should have access to "/country/view?code=JP"
    But I should not have access to "/country/create"
    And I should see the 403 error page
    And I should see "You are not allowed to perform this action."

  @js-off
  Scenario: Only an administrator may delete, and only with a form sent with POST
    Given I am a logged in user with the "editor" user
    When I go to "/country"
    And I click "Delete" for the "Japan" row of the list
    Then I should be asked to confirm "Are you sure you want to delete this item?"
    When I confirm the deletion
    Then I should see the 403 error page
    When I go to "/country"
    Then the list should have a row with "Japan"
