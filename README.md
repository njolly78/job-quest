# Job Quest

Job Quest turns your job search into a 16-bit fantasy side scroller. You apply for real jobs, and every real step you log (an application, a reply, an interview, an offer, even a rejection) adds a new level to your world map. Playing never replaces applying: the map ends at a locked gate until you send an application.

It also has a job search tool built in. Claude finds real, open US job postings that match your hero sheet, ranks them, tailors your resume to a posting, and writes cover letters. You save the results as Word (.docx) files.

---

## 1. Install

1. Double-click **Job Quest Setup 0.1.0.exe**.
2. Windows may show a blue box that says **"Windows protected your PC"**. This happens because the installer isn't signed with a paid certificate. It's expected.
   - Click **More info**.
   - Click **Run anyway**.
3. Pick where to install it (the default is fine) and finish the installer.
4. Start Job Quest from the desktop shortcut or the Start menu.

You only see the SmartScreen warning the first time.

## 2. Create your hero

1. Pick one of the three save slots and click **New hero**.
2. Give your hero a name and choose a class (Knight, Ranger, Rogue, Wizard or Monk). Each class plays differently.
3. Fill in **What jobs are you hunting?**: the roles you want, your level, location, remote/hybrid/on-site, skills, minimum salary, and anything to avoid. Claude uses these settings to search. You can change them any time with **Edit hero sheet**.

To change hero or save later, click **Main menu** in the top right. It saves first, then shows the save slots.

## 3. Add your Claude API key (for job search, resume and cover letters)

The search and writing tools run on your own Anthropic API account (the Claude Console, which is separate from the claude.ai chat site). You pay Anthropic directly for what you use (pay-as-you-go). If you have a Claude Max, Ultra or Team plan, check claude.ai: those plans include monthly API credits you may be able to claim for your Console account.

1. Go to **https://console.anthropic.com** and sign in or create an account.
2. Open **Billing** and add some credit. $5 lasts a long time (see costs below).
3. Open **API keys**, click **Create key**, give it a name like "Job Quest", and copy it. It starts with `sk-ant-`.
4. In Job Quest, open **Settings**, paste the key under **Claude API key**, and click **Save key**. The game tests it right away.

Your key is encrypted with your Windows login and stored on this PC only (in `%APPDATA%\Job Quest\secrets.bin`). It is never written into save files, exports, or logs. To remove it, click **Remove key** in Settings. You can also delete or revoke the key at console.anthropic.com at any time.

### What it costs (estimates)

| Model | Price | A job scout | A tailored resume | A cover letter |
|---|---|---|---|---|
| Claude Sonnet 5.5 (default) | $2 / $10 per million input / output tokens | about $0.05–0.20 | about $0.02–0.08 | about $0.01–0.05 |
| Claude Opus 5.5 (higher quality) | $4 / $20 per million input / output tokens | about $0.10–0.40 | about $0.04–0.16 | about $0.02–0.10 |

Each scout also runs up to 6 web searches at $10 per 1,000 searches (about $0.01 each). These numbers are estimates: the real cost depends on how long the pages and answers are. Your exact usage is shown at console.anthropic.com. You can switch models in Settings.

### What is sent to Anthropic

- **Job scouting:** only your search settings (roles, level, location, work style, skills, salary, things to avoid). Never your hero name or your resume.
- **Resume Forge:** your resume text and the posting you picked, only when you click **Tailor resume** or **Write cover letter**.

## 4. How to play the job search

1. **Job Board.** Click **Scout with Claude** to find real postings, ranked by how well they match you. Click **Open posting** to check it is still open, then **Accept quest** for the ones worth applying to. You can also add postings you found yourself.
2. **Apply for real.** Then open **Quests** and click **I applied**. That gives you XP, maybe a relic, and a new level on your world map.
3. **Keep logging real steps** on each quest as they happen:
   - **Heard back** opens a haunted level with a hidden Ghosting Ghost to hunt.
   - **Got an interview** opens a boss keep. Each new round brings a tougher boss.
   - **Got an offer** raises a golden castle.
   - **Rejected** opens a forge, where the rejection becomes armour (a forged relic). Every "no" makes your hero stronger.
   - Logged something by mistake? Click **Undo** on the message that pops up.
