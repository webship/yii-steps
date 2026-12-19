@countries
Feature: The pages the code generator makes for a table
  The code generator of the framework makes the pages of the guide's country table: a list five to a page with a line
  that counts the rows, links in the headings that sort it and fields under them that filter it, a page for each
  country, forms to add and change one, and a "Delete" link that asks the browser's question first. What a scenario
  adds, it deletes; a country an earlier run left behind is deleted first.

  Background:
    Given I am a logged in user with the "administrator" user

  Scenario: The list is in pages and counts its rows
    When I go to "/country"
    Then I should see "Countries"
    And the list should show items 1-5 of 12
    And the list should have 3 pages
    And I should be on page 1 of the list
    And the list should show 5 rows
    When I go to the next page of the list
    Then I should be on page 2 of the list
    And the list should show items 6-10 of 12
    When I go to page 3 of the list
    Then the list should show 2 rows
    When I go to the previous page of the list
    Then I should be on page 2 of the list
    And the list should have a row with "United States"
    And the list should not have a row with "No such country of the list"

  Scenario: The headings sort the list
    When I go to "/country"
    And I sort the list by "Name"
    Then the list should be sorted by "Name" in ascending order
    When I sort the list by "Name"
    Then the list should be sorted by "Name" in descending order
    When I sort the list by "Population"
    Then the list should be sorted by "Population" in ascending order
    And the list should show items 1-5 of 12

  Scenario: The fields under the headings filter the list
    When I go to "/country"
    And I filter the list by "Name" with "an"
    Then the list should show items 1-4 of 4
    And the list should have 1 page
    And the list should have a row with "Germany"
    And the list should not have a row with "Brazil"
    When I filter the list by "Name" with "No such country"
    Then the list should show no results
    And I should see "No results found."
    When I filter the list by "Name" with ""
    Then the list should show items 1-5 of 12

  Scenario: A country has a page of its own
    When I go to "/country"
    And I click "View" for the "Australia" row of the list
    Then the "Code" of the record should be "AU"
    And the "Name" of the record should be "Australia"
    And the "Population" of the record should be "24016400"

  Scenario: The forms check the fields in the browser and on the server
    When I go to "/country/create"
    And I click the "Save" button
    Then the "Code" field should show the error "Code cannot be blank."
    And the "Name" field should show the error "Name cannot be blank."
    When I fill in "Population" with "many"
    And I click the "Save" button
    Then the "Population" field should show the error "Population must be an integer."
    When I fill in "Code" with "AU"
    And I fill in "Name" with "Webship test country"
    And I fill in "Population" with "1"
    And I click the "Save" button
    Then the "Code" field should show the error "has already been taken."
    And the "Name" field should not show an error
    When I go to "/country"
    Then the list should not have a row with "Webship test country"

  Scenario: A country is added, changed and deleted after the browser's question
    Given the list at "/country" has no row with "Webship test country"
    When I go to "/country"
    And I click "Create Country"
    And I fill in "Code" with "WT"
    And I fill in "Name" with "Webship test country"
    And I fill in "Population" with "1000"
    And I click the "Save" button
    Then I should see the success message "Country added: Webship test country"
    And the "Name" of the record should be "Webship test country"
    When I go to "/country"
    And I click "Update" for the "Webship test country" row of the list
    And I fill in "Name" with "Webship test country (changed)"
    And I click the "Save" button
    Then I should see the success message "Country saved: Webship test country (changed)"
    When I go to "/country"
    And I click "Delete" for the "Webship test country (changed)" row of the list
    Then I should be asked to confirm "Are you sure you want to delete this item?"
    When I cancel the deletion
    Then the list should have a row with "Webship test country (changed)"
    When I click "Delete" for the "Webship test country (changed)" row of the list
    And I confirm the deletion
    Then I should see the success message "Country deleted: Webship test country (changed)"
    And the list should not have a row with "Webship test country"
