# Repository Guidelines

This workspace has no source files, build configuration, or Git history yet. Use the following defaults for initial contributions. Update this guide as the project takes shape.

## Project Structure

Keep project documentation and shared configuration at the root. When adding the first module, follow the chosen framework’s directory layout. If it has no preferred layout, use `src/` for source code, `tests/` for automated tests, and `assets/` for static resources. Create directories only when they have content.

## Build, Test, and Local Development

No build, test, or local run commands are configured. When introducing a toolchain, document prerequisites and the exact commands to install dependencies, run locally, build, and test in `README.md`. Verify each command from the project root in a clean checkout.

Once Git is initialized, run `git diff --cached --check` before committing to catch whitespace errors and conflict markers in staged changes.

## Coding Style and Naming

Use the language’s standard indentation and naming conventions. Commit any shared formatter or linter configuration alongside the code it applies to. For Markdown, use descriptive headings and backticks around commands and paths.

## Testing

Follow the test runner’s discovery rules. Mirror source module names in test filenames so contributors can locate related tests. Include a regression test for each bug fix. No coverage threshold is configured.

## Commits and Pull Requests

Use short, imperative commit subjects such as `Add local setup instructions`. In each pull request, explain the change, link relevant issues, and list the checks you ran. Include screenshots for visible interface changes.
