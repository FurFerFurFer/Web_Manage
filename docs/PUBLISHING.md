# Publishing Track

Track goes live when `master` is pushed to GitHub. The user's iPad and iPhone show only the live site. Anyone can open it.

**The user's OK · 26 December 2026.** Claude asked: “May Claude and Codex commit and push the Track website once its checks pass, without asking?” The user: “Yes”. It counts for both assistants, in every chat, until the user changes it. Before that they typed it each time, like “if done then commit and push” (27 November 2026).

## Publish without asking when all of this is true

- **It's finished.** The user asked for it, and isn't still choosing between drafts.
- **Its checks passed** on exactly what goes out: `AGENTS.md`, steps 6 to 8. A check that couldn't run hasn't passed. The gaps no run here can close, like a real iPad, don't stop you, but name them. For documentation alone, check the text and its links.
- **Nothing in it is on the next list.**

## Ask right before publishing

- **`World/`.** Anything in it.
- **Saved study data.** A change to how it's stored, loaded, moved, merged, imported, exported or deleted. A feature that saves something new counts too. [Test going back](#test-going-back) before you ask, and say how it went.
- **Sign-in and the cloud.** Firebase, `firestore.rules` and sync.
- **Another chat's work.** Its files, its lines in a file you share, or its commit waiting on `master`. If it's finished and only waiting to go online, bring it up right away. The sub-goal feature sat here for 11 days because every chat left it for another.
- **A push GitHub refuses.** Never force it.

Finish and check everything first. Then say in a line or two what the user gets, what was tested, what could go wrong, and your pick. No list of choices, no page. On 26 December 2026 Claude made a whole page for an obvious yes. The user: “don't frame it like I have to choose an important decision”.

## Steps

1. **See whose work is here.** Run `git status --short`, `git diff` and `git log --oneline origin/master..HEAD`. Other chats often leave unfinished work in this folder.
2. **Test what goes out.** If someone else's unfinished change touches the site or its tests, use [a copy with only your change](#a-copy-with-only-your-change). Unfinished work that's only in `World/` or in documentation doesn't affect the test.
3. **Stage by name:** `git add <file>`. Never `git add -A`, `git add .` or `git commit -a`. Then read all of `git diff --cached`. Every line must be yours.
4. **Commit right after that,** before another chat stages something. Say what changes for the user, like `fix(import): preserve calendar notes during slot restore`.
5. **Push:** `git push origin master`. If the app's own safety check stops the commit or the push, leave it there. Don't look for a way around it. Tell the user what's ready and what's waiting for their click.
6. **Open the [live site](https://furferfurfer.github.io/Web_Manage/)** after a minute or two. Check that your change is there and that the pages aren't blank.
7. **Tell the user** what's new, the link, what to try on the iPad, and what wasn't checked.

## A copy with only your change

```bash
C=$(mktemp -d)
git archive HEAD -- . ':(exclude)World' | tar -x -C "$C"
```

1. Copy in each file that only you changed. In a file you share with another chat, make your own change again, on the live version that's in the copy. Don't cut it out of a diff, because lines next to each other stay glued together.
2. Test it: `cd "$C" && TRACK_TEST_ROOT="$C" node tests/run.js`.
3. Back in this folder, stage exactly what you tested. The other chat's lines stay where they are.

```bash
f=path/to/file
git update-index --add --cacheinfo "100644,$(git hash-object -w "$C/$f"),$f"
```

Go on from `git diff --cached` in step 3 above. If a wrong file is staged, put its live version back in line with `git update-index --cacheinfo "100644,$(git rev-parse "HEAD:$f"),$f"`.

## Test going back

If something goes wrong, the last good version goes back up. So it must still open what the new one saved.

1. Make [a copy](#a-copy-with-only-your-change) of the live version, and one with your change.
2. Use the new feature in the changed copy, with made-up data. Keep the `track_db` it saves.
3. Open that data in the live copy, on every page that reads it. `tests/lib/cdp.js` and `tests/lib/server.js` can do this.
4. Compare the data before and after. Nothing may be lost, and no page may show an error. Empty fields are fine if the live version always fills them in.

## If the live site breaks

Put the last good version back first, then tell the user. `git revert` refuses when another chat has unfinished work in the same file. This works beside it, once for each file in your commit:

```bash
git update-index --add --cacheinfo "100644,$(git rev-parse "HEAD~1:$f"),$f"   # HEAD is your commit
git update-index --force-remove "$f"                                          # instead, for a file your commit added
```

Commit it as `revert: …`, push it, and look at the live site again.
