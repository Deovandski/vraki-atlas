# The badges in README.md

- **They say how many tests pass and how much of `src/` and `tools/` the tests run** (Deovandski, 2027-01-01: "get the pill badges on their repo"). The `badges` job in `.github/workflows/ci.yml` draws them again after each merge, with [Repo-Badges](https://github.com/Deovandski/Repo-Badges), which all of Deovandski's repositories share.
  - **The pictures are on the `badges` branch.** Never delete it, and never edit them by hand.
  - A file that no test touches counts as 0%. Which files count is in `ci.yml`, and the run's summary lists them, the ones that need tests first. `npm run test:report` measures the same here.
  - They only report: a low number stops nothing.
  - **Coverage is measured only after a merge** (Deovandski's yes of 2027-01-02), because it makes the tests take more than twice as long. A pull request runs the same tests without it.
  - **The Group badge names the Claude project that looks after the repository** (Deovandski, 2027-01-02: "which will show the project it operates under"). It is `group` in the same job.
