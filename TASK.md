# QA Automation — homework: you, an AI agent, and a new feature

**You will work with an AI coding agent** (we assume Claude Code, see below). The agent
writes the code. We do not grade syntax, Playwright tricks or typing speed. We grade
**how you direct the agent and whether you can stand behind what it produces.** If a test
in your repo is wrong, it is your test, not the agent's.

After you hand it in, we meet, and you walk us through your decisions.

## Setup

**Work in your own private copy.** Don't push to `artosoft/qa-interview` and don't open
pull requests against it: other candidates use the same repo. Please don't use a GitHub
*fork* either. Forks of a public repo are always public, and your solution would be
visible to the next candidate.

```bash
git clone https://github.com/artosoft/qa-interview.git my-qa-homework && cd my-qa-homework
# create an empty PRIVATE repo on your GitHub/GitLab account, then:
git remote set-url origin <your-private-repo-url>
git push -u origin main

npm install && npx playwright install chromium
npm run dev       # http://localhost:3100
npm test
```

Then read, in this order: [README.md](README.md) (the domain and how the sandbox works)
and [SPEC.md](SPEC.md) (the feature you are testing).

`tests/` holds an older suite written by someone else. It is green, but that doesn't mean
it is good. You may use it, learn from it, or ignore it; it is not part of the task.

## The task

The warehouse team says the sprint described in `SPEC.md` is **ready for testing**. Your
job is to find out whether it is ready to release, using an agent to write the automated
tests.

### 1. Write the `CLAUDE.md` first: your main deliverable

Before you let the agent write any test, write a `CLAUDE.md` in the repo root. It
instructs any agent that works on this test suite, including a colleague's agent next
month. Think about what an agent will get wrong here if nobody tells it. What does it
need to know about this repo and this domain? What must it never do? How should it
report what it found?

You may let the agent help you draft it, but every line should be a decision you can
explain. Keep improving it as you work. When the agent does something you didn't want,
the fix usually belongs in `CLAUDE.md`, not only in the chat. We read its git history.

### 2. Have the agent build the tests for the sprint

Cover the spec with automated tests (API, UI, or both: your call, and explain it).
Prioritise by risk. Some tests will fail, and that is fine: a failing test that pins down
real broken behaviour is a good result. Three sharp tests beat fifteen shallow ones.

### 3. Write `DECISIONS.md`

Write it in your own words, not the agent's. Put it in whatever form you like, but answer
at least these:

- **CLAUDE.md:** the three or four rules that mattered most, and what went wrong (or would
  have) without them.
- **Where you overruled the agent:** concrete moments when it proposed or wrote something
  you rejected or changed, and why.
- **Trust:** how you know your passing tests would actually catch a bug, and your
  failing tests fail for the right reason.
- **The spec:** anything in `SPEC.md` you found unclear or contradictory. What you would
  ask the product owner, and what you assumed meanwhile.
- **Release call:** release or not? List the findings by severity, with one line each on
  the impact for the bakery.
- **Next:** what you would do with another day.

### 4. Include your agent session

Export the agent conversation(s) (`/export` in Claude Code) into `session/`. We don't
expect it to be tidy. It helps us talk about your decisions, so you don't need to recall
them from memory.

## Ground rules

- **Timebox: 2–3 hours.** Stop there and note what is left.
- **Don't change the application** (`server/`, `public/`). If the app is wrong, the test
  fails and you report it. If the agent changes the app, that counts against the result,
  unless you caught it and explain how.
- **Test stack:** Playwright with TypeScript is set up and is what our team uses. If you
  are much stronger in another stack (e.g. Python with pytest and Playwright), you may use
  it. Treat that as one of your decisions and explain it.
- **Agent:** Claude Code is what we use internally. If you prefer another agent, use it
  and name the instruction file accordingly (e.g. `AGENTS.md`), and tell us which one.
  Use your own access to the agent: we don't provide accounts or API keys. Any plan
  is fine; if you hit a usage limit, write down where you stopped.
- **Commit as you go**, with small commits. We are interested in the sequence: when
  `CLAUDE.md` changed and what triggered it.
- **Deliver** by giving us read access to your private repo (we'll tell you which GitHub
  account), or send a zip of the repo, including the `.git` folder so we can see your
  commits.

## The follow-up meeting (about 60 minutes)

We go through your `CLAUDE.md`, a few of your tests and your release call. We will ask
you to explain decisions, and we may ask you to change a rule in `CLAUDE.md` live and
predict what the agent will do differently.
