# Test rules

Rules every test in this repo follows. The test author reads this before writing any test and adds a line here when a ticket sets a rule that later tests must keep. Keep each rule to one line, with the ticket that set it.

- End-to-end tests check the app as a person uses it. They never run the project's own commands (lint, typecheck, unit tests, build, another Playwright run); CI does that. Check configuration by reading the files instead.
- No single end-to-end test takes longer than 30 seconds. One that does belongs in a different check.
