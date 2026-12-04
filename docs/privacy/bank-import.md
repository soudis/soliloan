# Data protection: bank import via GoCardless

**Status:** draft, **needs legal review** before it is relied on or handed to projects.
**Date:** 2026-12-03 · **Ticket:** [#209](https://github.com/soudis/soliloan/issues/209)
**Decisions:** [ADR 0015](../adr/0015-bankimport-keeps-bank-data-briefly-not-encrypted.md)
**Scope:** linking a project's bank account (Bankanbindung) and importing booked transactions as Zahlungen (Bankimport), as it works after the PR for #209. Code: `src/lib/gocardless/`, `src/actions/gocardless/`, `src/app/api/gocardless/callback/route.ts`, the `Bank*` models in `prisma/schema.prisma`.

## Summary

1. The project is the Verantwortlicher for the bank data in Soliloan; the operator of direktkredit.app processes it as Auftragsverarbeiter under the existing AVV.
2. GoCardless SAS (Paris, licensed AISP under PSD2, supervised by the ACPR) reads the account under its own contract with the account holder and is, in our reading, an **independent controller, not a sub-processor** (needs legal review).
3. Soliloan asks only for account details and transactions (no balances), at most 90 days back, and keeps staged transactions for at most 30 days after the last change; the Zahlung that is created keeps only date, amount, type and Kredit.
4. Third-party data in the transactions (tenants, suppliers) rests on Art. 6(1)(f) GDPR, kept small by short retention and manager-only access.
5. Our screening finds no mandatory DSFA. The open work is organisational: the AVV text, the Verarbeitungsverzeichnis, the projects' privacy notices, and the gaps between the GoCardless terms and the AVV.

## Roles

| Party | Role | Basis |
|---|---|---|
| Project (Verein / Hausprojekt) | **Verantwortlicher** for lender and transaction data in Soliloan | Decides to link the account and which Zahlungen to book. EDPB 07/2020 para. 27: an entity processing data "as part of its interactions with its own employees, customers or members" generally acts as controller. |
| Operator of direktkredit.app | **Auftragsverarbeiter** of each project (signed AVV per project) | Processes only on the project's instructions. It is also the GoCardless contract partner ("Merchant"); see the conflict below. |
| GoCardless SAS, 7 rue de Madrid, Paris | **Independent controller** for the account information service (our conclusion, **needs legal review**) | See below. |
| Bank (ASPSP) | Independent controller | Account holder's bank, outside our influence. |

The account holder is the project, which is usually a legal person. Its own account data is not personal data (Recital 14 GDPR). Personal data enters through **counterparties** (Kreditgeber\*innen, tenants, suppliers, i.e. "silent parties") and the **manager** who authenticates at the bank.

### Is GoCardless a controller or a (sub-)processor?

Evidence:

- **Merchant Terms, cl. 2.1** (25 Feb 2025): "the Service Provider and Merchant shall be considered as separate data controllers [...]. Once the Account Information is transferred to the Merchant, the Merchant acts as an independent data controller."
- **End User Terms (EU), cl. 2.1, 4.2, 5.2**: GoCardless provides the service directly to the end user, who gives "explicit consent" for access and for sharing with the Merchant. GoCardless SAS is "authorised and regulated by the Autorité de Contrôle Prudentiel et de Résolution". Cl. 4.1 lets GoCardless use account information for fraud prevention, analytics and product development, which are its own purposes.
- **PSD2 Art. 67(2)(f)** (via EDPB 06/2020, sect. 2): AISPs "shall not use, access or store any data for purposes other than for performing the account information service explicitly requested by the payment service user". The AISP's processing and its duties are set by its licence and by law.
- **EDPB 07/2020** para. 24 (control stemming from legal provisions) and the example "Bank payments" (after para. 40). There, a bank that "decides independently [...] on which data that have to be processed to provide the service, for how long the data must be stored" is a controller, and the transfer to it is "a disclosure of information between two controllers".
- **EDPB 06/2020**, sect. 2: payment service providers "could be a controller or processor" depending on circumstances. It does not answer the question in general.

**Conclusion (needs legal review):** GoCardless SAS is an **independent controller** for retrieving and holding the account information. It has its own contract with the account holder, its own regulatory duties and its own purposes (cl. 4.1), and the operator cannot instruct it the way Art. 28 requires. It is therefore **not** an Unterauftragsverarbeiter of the operator and does not belong on the AVV sub-processor list. It must be named as a separate recipient/source of data.

**Conflict to resolve:** Merchant Terms cl. 2.1 also calls the *Merchant* (the operator) an independent controller once the data has been transferred. That contradicts the AVV, under which the operator processes the data for the project. GDPR roles follow the actual activities, not contract labels (EDPB 07/2020 para. 26). The operator uses the data only to stage rows for the project's managers and does not use it for its own purposes. On these facts the operator remains Auftragsverarbeiter. The AVV should say this explicitly. Legal review should decide whether that is enough or whether GoCardless's confirmation is needed.

## Data inventory

| Data | Source | Where stored | Retention | Who sees it |
|---|---|---|---|---|
| Bank connection: institution id/name/logo, requisition id, agreement id, account ids, status, access expiry, `reference` | GoCardless API | `BankConnection` | Until the project unlinks it (or the project is deleted) | Managers/admins of the project |
| Account owner name and IBAN (account picker) | GoCardless `/accounts/{id}/details/` | **Not stored**; fetched for display on the import page | n/a | Managers/admins |
| Staged transaction: bank transaction id, booking date, value date, amount, currency, counterparty name, counterparty IBAN, remittance text | GoCardless `/accounts/{id}/transactions/` | `BankImportRow` (in a `BankImportBatch`) | Deleted on finalize, on discard, on unlink, or by the daily job after 30 days without changes | Managers/admins |
| Suggested and selected Kreditgeber\*in / Kredit / type per row | Soliloan matching, manager input | `BankImportRow` | Same as the row | Managers/admins |
| Full GoCardless transaction JSON (`raw`) | — | **No longer stored nor sent to the browser** | — | — |
| Imported Zahlung: date, amount, type, Kredit | Finalized row | `Transaction` | The project's normal retention for Zahlungen (bookkeeping law) | Managers/admins; the Kreditgeber\*in sees their own Zahlungen |
| Dedup marker: connection id, bank transaction id, link to the Zahlung or `null` (discarded) | Finalize / discard / 30-day job | `ImportedBankTransaction` | Until unlink | Not shown in the UI |
| Audit entry: action (connect, unlink, load, discard, finalize), institution, status, row counts, user, time | Soliloan | `Change` (logbook) | Like other logbook entries | Managers/admins |
| Error log: GoCardless HTTP status and error code | GoCardless API errors | Container stdout | Host log rotation (not defined, see to-dos) | Operator |
| GoCardless's own copy (account info, transactions, end-user consent, IP, device) | Bank / manager's browser | GoCardless | GoCardless's privacy notice (no period published) | GoCardless |

## Legal basis

- **Kreditgeber\*innen, for their own Zahlungen:** Art. 6(1)(b) GDPR (performing the Kredit contract: recording Einzahlungen and Rückzahlungen) and Art. 6(1)(c) (bookkeeping duties of the project). The bank feed is another way to record the same facts.
- **Silent parties (tenants, suppliers, other payers or payees):** Art. 6(1)(f). The legitimate interest is the project's correct and efficient bookkeeping, including manually assigning rows that automatic matching misses. That is why non-lender rows are staged in full (decision 7). In the balancing test, the project already holds the same data in its bank statements, and Soliloan adds a second copy for at most 30 days that only managers can see. The data is not used for any other purpose. EDPB 06/2020 sect. 4.2 accepts Art. 6(1)(f) for silent party data where "effective and appropriate measures" protect their interests. Sect. 4.3 rules out consent ("legally not feasible") and any further purpose.
- **Art. 9 risk:** remittance texts can reveal special categories, such as a union fee or a social-benefit payer (EDPB 06/2020 sect. 5.1: "even single transactions can contain special categories"). There is no Art. 9(2) ground for this purpose. The mitigation is the one EDPB 06/2020 sect. 5.5 points to: limit what is processed. Here that means minimal fields, 30-day retention, manager-only access and no profiling. **Needs legal review.**
- **GoCardless** relies on its own basis toward the account holder (explicit consent, End User Terms cl. 4.2). That is GoCardless's responsibility, not the project's.
- No consent checkbox in Soliloan (decision 11): consent would be the wrong basis for silent parties, and for the project's own account the decision to link is the project's.

## Retention and deletion

- **Fetch window:** the end-user agreement limits history to 90 days (`max_historical_days`; the GoCardless API allows 1–730, default 90). Access lasts as long as the bank allows (`access_valid_for_days` = the institution's `max_access_valid_for_days`). Expired or suspended connections show "Bank neu verbinden".
- **Staged rows:** deleted when finalized (each finalized row becomes a minimal Zahlung), when the manager discards the batch, when the project unlinks, or by the **daily job** once untouched for 30 days. Discarded rows leave a dedup marker so they are not fetched again. The import page warns about the 30-day limit.
- **Unlink:** deletes the GoCardless requisition, which per the GoCardless API also deletes its end-user agreement ("Delete requisition and its end user agreement", OpenAPI spec). If GoCardless refuses, the action fails visibly and nothing is deleted locally. A 404 counts as already gone. Then `BankConnection`, its batches, rows and dedup markers are deleted (cascade).
- **GoCardless's copy:** governed by GoCardless's own retention. Ending the service on GoCardless's side: End User Terms cl. 11.1 (email to bank-account-data-support@gocardless.com, done within 30 days).
- **Zahlungen** created by the import follow the project's normal retention for bookkeeping records.

## Technical and organisational measures (TOM) in the app

1. **Minimal agreement per connection:** `access_scope` = `details` + `transactions` (no `balances`), `max_historical_days` ≤ 90, `access_valid_for_days` = the bank's maximum (`src/lib/gocardless/bank-connection-rules.ts`).
2. **Expiry handling:** expired/suspended connections are detected and shown with "Bank neu verbinden"; no silent use of stale access.
3. **Callback bound to the project:** `/api/gocardless/callback` changes nothing unless a logged-in manager/admin of the connection's project calls it.
4. **Field minimisation:** the raw GoCardless JSON is neither stored nor sent to the browser. Only booking/value date, amount, currency, counterparty name, counterparty IBAN, remittance text and bank transaction id are staged.
5. **Unlink deletes at the source:** the requisition and its agreement are deleted at GoCardless, with a visible error if that fails. Staged rows are deleted with the connection.
6. **Short retention:** 30-day automatic discard plus a warning on the import page. Finalized rows are deleted immediately, and only date, amount, type and Kredit go into the Zahlung.
7. **Non-lender rows** are staged in full only within that 30-day bound (deliberate, see legal basis).
8. **Logging:** GoCardless errors are logged with status and error code only, never response bodies. Logs go to container stdout; there is no external error monitoring.
9. **Audit trail:** `Change` entries for connecting, unlinking, loading, discarding and finalizing. They carry institution, status and counts, not transaction contents.
10. **Access control:** only managers/admins of the project reach any bank function; Kreditgeber\*innen cannot.
11. **Transparency:** the link dialog names GoCardless SAS and its account information service as an independent controller, says what is read and how long it is kept, points to the end user's rights including objection, and links GoCardless's privacy notice for account holders and its Bank Account Data terms (Merchant Terms cl. 1.6–1.7, 2.3.2).

**Not done:**
- Field-level encryption at rest (deliberate: minimisation and short retention instead; the hosting's disk encryption is part of the operator's general TOM).
- Stale rights in the session JWT after a manager loses their role ([#304](https://github.com/soudis/soliloan/issues/304)): until it is fixed, a removed manager may reach bank functions until the token expires.

## Data subject rights for bank data

The project answers, as Verantwortlicher. The operator assists under the AVV (Art. 28(3)(e) GDPR).

**Art. 15 (access), for a Kreditgeber\*in or any other person:**
1. Zahlungen: already visible to the Kreditgeber\*in in their account and in the normal Art. 15 export.
2. Staged rows: on the import page, search the open batch for the person's name or IBAN and list date, amount, counterparty fields and remittance text. If there is no open batch, nothing is held. State the 30-day rule.
3. Name the source (the project's bank account, read via GoCardless SAS) and the recipients. Refer the person to GoCardless for its own copy (independent controller; privacy contact in its privacy notice).
4. Dedup markers hold only a bank transaction id. Mention them only if the person's rows were imported or discarded.

**Art. 17 (erasure):**
1. Staged rows: finalize what is needed, then discard the batch. This deletes all rows at once and records them as discarded so they are not fetched again. Waiting for the 30-day job is also acceptable when it is close.
2. Zahlungen: erasure is usually refused under Art. 17(3)(b) while bookkeeping retention applies; say so in the reply.
3. GoCardless and the bank: outside Soliloan; refer to GoCardless. If the project wants GoCardless to stop entirely, unlink in Soliloan (this deletes the requisition). Optionally also write to bank-account-data-support@gocardless.com (Merchant Terms cl. 1.8, End User Terms cl. 11.1).

**Art. 21 (objection by a silent party):** discard the batch containing their rows. If objections recur, the project can stop using the Bankimport.

## DSFA screening (Schwellwertanalyse)

Done per project as Verantwortlicher; the operator can supply this text.

| Criterion | Assessment |
|---|---|
| DSK Muss-Liste (non-public sector) | No entry fits. Nos. 3 and 8 (aggregating data from various sources) need large scale *and* algorithms data subjects cannot follow *and* decisions with legal or similarly significant effect. Matching here is a name/IBAN/amount suggestion that a manager confirms, with no decision about the person. |
| WP248 rev.01: sensitive or highly personal data | **Partly met:** financial data ("financial data that might be used for payment fraud"), and remittance texts may contain Art. 9 data. |
| WP248: large scale | Not met per controller: one project, its own account, 90 days, dozens to a few hundred counterparties. |
| WP248: matching or combining datasets | Borderline: transactions are matched against the project's own lender list, which is within what Kreditgeber\*innen expect. Silent-party rows are not combined with anything. |
| WP248: vulnerable data subjects, innovative technology, systematic monitoring, automated decisions, blocking rights | Not met (PSD2 account access is established technology; no decisions about persons). |

**Result:** at most one of the nine WP248 criteria is clearly met. WP248 says "in most cases" meeting two criteria requires a DSFA. **A DSFA is not mandatory.** Projects should file this screening with their Verarbeitungsverzeichnis entry. EDPB 06/2020 sect. 5.1 says a DPIA will "most probably" be required, but it addresses the AISP's broad processing (GoCardless), not this narrow downstream use. **Needs legal review.** Projects based in Austria need the Austrian DSB's DSFA-V/DSFA-AV lists instead of the DSK list (not checked here).

## Open to-dos

**Operator (direktkredit.app):**
- [ ] Legal review of the roles conclusion and of the conflict between Merchant Terms cl. 2.1 and the AVV.
- [ ] AVV: add the Bankimport as a processing activity on the project's instruction. Name GoCardless SAS as an **independent controller** reached through the project's own end-user agreement, *not* as an Unterauftragsverarbeiter. Describe the TOM above.
- [ ] Legal review of the link dialog notice against Merchant Terms cl. 1.6–1.7 and 2.3.2 (it now names GoCardless, its service, the end user's rights incl. objection, and links the privacy notice and the Bank Account Data legal page with the End User Terms).
- [ ] Merchant Terms: record who accepted them for the operator's GoCardless account, and when. Check the account's plan and whether the "Default Limit" (4 fetches per 24 h, cl. 1.10) fits the import flow: the import page currently fetches account details on every page load.
- [ ] Revocation: document that unlinking satisfies cl. 1.8. If GoCardless expects an email notice anyway, add that to the support runbook.
- [ ] Verarbeitungsverzeichnis (operator as processor, Art. 30(2)): add the category "bank transactions of projects" and the TOM.
- [ ] Define the retention of container stdout logs on the host (log rotation) and write it into the general TOM.
- [ ] Prepare a template privacy notice paragraph and this DSFA screening for projects.
- [ ] Fix [#304](https://github.com/soudis/soliloan/issues/304) (stale JWT rights).

**Projects (Verantwortliche):**
- [ ] Verarbeitungsverzeichnis entry (Art. 30(1)): purpose (recording Zahlungen from the project account), categories (Kreditgeber\*innen and other counterparties; name, IBAN, amount, date, remittance text), recipients (operator as Auftragsverarbeiter; GoCardless SAS as independent controller), retention (30 days staged; Zahlungen per bookkeeping law), TOM reference.
- [ ] Privacy notice toward Kreditgeber\*innen (Art. 13/14): add that payments to and from the project account are read via GoCardless SAS (independent controller, link to its privacy notice), which fields are read, the purpose, Art. 6(1)(b)/(c)/(f), and the 30-day staging. For tenants, suppliers and other payers without contact data, rely on Art. 14(5)(b) and publish the notice on the project's website. **Needs legal review.**
- [ ] The person who links the account must be authorised for the project's account and accepts GoCardless's End User Terms for the project (End User Terms cl. 5.3: own accounts, own security details only).
- [ ] File the DSFA screening; repeat it if the use changes (e.g. longer history, other accounts).

## Sources

GoCardless (primary):
- Bank Account Data legal page: https://gocardless.com/legal/bank-account-data/
- Merchant Terms and Conditions, 25 Feb 2025 (cl. 1.6–1.10, 2.1–2.4, 4.10): https://assets.ctfassets.net/40w0m41bmydz/58HDfv5AwNqj39yHMmQyIr/375ce1cacabefe3eafb6c9dad19eed73/2025-02-25_Merchant_Terms_and_conditions_GoCardless_BAcD.pdf
- End User Terms and Conditions (EU), 25 Feb 2025 (cl. 2.1, 4.1–4.3, 5.2–5.3, 11.1): https://assets.ctfassets.net/40w0m41bmydz/6zbNfGNci4xOvhTy5D6LdW/ecbb127fba787df9d7775e8f0a2c337c/End_User_Terms_and_Conditions_for_the_GoCardless_Bank_Account_Data_Service__EU_.docx.pdf
- End User Terms (EU, German): https://assets.ctfassets.net/40w0m41bmydz/01dEj4PnzI6h7Saj0Ol9RG/cfc26a50e39a9987341a8363740691b1/FR_AIS_User_Terms_and_Conditions__Deutsch_25-Marz-2024.pdf
- Privacy Centre, account holders (updated 28 Jul 2026): https://gocardless.com/privacy/account-holders and https://gocardless.com/privacy/details/
- API OpenAPI spec (agreement fields, "Delete requisition and its end user agreement"): https://bankaccountdata.gocardless.com/api/v2/swagger.json
- Quick start guide (default terms when no agreement is created): https://docs.gocardless.com/bank-account-data/quick-start-guide

Law and guidance:
- GDPR (Regulation (EU) 2016/679): https://eur-lex.europa.eu/eli/reg/2016/679/oj
- PSD2 (Directive (EU) 2015/2366): https://eur-lex.europa.eu/eli/dir/2015/2366/oj
- EDPB Guidelines 06/2020 on the interplay of PSD2 and GDPR, final version, 15 Dec 2020: https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_202006_psd2_afterpublicconsultation_en.pdf
- EDPB Guidelines 07/2020 on controller and processor, v2.1: https://www.edpb.europa.eu/system/files/2023-10/EDPB_guidelines_202007_controllerprocessor_final_en.pdf
- WP29 Guidelines on DPIA, WP248 rev.01 (endorsed by the EDPB): https://ec.europa.eu/newsroom/just/document.cfm?doc_id=47711
- DSK DSFA Muss-Liste, non-public sector, v1.1, 17 Oct 2018 (German, via BlnBDI): https://www.datenschutz-berlin.de/fileadmin/user_upload/pdf/dokumente/2018-BlnBDI_DSFA-nicht-oeffentlich.pdf; English version as read (via BayLDA): https://www.lda.bayern.de/media/dsfa_muss_liste_dsk_en.pdf