4. **Deeds.** Log the small stuff too: reaching out to someone, following up, interview prep, tailoring a resume. Deeds earn XP, can drop relics, and keep your daily streak going.
5. **Play.** Click the game, pick a level on the world map and press Enter, or click **Play** next to a level in **Quests**. Clearing a level for the first time gives bonus XP and a relic roll, shown on the Level Complete screen. Each level has a small challenge (no damage, collect every coin, or beat the par time) for a bonus relic and a star. Replaying a level is just for fun. To leave a level, press Esc and choose **Return to map**.
   - **If you fall** (no hearts left), pick **Try again from the last flag**, **Use Angel Feather** or **Return to map**. An Angel Feather (sold by some merchants at rest stops) brings you back right where you fell with full hearts, and a boss keeps the damage you did. You can use one feather per level.
6. **Bounties.** Set a real reward, like "a $5 coffee card for every interview". You can name a friend as the sponsor. When you earn it, click **Claim reward**, then **Copy claim message** and send it to your sponsor. Click **Mark delivered** when you get it.
7. **Resume Forge.** Load your resume (.docx or .pdf), choose a quest, optionally paste the job description, and click **Tailor resume** or **Write cover letter**. Claude only rephrases and reorders what's in your resume; it never invents experience. Read the draft, then click **Save as .docx**.

## 5. Controls

| Action | Keys |
|---|---|
| Move | ← → or A D |
| Up / down (aiming, using) | ↑ ↓ or W S |
| Jump | Z or Space |
| Duck (shots at head height pass over you) | hold ↓ on the ground |
| Drop down through a platform | ↓ + Jump |
| Attack | X or J |
| Attack upward / downward | hold ↑, or ↓ in mid-air, then X (the down attack bounces off foes) |
| Special move (also your dodge) | C or K |
| Use a hotbar item | 1, 2, 3, 4 |
| Shield charge (knight) | Hold C, then X |
| Charged attack | Hold X until the hero glows gold, then let go (held 2 s, it goes off by itself): the knight's long stab, the ranger's stagger arrow, the rogue's dagger throw, the wizard's meteor (hold ↑ too to aim the arrow, throw or fireball up). The monk's is a counter stance: while it glows, the next hit does no damage and the monk strikes back; let go unhit for a palm strike |
| Throw the dagger (rogue) | Hold X, then let go (hold ↑ too to throw it up) |
| Dash through enemies (rogue) | C |
| Change your hero's class (on the World Map) | C, or click "C HERO" |
| Talk / use (signs, anvil) | ↑ or E |
| Choose a level on the world map | ← → (↑ ↓ where the path turns) |
| Enter a level | Enter, Z, X or Space |
| Back to the world map | Esc, then Q or Backspace |
| Death screen | ↑ ↓ choose, X or Enter confirm, Q map |
| Pause menu | Esc |
| Mute | M |
| Full screen | F11 |
| Save now | Ctrl+S |

Click the game picture to give it the keyboard. Typing in the side panels never moves your hero.

Every class has a way to dodge damage: the knight raises a shield (it breaks after 3 blocks in 3 seconds), the ranger backflips while firing a volley, the rogue's double jump is a shadow flip (it dodges once a second), the wizard rides the wind up for a second jump and blinks, and the monk's dash kick can't be hit.

## 6. Saves and backups

- Your progress saves automatically after every milestone, deed, level clear, bounty change and settings change. You can also click **Save** at the top right at any time.
- Saves are stored on this PC in `%APPDATA%\Job Quest\saves\` (`slot1.json`, `slot2.json`, `slot3.json`). Paste `%APPDATA%\Job Quest` into the File Explorer address bar to open it, or click **Open saves folder** in Settings.
- Each slot keeps its 5 newest backups in `%APPDATA%\Job Quest\saves\backups\`. A backup is made when you start playing and then every 10 minutes. To go back to one, open **Settings → Saves → Backups** and click **Restore**. Your current progress is backed up first, so restoring can be undone.
- To move a save to another PC, use **Export save…** and **Import save…** in Settings.
- Uninstalling Job Quest keeps your saves. Delete the `%APPDATA%\Job Quest` folder yourself if you want them gone.

## 7. Troubleshooting

- **"Your API key was not accepted"**: the key was mistyped, deleted, or revoked. Create a new key at console.anthropic.com and paste it in Settings.
- **"Your Anthropic account is out of credit"**: add credit under Billing at console.anthropic.com.
- **"Spend limit" or "too many requests"**: wait a minute and try again, or raise your limit in the Console.
- **"Couldn't reach Anthropic"**: check your internet connection.
- **A scout found nothing new**: broaden your hero sheet (more roles, a wider location, or "any" work style).
- **The resume text looks garbled**: scanned PDFs (pictures of text) can't be read. Save your resume as .docx and load that, or fix the text in the box in the Resume Forge.
