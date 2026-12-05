# AltFG-Schwellen: how we count

An Austrian project may take Kredite under the AltFG only while three limits hold (AltFG § 3 Abs 1, § 4 Abs 1–2): less than €250,000 per twelve months without an Infopaket, less than €2 million per twelve months in total, and at most €5 million outstanding over a seven-year observation period. The statute says what is measured ("emittierte Gesamtgegenwert", "aushaftende Betrag … entgegengenommenen Gelder") but not how to count an ongoing project whose Kredite are repaid and taken up again. We count as follows, and we chose the conservative reading where the law is unclear, with one deliberate exception (Kredite older than seven years). Sources and the full legal reasoning: [AT direct credits under AltFG](../research/at-altfg-direct-credit-compliance.md), sections 2.4 and Q2.

## The rules

- **Only Kredite in an Emission count.** A Kredit without an Emission is not part of an AltFG offer, so it does not count. The app warns about Kredite without an Emission in AltFG projects instead.
- **An Emission that is still open counts with its Höchstbetrag**, in every twelve-month window and in the seven-year total. A closed Emission counts with what it actually took in. This is the method of the 2018 Materialien (ErläutRV 187 BlgNR 26. GP 4–6, with worked examples). An Emission without an Angebotsende stays open, so its Höchstbetrag always counts; that is why the Höchstbetrag is required.
- **€250k and €2M: a Kredit counts with its Kreditbetrag on its signing date.** Repayments do not reduce the twelve-month total, and interest never counts. We use the signed amount rather than the Einzahlungen because it is known when the Kredit is entered, so the Kredit form can warn before the money arrives. A Kredit that is signed but never paid in is overcounted, which errs on the safe side.
- **€5M: what is still owed is the Kontostand, including credited interest.** The statute's "entgegengenommene Gelder" points to the Einlagenstand (interest was never taken in). We use the Kontostand, the conservative reading, which the app already computes. For SchloR this costs about €200,000 of headroom.
- **€5M: Kredite signed more than seven years ago are not counted.** The statute speaks of a "Betrachtungszeitraum von sieben Jahren" and does not say how older Kredite that are still running are treated. The conservative reading would count them; we read the window literally and leave them out. This is the one place where we did not pick the safe side.
- **Lenders from every country count.** AltFG § 3 Abs 1 Z 1 and Z 2 count what the issuer took in under the AltFG, with no reference to where the investor lives, and the KMG exemption the AltFG relies on counts EEA-wide. A separate offer the project makes in Germany under German law is not an AltFG Emission and does not count.

## Considered options

- **Count Einzahlungen instead of the Kreditbetrag.** Closer to "erzielte Einnahmen", but the count shifts over time and the app can only warn after the money has arrived.
- **Count the Einlagenstand for the €5M limit.** The better literal reading, rejected for the safer one; switching later is a change of one input.
- **Count every outstanding Kredit regardless of age.** Safer, rejected by the team as a literal reading of the seven-year window; revisit if a lawyer or the ministry says otherwise ([research note, section 7](../research/at-altfg-direct-credit-compliance.md#7-open-questions-for-a-lawyer-the-fma-or-the-ministry), question 2).

## Consequences

- The limits are a forecast: creating or editing an Emission, or entering a Kredit, is checked against the headroom left after all Emissionen in the window, so a project sees a breach before it happens.
- These are readings of unclear law, not settled rules. When a lawyer, the ministry or a court answers one of the open questions, change the rule here and in the threshold module together.
