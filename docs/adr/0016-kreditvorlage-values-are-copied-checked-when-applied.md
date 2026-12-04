# Kreditvorlage values are copied and checked only when applied

A Kreditvorlage is a preset, not a product a Kredit stays bound to. When a manager applies one, its set values are copied into the Kredit, which keeps its own terms because they are what the Kreditvertrag says. The Kredit stores the Kreditvorlage it came from (`Loan.loanTemplateId`). That link is a record of where the Kredit came from, not a binding: changing a Kreditvorlage never changes existing Kredite, and deleting one clears the link. The server checks the Kreditvorlage's rules (locked values, Kreditbetrag and interest rate ranges) only when a Kredit is created or its Kreditvorlage is changed. Later edits are not checked again.

We rejected binding Kredite to their Kreditvorlage. A template change would then silently rewrite signed terms, or block every edit of Kredite that no longer fit. We also rejected re-checking the rules on every edit: after a template change, editing an unrelated field such as the contract status would fail.

## Consequences

- When the edit form opens a Kredit that no longer fits its current Kreditvorlage, it locks and overwrites nothing. It shows "Weicht von der aktuellen Kreditvorlage ab", and saving keeps both the link and the Kredit's own values.
- Kredite created before the link existed have none and show as "Individuell". No backfill matches them to a Kreditvorlage, because a match by values would be a guess.
- In projects with VermAnlG compliance, the interest rate range and the Anlageart rule both apply, with neither taking precedence.
