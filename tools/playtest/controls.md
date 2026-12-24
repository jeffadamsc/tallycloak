# At the table

Run the client for your own seat. Enter one line at a time. A dot on a line by itself ends each response. When several controls stay in place you can issue several actions on one line separated by `;;`. Use `pass` for the password manager. Bracketed numbers identify controls on the current page. A trailing exclamation mark means a disabled control.

```text
rules How do initiative ties work?    look up local rules with citations
rules --legacy QUESTION   search legacy rules only
look                     show visible page text/controls
look 60                  page text starting at line 60
look damage|attack       filter page by regex incl adjacent lines
click 4                  click visible control #4 (create account from initial screen)
fill 1 DriftUser         fill text field #1 (pick unique username)
pass 2                   fill the password field via private password manager
fill 1 MyName;; pass 2;; click 3
opts 15 [filter]         see options in select 15, optional regex
select 15 Fighter        choose by label or unique substring
select 15 3              choose by option index (zero-based)
key Escape               press a key
scroll 600               scroll down, negative up
reload                   refresh whole page
shot                     capture screen, return text
say Hi there             send to table chat (no secrets, no QA notes)
invite                   GM only AFTER clicking Copy link, shares link to chat
join                     player only, follows shared link after GM sends it
chat                     see full table chat
wait 15                  wait up to 15 seconds for new chat (then check again)
note UX ...              record PRIVATE observation linked to current screen step
log ...                  record PRIVATE play event, e.g. choices, rolls, consequences

```
