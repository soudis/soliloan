# Austrian direct credits (Direktkredite) under AltFG: what the law requires and what Soliloan should do

Research note for [issue #49 "AT regulatory compliance"](https://github.com/soudis/soliloan/issues/49).

**Date:** 2026-12-03 (all sources accessed on this date unless noted)
**Scope:** Austrian housing projects (typically a GmbH owned by a Hausverein and habiTAT) that take qualifizierte Nachrangdarlehen from private people through a public campaign, without a crowdfunding platform. Covered: AltFG, AltF-InfoV, KMG 2019, BWG, AML (GewO / FM-GwG / WiEReG), consumer law (KSchG, FAGG), tax, liability, SchloR's documents, and what Soliloan should build. Out of scope: offers that need a prospectus, platforms (ECSP or AltFG platforms), German law (only flagged).

> **Not legal advice.** This note collects and reads primary sources so the team can ask a lawyer the right questions. Where the law is unclear, the note says so and labels the reading as ours. Before a project relies on it, have a Kapitalmarktrecht lawyer review it (see [section 7](#7-open-questions-for-a-lawyer-the-fma-or-the-ministry)).

Confidence grades used throughout:

- **Clear in law**: the statute or a supreme-court decision says so.
- **Prevailing interpretation**: Gesetzesmaterialien, authority guidance or consistent case law support it, but the statute does not spell it out.
- **Unclear, our reading**: no source settles it; this is our interpretation.

---

## 1. Executive summary

1. **The ticket's threshold table is wrong in four places.** For Nachrangdarlehen (legally *Veranlagungen*), the regime is: below €250,000 per 12 months, no information sheet; €250,000 to under €2 million per 12 months, AltFG information sheet; from €2 million, a full KMG prospectus. No "vereinfachter Prospekt" exists for Veranlagungen between €2 and €5 million (that schema is for securities only), and the EU Prospectus Regulation does not apply to loans at all ([AltFG § 3, § 4](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [KMG 2019 § 3 Abs 1 Z 3, § 12](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729); [ErläutRV 187 BlgNR 26. GP 1](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)).
2. **There is no FMA filing and no "FMA-Emissionskalender".** Instead, above €250,000 the issuer must (a) publish the information package on its own website on the day the offer starts, (b) send it to the **Verein für Konsumenteninformation (VKI)** that same day, (c) send it to each investor on a durable medium before they sign, and (d) have the information sheet checked by an independent Prüfer ([AltFG § 4 Abs 1, 2, 9](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). The Emissionskalender belongs to the OeKB (not the FMA), and prospectus-free offers of Veranlagungen below €2 million are explicitly exempt from it ([KMG 2019 § 24 Abs 2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)).
3. **"Under €250,000 nothing is required" is wrong.** The AltFG applies to every offer below €2 million. The €250,000 line only switches on the *information* duties. Below it, the per-investor cap (€5,000 per Emission per 12 months unless the investor makes a separate declaration), the ban on instalment plans longer than 12 months, investor identification, the AML rules of the GewO and the advertising rules still apply ([AltFG § 3a, § 4 Abs 5, 6, 8](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [ErläutRV 187 BlgNR 26. GP 3](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)).
4. **The thresholds count offers, not money raised, while an offer is open.** For an offer whose offer period has not ended, the *full offered amount* counts. For closed offers, only the money actually raised counts. For the 7-year rule, closed offers count with their outstanding amount ([ErläutRV 187 BlgNR 26. GP 4–6](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)). An open-ended offer with a "Höchstangebotssumme" of €5 million, like SchloR's, can therefore fall outside the AltFG and into the prospectus regime, even if the project only raises a few hundred thousand euros a year. **Unclear, our reading**, but it follows the legislature's own worked examples.
5. **The "7-year rule" is real but different from the ticket.** An Emission falls out of the AltFG if it *can* push the **outstanding** money from AltFG Veranlagungen, observed over seven years, **above** €5 million (open offers count at their offer amount) ([AltFG § 3 Abs 1 Z 2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [KMG 2019 § 3 Abs 3](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). Repayments reduce the outstanding amount.
6. **Ongoing projects should run dated, capped Emissionen, not one perpetual offer.** The AltFG's duty to review and update the information sheet runs "Bis zum Ende des Angebotszeitraums" (§ 4 Abs 4 sentence 1). Sentence 2 (changes to the Jahresabschluss, Geschäftsplan and terms) does not repeat that limit; the Materialien read the whole provision as ending with the offer period. After that, information duties come only from civil law and the contract ([AltFG § 4 Abs 4](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [ErläutRV 187 BlgNR 26. GP 6](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)). Existing lenders do **not** have to receive each revision. New lenders must receive the version that is current when they sign. Revisions must be *published* without delay while the offer runs.
7. **The qualified subordination clause is what keeps a project out of unlicensed banking, and the OGH upholds the standard wording.** The OGH held that qualifizierte Nachrangdarlehen are not a licensable Einlagengeschäft, that the clause defines the contract type and so escapes § 879 Abs 3 ABGB review, and that the usual wording ("solange und soweit … Grund für die Eröffnung eines Insolvenzverfahrens") is **not** intransparent under § 6 Abs 3 KSchG. The issuer bears the burden of proving that the subordination applies ([OGH 4 Ob 110/17f](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20170824_OGH0002_0040OB00110_17F0000_000); [OGH 3 Ob 228/22h](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20230525_OGH0002_0030OB00228_22H0000_000)). Without such a clause, the Waldviertler case shows what happens: the FMA ordered a GmbH that had taken about €3 million in ordinary loans from 195 lenders to stop and repay ([VwGH 2013/17/0242](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Vwgh&Dokumentnummer=JWT_2013170242_20131129X00)).
8. **AML applies to the GmbH through the AltFG, not through the FM-GwG.** The FM-GwG covers only credit and financial institutions. AltFG § 4 Abs 5 makes every AltFG issuer that does not use a platform apply the GewO's AML rules (§§ 365m–365z GewO: risk assessment, ID check against an official photo ID, PEP check, suspicious-transaction reports, 5-year record keeping), and § 4 Abs 6 requires identifying every investor ([AltFG § 4 Abs 5, 6](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [GewO § 365p](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10007517&Paragraf=365p); [FM-GwG § 1](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009769&Paragraf=1)).
9. **Penalties are real but modest; the bigger practical risks are lenders withdrawing and consumer organisations suing.** AltFG breaches cost up to €30,000 per offence. The Bezirksverwaltungsbehörde imposes them (not the FMA), on the Geschäftsführer personally, and the GmbH is jointly liable ([AltFG § 6](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [VStG § 9](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10005770&Paragraf=9)). We found no published AltFG penalty decision in RIS. A lender who did not receive the information package before signing can withdraw until two weeks after receiving it *and* being told about the withdrawal right (Belehrung) ([AltFG § 4 Abs 7](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). That right is open-ended, which is why proof of delivery matters more than anything else the app can store.
10. **SchloR's documents need work.** The information sheet's Prüfvermerk says the check is still "in Prüfung", it cites the 2022 Jahresabschluss, it omits the number of earlier AltFG offers, and it states a €5 million maximum for a perpetual offer. The contract sends the €5,000 self-declaration to the Prüfer (the rule before 2018), allows cash, lists onward lending to other projects as a purpose, and has no distance-contract withdrawal notice under the new FAGG rules in force since 1 October 2026 ([section 5](#5-gap-check-of-schlors-infopaket-and-contract)).

Corrections to the ticket at a glance:

| Ticket claim | Verdict | Correct position |
| --- | --- | --- |
| < €250k: nothing needed | **Partly wrong** | No information sheet, but AltFG § 3a cap, § 3a Abs 3 instalment ban, § 4 Abs 5/6 AML and ID, and § 4 Abs 8 advertising rules still apply |
| €250k–2M: "Infopaket nach AltFV + FMA-Meldung" | **Partly wrong** | Information sheet under the **AltF-InfoV** (not "AltFV"), checked by a Prüfer, published on the website, sent to the **VKI** and to each investor. No FMA filing |
| €2–5M: simplified prospectus | **Wrong for loans** | Veranlagungen from €2M per 12 months need a full KMG prospectus checked by a Prospektkontrollor. The simplified prospectus (Anlage D, now up to €12M) is for *securities* only |
| > €5M: full EU prospectus | **Wrong for loans** | The EU Prospectus Regulation covers securities. Loans need a KMG prospectus |
| 7-year rule: outstanding loans may not exceed €5M | **Roughly right, imprecise** | Outstanding money from AltFG Veranlagungen over a 7-year observation period, plus open offers at their offer amount, must not *exceed* €5M. If it can, the planned Emission needs a KMG prospectus |
| €5,000 per investor per 12 months unless 10 % / 2× income declaration | **Right, incomplete** | Per *Emission*. Only for consumers and non-professional investors. The declaration must be separate, given to the issuer at the latest when the contract is signed. Instalments over 12 months are banned regardless |
| Qualified subordination mandatory to avoid illegal banking | **Right in substance** | Not a statutory clause, but without it the loans are deposits under BWG (FMA practice, OGH 4 Ob 110/17f, AltFG § 1 Abs 2) |
| "FMA-Emissionskalender" filing | **Wrong** | The Emissionskalender is the OeKB's (KMG § 24), and AltFG-range Veranlagungen are exempt. It applies only if a project relies on another exemption, such as fewer than 150 offerees |
| Foreign issuers: AltFG often doesn't apply; FMA treats < €250k from AT as minor | **Unsupported** | The AltFG has no domicile requirement, and we found no source for a "€250k tolerance" FMA practice. Enforcement of the AltFG lies with the Bezirksverwaltungsbehörde, not the FMA |
| EU Prospectus Regulation national exemptions "5 or 8 million" | **Outdated, irrelevant** | Since the EU Listing Act, Austria lets securities offers below €12M run with a simplified prospectus (KMG 2019 § 12 Abs 3, in force 6 June 2026). This concerns securities only |

---

## 2. Legal framework and thresholds

### 2.1 Which law covers a Direktkredit?

- A qualified subordinated loan offered to many people is a **Veranlagung** under KMG 2019 § 1 Abs 1 Z 3. The OGH relied on the total-loss risk that depends on the issuer's business ([OGH 4 Ob 47/16i](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20160712_OGH0002_0040OB00047_16I0000_000)). The 2018 Materialien say "Ein Nachrangdarlehen ist im Regelfall als Veranlagung zu qualifizieren" ([ErläutRV 187 BlgNR 26. GP 3](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)). *Clear in law.*
- A public offer of Veranlagungen needs a prospectus ([KMG 2019 § 2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)), unless an exemption applies. The one that matters is § 3 Abs 1 Z 3: offers with a total of less than €2 million in the EEA, counting prospectus-free offers of the last 12 months. The **AltFG governs offers that use this exemption** ([AltFG § 1 Abs 1](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)).
- "Öffentliches Angebot" means any communication to the public that lets an investor decide to invest ([KMG 2019 § 1 Abs 1 Z 1](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). A campaign website, flyers or a Direktkreditmappe sent on request all qualify.
- Other KMG exemptions also carry over into the AltFG, notably "offers to fewer than 150 non-qualified persons per EEA state" ([AltFG § 3 Abs 3](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [KMG 2019 § 3 Abs 1 Z 5](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). A public website campaign cannot rely on that. A project that does rely on it must notify the OeKB (see 2.3).
- The AltFG does not apply to offers within the EU Crowdfunding Regulation (EU) 2020/1503, which are made through a licensed crowdfunding service provider's platform ([AltFG § 3 Abs 1](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [KMG 2019 § 26a](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). A project that offers directly without a platform is not affected. (EUR-Lex refused automated access, so the regulation's own text was not re-read for this note.)

Versions checked: AltFG consolidated as of 03.12.2026, last amended by BGBl. I Nr. 225/2021 (amendments 2017, 2018 ×2, 2019, 2021). AltF-InfoV (BGBl. II Nr. 242/2015 as amended by BGBl. II Nr. 264/2018). KMG 2019 as amended up to BGBl. I Nr. 27/2026. Parts of that last amendment take effect on 1 January 2027 (prospectus control, Anlagen A/D). They do not touch § 3 ([KMG 2019 § 30 Abs 6](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)).

### 2.2 Threshold table (Veranlagungen such as Nachrangdarlehen)

| Amount (see 2.4 for how to count) | Regime | Main duties | Source |
| --- | --- | --- | --- |
| Any amount below €2M per 12 months and ≤ €5M outstanding (7 years) | AltFG applies | § 3a investor cap and instalment ban; § 4 Abs 5 AML (GewO); § 4 Abs 6 investor ID; § 4 Abs 8 advertising; BWG must not be breached (§ 1 Abs 2) | [AltFG §§ 1, 3, 3a, 4](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [ErläutRV 187, 3](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf) |
| ≤ €250,000 per 12 months (all AltFG offers of the issuer, securities and Veranlagungen together) | AltFG, no information duties | Only the duties in the row above | [AltFG § 4 Abs 1–2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [ErläutRV 187, 2 and 6](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf) |
| > €250,000 to < €2M per 12 months (for Genossenschaften in a Revisionsverband: from €750,000) | AltFG with information duties | Information sheet (AltF-InfoV Anlage) checked by a Prüfer (§ 4 Abs 9); plus Jahresabschluss or Eröffnungsbilanz, Geschäftsplan and contract terms. Published on the issuer's website on a durable medium when the offer starts, with no registration, fee or disclaimer for the sheet and the terms. Sent to the VKI on the day of the offer and to each investor before they sign. Changes made available without delay until the offer ends. Consumer withdrawal right if information was missing | [AltFG § 4 Abs 1–4, 7, 9](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [AltF-InfoV](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009263) |
| ≥ €2M per 12 months (Veranlagungen counted separately from securities) | Outside AltFG → KMG prospectus | Full prospectus for Veranlagungen, checked by a Prospektkontrollor, filed with the Meldestelle (OeKB). The FMA does not approve it | [AltFG § 3 Abs 1 Z 1, Abs 2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [KMG 2019 §§ 2, 3 Abs 1 Z 3, 7, 8](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729); [ErläutRV 187, 1](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf) |
| Outstanding AltFG Veranlagungen over a 7-year observation period would **exceed** €5M | Outside AltFG → KMG prospectus for that Emission | As above | [AltFG § 3 Abs 1 Z 2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [KMG 2019 § 3 Abs 3](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729); [ErläutRV 187, 3 and 4–5](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf) |
| EU-wide issuance of securities or Veranlagungen within 12 months reaches €5M (AltFG, simplified-prospectus, other EU prospectus-free and ECSP offers counted) | Outside AltFG → KMG prospectus | As above | [AltFG § 3 Abs 1 Z 3](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241) |

The ministry's own summary matches the lower rows: "Unter 250.000 Euro binnen zwölf Monaten bestehen keinerlei Informations- oder Prospektpflichten", and from €2 million a KMG prospectus is needed ([BMWET, Alternativfinanzierungsgesetz](https://www.bmwet.gv.at/Ministerium/Rechtsvorschriften/Wirtschaftsrecht/Alternativfinanzierungsgesetz-.html), secondary).

### 2.3 Filings: what exists and what does not

- **FMA:** the AltFG has no filing with the FMA. The AltFG's penalty provision names the Bezirksverwaltungsbehörde ([AltFG § 6](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). The FMA's English AltFG page reportedly says the FMA does not supervise AltFG compliance. We saw this only in a search snippet, because fma.gv.at blocks automated access.
- **VKI:** the information package goes to the Verein für Konsumenteninformation "am Tag des öffentlichen Angebots" ([AltFG § 4 Abs 2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). *Clear in law.*
- **OeKB Emissionskalender:** anyone who first offers securities or Veranlagungen in Austria must notify the Meldestelle. Veranlagungen under KMG § 3 Abs 1 Z 3 (the AltFG range) are exempt. Offers relying on other exemptions, such as fewer than 150 persons, are **not** exempt. Failing to notify costs up to €100,000 from the FMA ([KMG 2019 §§ 23, 24, 10 Abs 1 Z 4](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). *Clear in law.*

### 2.4 How to count (Zusammenrechnung)

All of the following comes from the 2018 Materialien, which contain worked examples ([ErläutRV 187 BlgNR 26. GP 4–6](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)). *Prevailing interpretation*, since the statute itself only says "binnen zwölf Monaten … emittierte Gesamtgegenwert".

- **€2M / 12 months (§ 3 Abs 1 Z 1):** for offers whose offer period is still open, count **the offered amount**; for closed offers, count **the money actually raised**. Securities and Veranlagungen are counted separately. KMG prospectus offers are not counted.
- **€250k / 12 months (§ 4 Abs 1–2):** same method, but securities and Veranlagungen are counted **together**, and offers below €250k count too.
- **€5M outstanding / 7 years (§ 3 Abs 1 Z 2):** open offers at their offered amount; closed offers at their **outstanding** amount (so repayments reduce it). In the Materialien example, €4.5M raised minus €0.5M repaid leaves €4M outstanding, and a planned €1.3M offer would push past €5M, so it needs a prospectus.
- **Offers before the 2018 amendment** must be counted too.
- **"Kann dazu führen":** the test looks forward. A planned Emission is outside the AltFG if it *can* lead past a threshold ([AltFG § 3 Abs 1](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). The offered maximum therefore matters more than expected intake.
- **EEA scope:** the KMG exemption counts offers "im Europäischen Wirtschaftsraum" ([KMG 2019 § 3 Abs 1 Z 3](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)), so money from German lenders under the same offer counts.

---

## 3. Answers to the questions

### Q1. Ongoing projects and revisions of the information

**Q1.1 Must every existing lender receive every revision? Is a notice enough? Only for new lenders?**

- **Answer:** the AltFG requires three things. (a) Each **new** investor receives the information package on a durable medium **before** their binding declaration. (b) The package is **published** on the website. (c) While the offer period runs, changes are "made available" without delay, which the Materialien define as *publishing* on the website, not sending. After the offer period ends, the AltFG imposes no information duty. Further duties "ergeben sich aus dem Zivilrecht und können darüber hinaus vertraglich vereinbart werden". Existing lenders therefore do not have to receive revisions under the AltFG.
- **Legal basis:** [AltFG § 4 Abs 1, 2, 4](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241); [ErläutRV 187 BlgNR 26. GP 6](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf) ("zur Verfügung stellen" = "veröffentlichen"; "übermitteln" = to VKI and investor).
- **Confidence:** clear in law for new investors and publication; prevailing interpretation for "no duty to send to existing lenders".
- **Watch out:** an existing lender who **adds money** (a new loan, an increase, a new contract after repayment) makes a new investment decision. Treat them as a new investor and send the current version before they sign. *Unclear, our reading*, but it is the safe one. Civil-law duties to warn existing lenders of a serious deterioration may exist outside the AltFG (general Aufklärungspflichten). We did not research them further.
- **Conservative practice:** publish every version with its date. Send the current version, and record that you sent it, to everyone who signs or tops up. Email existing lenders a short "new version published" notice. This builds trust and is not required.

**Q1.1a Can the signed contract prove delivery? (added after the first draft)**

- **Answer:** not reliably, if the proof is a receipt sentence in the pre-printed contract. KSchG § 6 Abs 1 Z 11 voids terms that put a burden of proof on the consumer that the law does not, and it applies to individually negotiated terms too. The OGH has voided receipt confirmations in contract forms, including one tied to the start of a withdrawal period and one for a document that had to be handed over before signing ([RS0121955](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJR_20070320_OGH0002_0040OB00221_06P0000_014); [7 Ob 217/16m](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20170426_OGH0002_0070OB00217_16M0000_000); [5 Ob 68/26z](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20261022_OGH0002_0050OB00068_26Z0000_000) Rz 199). One older decision allowed confirming receipt of a pre-contract information sheet ([6 Ob 120/15p](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20160720_OGH0002_0060OB00120_15P0000_000), Klausel 54), so the case law is split, and the trend is stricter.
- A **separate, consciously signed receipt** is a Wissenserklärung, not a contract term. It is rebuttable evidence that the court assesses freely ([RS0121188](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJR_20060831_OGH0002_0060OB00140_06S0000_002)). The issuer should still record how and when the package was handed over or sent, because "übermitteln" means actively sending (ErläutRV 187, 6). Paper is a durable medium ([AltFG § 2 Z 7](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)).
- **A separately signed block on the contract form** is untested. In every decision that voided a confirmation, the confirmation was pre-printed text covered by the main signature. Austria has no rule like German § 309 Nr. 12 lit b BGB, and the OGH declined to adopt one ("eine rechtspolitische Wertung, die der deutsche Gesetzgeber getroffen hat, nicht aber der österreichische", 6 Ob 140/06s). What counts is whether the statement reads as a contract term or as a stand-alone record of a fact ([1 Ob 46/10m](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20100706_OGH0002_0010OB00046_10M0000_000)). Ranked by legal safety: separate receipt document > separately signed block > plain clause.
- **Burden of proof for § 4 Abs 7:** the AltFG is silent. Under general rules the consumer proves non-receipt, but that burden is eased because delivery lies in the issuer's sphere ([RS0040182](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJR_19821110_OGH0002_0010OB00766_8200000_001)), and the issuer must prove that the right has lapsed (receipt plus Belehrung plus two weeks). In practice the issuer carries the risk. *Our reading.*
- **§ 3a declaration ("gesonderte Erklärung"):** the word "gesondert" was added in 2018 and the Materialien do not explain it. Where the legislator wants a separate *document*, it says so (WAG 2018 § 67, KSchG § 25a). So a clearly set-off block with its own signature is arguably enough, while a plain clause or checkbox in the contract text probably is not. *Unclear, our reading;* no Austrian decision found.
- **Conservative practice:** a separate one-page "Empfangsbestätigung Infopaket" naming the version and date, signed by the Kreditgeber\*in; the § 3a declaration as a separate sheet, or a set-off block with its own signature, with checkboxes for income or assets; no receipt sentence in the pre-printed contract terms.

**Q1.2 What else is needed when the information changes (FMA, publication, withdrawal, Nachtrag-like duties)?**

- **Answer:**
  - Publish the change on the website without delay.
  - Keep the sheet coherent with the Jahresabschluss, Geschäftsplan and contract terms.
  - Make sure the Prüfvermerk still covers what is published.
  - No FMA notice and no formal Nachtrag. The KMG Nachtrag (§ 6) applies to prospectuses only.
  - The statute does not say whether a changed sheet must be re-checked under § 4 Abs 9. § 4 Abs 1 Z 1 requires the published information to be "geprüft", and the check covers coherence with the other documents, so a material change arguably needs a fresh check. *Unclear, our reading.*
  - Whether the **VKI** must receive revisions is also not stated. Abs 2 only requires sending on the day of the offer. *Unclear*. Sending a revised version is cheap, so do it.
- **Withdrawal:** a revision does not create a new withdrawal right for people who already invested. The withdrawal right exists only for consumers who did **not** receive the information before signing ([AltFG § 4 Abs 7](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). *Clear in law.*
- **Conservative practice:** treat each revision like a mini-release: new version number, Prüfer confirmation, website, VKI, change log.

**Q1.3 Is a change of Geschäftsführung a revision trigger?**

- **Answer:** yes. Part A(a) of the information sheet requires "Identität, Rechtsform, Eigentumsverhältnisse, Geschäftsführung und Kontaktangaben" ([AltF-InfoV Anlage, Teil A](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009263)). During the offer period, changes must be made available without delay ([AltFG § 4 Abs 4](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). Changes of ownership or the Unternehmensgegenstand are revision triggers too. The 2015 Materialien name them as "jedenfalls" material ([ErläutRV 628 BlgNR 25. GP 4](https://www.parlament.gv.at/dokument/XXV/I/628/fname_415867.pdf), written for the old § 4 Abs 3).
- **Confidence:** clear in law (the content is mandatory, and changes must be published).
- **Do:** update Teil A, republish, and decide with the Prüfer whether a new Vermerk is needed.

**Q1.4 Is the new Jahresabschluss a revision? Does it need an external check?**

- **Answer:** the "aktuelle Jahresabschluss" is part of the package ([AltFG § 4 Abs 1 Z 2](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). Changes to it must be made available without delay while the offer runs (§ 4 Abs 4 second sentence). A new Jahresabschluss usually also changes **Teil C** of the sheet (negative equity? Bilanzverlust? insolvency in the last three years?) and often Teil B(f) (equity ratio), so the sheet needs a revision too.
- **External check:** the AltFG does not require an audit or review of the Jahresabschluss. The Materialien state that the AltFG creates no duty to prepare one ([ErläutRV 187, 2](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)). The § 4 Abs 9 Prüfer checks the **information sheet** for "Vollständigkeit, Verständlichkeit und Kohärenz", not the figures. A statutory audit under the UGB applies only to GmbHs that are not small, or that must have a supervisory board ([UGB § 268 Abs 1](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001702&Paragraf=268)). A GmbH is small if it does not exceed two of: €6.25M balance-sheet total, €12.5M revenue, 50 employees (thresholds raised from 2024 by BGBl. II Nr. 318/2024, [UGB § 221](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001702&Paragraf=221)). A housing GmbH stays small through low revenue and staff even when its balance-sheet total passes €6.25M. We found no rule requiring a "prüferische Durchsicht".
- **Also note:** the Prüfer must not have a conflict of interest, "insbesondere in Bezug auf Auftragsverhältnisse zum Emittenten" ([AltFG § 4 Abs 9](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). The GmbH's own Steuerberater, who prepares the Jahresabschluss, is therefore a risky choice as Prüfer. *Unclear, our reading.* The Jahresabschluss must be filed with the Firmenbuch within nine months anyway ([UGB § 277](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001702&Paragraf=277)).
- **Confidence:** clear in law (publish the new JA; no audit for small GmbH); unclear whether the sheet must be re-checked.

**Q1.5 Ongoing information duties to existing investors (annual reports)?**

- **Answer:** the AltFG has none after the offer period ends. The current law deliberately dropped the 2015 "regelmäßige Publizitätspflicht" ([ErläutRV 628, 4](https://www.parlament.gv.at/dokument/XXV/I/628/fname_415867.pdf) vs. [ErläutRV 187, 6](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)). What remains is the contract (SchloR promises online account statements: Kontomitteilung, contract § 4), the public Firmenbuch filing, and civil-law good faith.
- **Confidence:** prevailing interpretation.
- **Do:** keep the yearly Kontomitteilung (Soliloan already produces it). Link the current Jahresabschluss in it. That is cheap and supports the issuer if the subordination clause is ever invoked: the issuer must prove the subordination case ([OGH 3 Ob 228/22h, Rz 36](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20230525_OGH0002_0030OB00228_22H0000_000)).

### Q2. What is an Emission or Angebot, and how do the thresholds work over time?

- **Definitions:** "öffentliches Angebot" is defined in KMG § 1 Abs 1 Z 1 (2.1 above). "Emission" is not defined. The AltFG uses "Emission", "Angebot" and "Angebotszeitraum", and the Infoblatt asks for the "Zahl der vom Emittenten bereits nach dem AltFG durchgeführten Angebote" ([AltF-InfoV Teil B(a)](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009263)). The law therefore expects **several, numbered offers per issuer**, each with an offer period, a target and a maximum amount. *Clear in law that multiple offers are allowed; "Emission" ≈ one offer with its own terms, our reading.*
- **12-month window:** rolling, per issuer, across all its AltFG offers (2.4). *Prevailing interpretation.*
- **7 years:** the outstanding amount of AltFG Veranlagungen over a "Betrachtungszeitraum von sieben Jahren" (2.4). Whether loans raised **more than seven years ago** but still outstanding count is not stated. The Materialien example only covers loans younger than seven years. *Unclear.* Conservative: count everything outstanding from AltFG offers.
- **Gross raised vs outstanding:** for the €250k and €2M limits, count gross money raised in closed offers (repayments do **not** reduce it) and the offered amount for open ones. For the €5M limit, count what is outstanding.
- **Rollovers, re-investment, extensions:** the law does not address them. *Unclear, our reading:*
  - Money that comes in under a new contract counts as new issuance, even if the same lender was repaid the week before.
  - An extension of an existing loan without new money brings in no new "Gegenwert", so arguably no issuance.
  - A top-up counts with the added amount.
  - Conservative: count every new signature that brings in money, and count re-signed contracts too.
- **Second or third Emission:**
  - **(a) Purchase and renovation as two Emissionen:** allowed, but both count towards the same issuer-wide €2M / 12 months and €5M / 7 years. Running two overlapping offers to double the per-investor cap (which is "je Emission") or to stay below thresholds risks being treated as one offer. The Materialien expressly aim to prevent "Umgehung … durch eine regelmäßige jährliche Ausgabe von Veranlagungen knapp unterhalb der Schwelle" ([ErläutRV 187, 3](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf), on KMG § 3 Abs 5 old). *Unclear, our reading:* sequential offers with genuinely different purposes and their own information sheets are fine. Parallel identical offers are not.
  - **(b) Purchase and renovation now, the roof ten years later:** a new Emission with a new information sheet, Prüfer check, VKI submission and website publication. The 12-month window is clean by then. The 7-year test still counts everything outstanding from earlier AltFG offers (conservative reading), plus the full new offer amount.
- **What a conservative ongoing project should do:**
  1. Close the perpetual offer.
  2. Run **dated, capped Emissionen**, for example one per year or per purpose. Bikes and Rails runs a named Emission "Support BnR 2025-2028" ([Bikes and Rails, Direktkredit](https://www.bikesandrails.org/wp/direktkredit/), secondary).
  3. Cap each Emission's maximum so that (money raised in the last 12 months + this offer's maximum) < €2M, and (outstanding + this offer's maximum) ≤ €5M.
  4. Give each Emission its own information sheet version, Prüfvermerk and VKI submission.
  5. Record which Emission each Kredit belongs to.

### Q3. Liability and penalties

See the matrix in [section 4](#4-liability-and-penalty-matrix). Key points:

- **Who is personally liable:** for administrative offences committed by a GmbH, each person "zur Vertretung nach außen berufen" (every Geschäftsführer) is liable unless a verantwortlicher Beauftragter has been validly appointed. The GmbH is jointly liable for the fines ([VStG § 9 Abs 1, 2, 7](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10005770&Paragraf=9)). Negligence suffices. For fines up to €50,000, negligence is presumed unless the person shows they were not at fault ([VStG § 5 Abs 1, 1a](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10005770&Paragraf=5)). That covers AltFG fines (max €30,000). Prosecution must start within one year of the offence ending, and punishability lapses after three years ([VStG § 31](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10005770&Paragraf=31)). For a continuing omission, the one-year clock only starts when the omission ends. *Clear in law.*
- **Civil "Informationshaftung":** the AltFG has no liability provision of its own (KMG § 22 covers prospectuses only, [KMG 2019 § 22](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). Investors therefore use general civil law: error (Irrtum), pre-contractual duties, and breach of protective laws. In 2026 an investor sued a crowdfunding platform *and its former Geschäftsführer personally*, arguing AltFG information duties are Schutzgesetze. The OLG Wien decided only jurisdiction ([OLG Wien 1 R 30/26b](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20260326_OLG0009_00100R00030_26B0000_000)). By **analogy** to KMG § 22, a court would look for incorrect or incomplete material information, fault, and causation. *Unclear; no AltFG liability judgment found in RIS.*
- **Criminal:** neither the AltFG nor the KMG 2019 contains a court-criminal offence; both use administrative fines only (checked against the full KMG 2019 text). The FMA FinTech page still says a prospectus breach "kann … gerichtlich strafbar" be. That reflects the pre-2019 KMG § 15 mentioned in [ErläutRV 187, 1](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf). General criminal law remains: fraud requires intent to deceive and enrich ([StGB § 146](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002296&Paragraf=146)), and grossly negligent impairment of creditors' interests applies only in an insolvency caused by "kridaträchtig" conduct ([StGB § 159](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002296&Paragraf=159)).
- **Unlicensed banking:** BWG § 98 was amended effective 30.10.2026 (BGBl. I Nr. 93/2026). It now splits two cases ([BWG § 98](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004827&Paragraf=98)):
  - taking deposits **and** granting credit for own account (the CRR credit-institution definition): up to €5M, or twice the benefit;
  - other banking business without a licence, such as deposit-taking alone: up to €100,000.

  Plus a stop-and-repay order under FMABG § 22d, as in the Waldviertler/GEA case ([VwGH 2013/17/0242](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Vwgh&Dokumentnummer=JWT_2013170242_20131129X00)). Two points from that decision matter for housing projects. Non-profit motives do not prevent "gewerblich" (the UStG concept applies). And "Bloße freundschaftliche Verbundenheit … oder die Wertschätzung … reichen noch nicht hin" to make loans non-commercial. The managing director was reportedly fined €2,000 personally ([Falter, 22.01.2014](https://www.falter.at/zeitung/20140122/oesterreich-vs-heini-eins-zu-null), secondary). That case is why the qualified subordination clause matters. With it, the OGH says there is no Einlagengeschäft ([OGH 4 Ob 110/17f](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20170824_OGH0002_0040OB00110_17F0000_000), citing FMA, *Auslegungshinweise … Einlagengeschäft*, June 2015).
- **Voidness and rescission:** an ineffective subordination clause would turn the loans into ordinary, unconditionally repayable loans, which is the BWG problem. The OGH has upheld the standard clause (summary item 7). Lenders can withdraw under AltFG § 4 Abs 7, FAGG § 18b or KSchG § 3 (Q5). Rescission for error under general civil law (ABGB) is possible if information was misleading.
- **What a conservative project does:**
  - Keep under the thresholds with margin.
  - Keep proof of delivery for every investor.
  - Have the sheet checked by an independent Prüfer before using it.
  - Appoint no verantwortlicher Beauftragter unless someone really owns compliance; all Geschäftsführer are liable by default.
  - Ask the authorities in writing when unsure (section 7). An answer helps on the "Verschulden" question under VStG § 5 Abs 2. *Our reading*; § 5 Abs 2 only excuses ignorance of the law that is "unverschuldet".

### Q4. Money laundering, beneficial owners, sanctions, cash

- **FM-GwG:** applies only to "Kredit- und Finanzinstitute" ([FM-GwG § 1, § 2](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009769&Paragraf=1)). A housing GmbH taking qualified subordinated loans is neither. *Clear in law.*
- **AML via the AltFG:** issuers that do not exclusively use a platform must apply **GewO §§ 365m–365z** "in Bezug auf Anleger" ([AltFG § 4 Abs 5](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). They must also identify investors when a contract is concluded (§ 4 Abs 6). The 2015 Materialien explain that Abs 6 exists because the GewO only requires identification in certain cases ([ErläutRV 628, 4](https://www.parlament.gv.at/dokument/XXV/I/628/fname_415867.pdf)). Neither provision has a threshold, so they apply below €250,000 too. *Clear in law that they apply; how much the GewO rules require of a small issuer is unclear.* The core duties ([GewO](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10007517&Paragraf=365p)):
  - a written risk assessment proportionate to size (§ 365n1);
  - customer due diligence when a business relationship starts (§ 365o Z 1). For natural persons that means **an official photo ID**, which may be checked electronically. For legal persons it means register documents and the beneficial owner (§ 365p Abs 1);
  - verification before the relationship starts. For legal entities subject to WiEReG, an extract from the beneficial-owner register (§ 365q);
  - PEP checks with management approval (§ 365s);
  - suspicious-transaction reports to the Geldwäschemeldestelle (§ 365t), and a ban on tipping off (§ 365w);
  - keeping CDD copies and transaction records **five years after the relationship ends**, then deleting them (§ 365y).

  Breaches are AltFG offences (up to €30,000, § 6). *Our reading*: the GewO's own penalty rules address Gewerbetreibende, and the AltFG penalty covers § 4.
- **WiEReG:** the GmbH is a reporting entity. The exemption for GmbHs applies only if **all shareholders are natural persons** ([WiEReG § 6 Abs 2](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009980&Paragraf=6)). A GmbH owned by two Vereine must therefore file a report itself and keep it current, reporting changes within four weeks. False, incomplete or missing reports are financial offences ([WiEReG § 15](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009980&Paragraf=15)). The WiEReG as it stands is repealed with effect from 10 July 2027 by BGBl. I Nr. 94/2026 (RIS shows "Außerkrafttretensdatum 09.07.2027"), presumably because the EU AML Regulation becomes applicable. **We did not research the successor regime.** This is a company-level duty, not something Soliloan needs to model.
- **Sanctions lists:** EU asset-freeze regulations apply directly to everyone. Accepting and managing funds of a listed person is the risk. We did not research the regulations in detail. Screening lenders' names is *risk reduction*, and cheap.
- **Cash:** SchloR's contract allows cash payment ("überwiesen oder bar eingezahlt"). Cash weakens the transaction trail the GewO record-keeping rules rely on (§ 365y). We did not verify whether an EU cash cap would apply to such loans. Recommendation: bank transfer only (*risk reduction*).

### Q5. Things the user has not thought of

- **Per-investor cap and self-declaration** (*legally required*, [AltFG § 3a](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)):
  - **The cap:** at most €5,000 per investor **per Emission** within any 12 months.
  - **Exemptions:** professional investors under the AIFMG, and legal persons that are not consumers. A Verein that runs no business is a consumer under KSchG § 1, so it is **not** exempt. *Our reading.*
  - **Above €5,000:** only if the investor, at the latest when the contract is signed, gives the **issuer** (or platform) a **separate declaration** that the amount is at most twice their average monthly net income over 12 months, or at most 10 % of their financial assets. Since 2018 the declaration goes to the issuer, "anstatt wie bislang gegenüber dem Prüfer" ([ErläutRV 187, 5](https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf)).
  - **Ban:** no commitment to buy more later beyond €5,000, and **no instalment plans longer than 12 months** (§ 3a Abs 3). This applies with or without a declaration.
  - **Consequence of a breach:** an administrative fine under § 6. The issuer does not leave the AltFG (ErläutRV 187, 5).
- **Withdrawal rights** (consumers only):
  - AltFG § 4 Abs 7: if the information package was not received before signing, the consumer can withdraw until two weeks after receiving the missing information *and* being told about the right. KMG § 21 Abs 3, 5, 6 apply by analogy: written form, sending in time suffices, and no deviation to the consumer's detriment ([KMG 2019 § 21](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). *Clear in law.*
  - **FAGG §§ 18a–18d** replaced the old FernFinG (no longer in RIS on 03.12.2026). They apply to distance contracts for "Finanzdienstleistungen" (including any service relating to "Geldanlage") between an Unternehmer and a consumer **concluded after 30 September 2026** ([FAGG §§ 1a, 3 Z 3a, 18a–18d, 20 Abs 5](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20008847)). What they require:
    - pre-contract information on a durable medium;
    - a 14-day withdrawal right without reasons;
    - a reminder 1–7 days after signing if the information came less than a day before;
    - "angemessene Erläuterungen";
    - an online "Vertrag widerrufen" function if the contract is concluded through an online interface (§ 13a);
    - refunds within 30 days;
    - fines up to €1,450 (§ 19).

    A GmbH running an enterprise is an Unternehmer even without profit motive ([KSchG § 1 Abs 2](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002462&Paragraf=1)). Whether *borrowing* from a consumer counts as the issuer providing a "Finanzdienstleistung" is not settled. The 2015 AltFG Materialien assumed the FernFinG could apply alongside the AltFG ([ErläutRV 628, 4](https://www.parlament.gv.at/dokument/XXV/I/628/fname_415867.pdf)). *Unclear, our reading: assume it applies to contracts concluded only by email or post.*
  - **KSchG § 3:** a consumer who signs outside the issuer's business premises (for example at a Hausfest stand) may withdraw within 14 days, or 12 months and 14 days without written notice of the right. The right does not exist if the consumer initiated the contact or there were no prior talks ([KSchG § 3](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002462&Paragraf=3)). *Clear in law; whether a given campaign event qualifies is fact-dependent.*
- **Advertising** (*legally required*): advertisements must be recognisable as such, not incorrect or misleading, and consistent with the information package ([AltFG § 4 Abs 8](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241)). Material information given to particular groups must go to all groups the offer is aimed at ([KMG 2019 § 4 Abs 1, 5](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729)). The sheet itself must warn clearly about total-loss risk and must not hide warnings (AltFG § 4 Abs 1 Z 1). Consumer bodies enforce this with injunctions: the Bundesarbeitskammer sued an issuer of qualified subordinated loans under the UWG ([OGH 4 Ob 47/16i](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20160712_OGH0002_0040OB00047_16I0000_000)), and the VKI sued over contract terms ([OGH 4 Ob 110/17f](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20170824_OGH0002_0040OB00110_17F0000_000)). Under the KMG the FMA has fined advertising breaches in a qualified-subordinated-loan offer; on appeal the total was set at €60,000 ([BVwG W107 2151963-1](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Bvwg&Dokumentnummer=BVWGT_20180622_W107_2151963_1_00)).
- **Website publication** (*legally required* above €250k):
  - Everything goes on "ihrer Website auf einem dauerhaften Datenträger", meaning downloadable files.
  - The **information sheet and the contract terms** must be accessible without registration, fee or disclaimer.
  - The Jahresabschluss and Geschäftsplan are not covered by the no-registration rule. *Our reading*: a login for those is tolerable; the 2015 Materialien suggested a password-protected area for ongoing information.
  - SchloR's link (direktkredit.habidat.org/schlor) redirects to a login page, so make sure the sheet and contract terms are public elsewhere.
  - Bikes and Rails hands out its AltFG documents only after a name/email form ([Bikes and Rails](https://www.bikesandrails.org/wp/direktkredit/), secondary). That form is a registration the AltFG forbids for the sheet and terms (*our reading*).
- **Record keeping:**
  - Loan contracts and booking records: seven years ([UGB § 212](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001702&Paragraf=212); [BAO § 132](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10003940&Paragraf=132)).
  - AML records: five years after the relationship ends, then delete (GewO § 365y).
  - Proof of delivery: as long as a withdrawal or liability claim is possible. *Our reading*: for the life of the loan plus the limitation period.
- **Cross-border lenders:** German residents lending to an Austrian project are subject to German law if the offer is made in Germany (VermAnlG; BaFin's view on Einlagengeschäft). We did not research this. Soliloan already models the German Bagatellgrenze (`deInvestmentActCompliance`, `InvestmentType`). The EEA-wide counting in KMG § 3 Abs 1 Z 3 means German money counts towards the Austrian €2M as well.
- **Tax:**
  - Interest on private loans "denen kein Bankgeschäft zu Grunde liegt" does not get the 27.5 % special rate ([EStG § 27a Abs 2 Z 1](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004570&Paragraf=27a)), and no KESt is withheld ([EStG § 93 Abs 1](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004570&Paragraf=93)).
  - The **GmbH does not withhold**. The lender declares the interest at their progressive rate.
  - Employees must file a return only if their other income exceeds €730 ([EStG § 41 Abs 1 Z 1](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004570&Paragraf=41)).
  - German lenders: not researched (double taxation treaty).
  - *Clear in law for Austrian residents.*
- **KSchG and transparency of the subordination clause:** a qualified subordination clause in consumer contracts is constitutive of the contract type, so not subject to § 879 Abs 3 ABGB review ([RS0131613](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJR_20170824_OGH0002_0040OB00110_17F0000_001)). It is not surprising under § 864a ABGB if the contract is called a Nachrangdarlehen and the clause sits under its own heading. The wording "solange und soweit … Grund für die Eröffnung eines Insolvenzverfahrens herbeiführen würde" is transparent under § 6 Abs 3 KSchG, and the test considers the whole company, including other due subordinated loans ([OGH 3 Ob 228/22h](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20230525_OGH0002_0030OB00228_22H0000_000); likewise [9 Ob 101/22a](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20230531_OGH0002_0090OB00101_22A0000_000)). In the VKI case, side clauses fell: early-exit penalties, registered-letter-only notice ([4 Ob 110/17f](https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20170824_OGH0002_0040OB00110_17F0000_000)). Keep side clauses simple. In court, **the issuer must prove** that repayment would cause insolvency (3 Ob 228/22h Rz 36), so keep liquidity records. *Clear in law.*
- **EU Crowdfunding Regulation:** irrelevant without a platform (2.1).
- **Onward lending:** SchloR's contract names "Ausleihungen an andere gleichartige Projekte" as a purpose. Lending money is itself a banking business when done "gewerblich" ([BWG § 1 Abs 1 Z 3](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004827&Paragraf=1)). Combined with taking repayable funds from the public, it matches the CRR credit-institution profile in BWG § 98 Abs 1. Have a lawyer look at this before using it. *Unclear, our reading.*

---

## 4. Liability and penalty matrix

Likelihood is our judgement, based on what we could find: no AltFG penalty decisions in the RIS case-law databases (searched Lvwg, Vwgh and Justiz for "AltFG" and "Alternativfinanzierungsgesetz" on 03.12.2026); the court cases listed above; and the FMA cases under KMG and BWG.

| Risk | Legal basis | Max penalty / consequence | Who | Realistic likelihood | Mitigation (app support in brackets) |
| --- | --- | --- | --- | --- | --- |
| Information package not checked, not published, not sent to the VKI or investor, out of date | AltFG § 4 Abs 1, 2, 4, 9; § 6 | €30,000 per offence (BVB) | Each GF (VStG § 9); GmbH jointly liable | **Low** for a fine (no published cases; BVB rarely acts without a complaint). **Medium** that it surfaces in a dispute, because the VKI receives every sheet | Prüfer before use; publish; VKI; version log (Infopaket versions, delivery log) |
| Lender withdraws because the package was not received before signing | AltFG § 4 Abs 7; KMG § 21 | Repay the contribution on request (*our reading*: the restitution claim may not be subordinated). Open-ended until 2 weeks after delivery and notice | GmbH | **Low per lender, high impact in a crisis**: lenders look for exits exactly when liquidity is short | Deliver and log before signing; send a late package with withdrawal notice to close the window (delivery proof, warnings) |
| FAGG distance-contract withdrawal (contracts from 1.10.2026) | FAGG §§ 18a–18c, 19 | 14-day withdrawal; up to 12 months 14 days without information; fines up to €1,450 | GmbH; GF under VStG § 9 | **Low–medium** if applicable (applicability unclear) | FAGG information plus reminder; withdrawal workflow; online withdrawal button if signing online |
| Investor cap exceeded without a valid declaration; instalment plan over 12 months | AltFG § 3a; § 6 | €30,000 per offence | GF; GmbH jointly | **Low** fine risk; easy to prove from records | Cap check per Emission; separate declaration record; block long savings plans |
| AML failures (no ID, no risk assessment, no records) | AltFG § 4 Abs 5, 6; GewO §§ 365m ff; § 6 | €30,000 per offence; reporting duties | GF; GmbH | **Low**; higher if a lender's funds turn out criminal | ID check record, retention timers, PEP flag, written risk assessment template |
| Threshold breach: offer must have had a prospectus | KMG 2019 § 2, § 10 Abs 1 Z 1; AltFG § 3 | FMA fine up to €100,000; Unterlassung under the UWG by consumer bodies/competitors | GF (VStG § 9); GmbH | **Low–medium** for SchloR-type open-ended €5M offers (see 2.4); low once Emissionen are capped | Threshold engine with forecasting; capped Emissionen |
| Misleading advertising | AltFG § 4 Abs 8 (BVB); UWG; KMG § 4 if prospectus-obligated | €30,000 (AltFG); injunctions and publication costs (UWG); €60,000 FMA in a KMG case | GF; GmbH | **Low** for idealistic projects with sober material; higher with "sicher"-type claims | Template blocks with standard risk warnings; consistency check against the sheet |
| Unlicensed deposit-taking (subordination missing or ineffective) | BWG § 1 Abs 1 Z 1, § 98 Abs 1a (or Abs 1 if also lending); FMABG § 22d | Up to €100,000 (or €5M / 2× benefit); stop-and-repay order with enforcement penalties | GF; GmbH | **Very low** with the standard clause (OGH 4 Ob 110/17f, 3 Ob 228/22h); **high** without it (GEA) | Contract template lint: clause present; no "unconditional repayment" promises in FAQs |
| Civil liability for wrong or incomplete information | ABGB (error, culpa in contrahendo, § 1311 protective-law breach), analogy to KMG § 22 | Damages up to the amount invested plus interest (by analogy to KMG § 22 Abs 6); rescission | GmbH; GF personally only for own torts or protective-law breaches (*unclear*) | **Low** while the project is solvent; **medium** in insolvency (see OLG Wien 1 R 30/26b) | Prüfer; versioning; keep information current; document the basis for figures |
| Insolvency-related crime | StGB §§ 146, 159 | Prison up to 6 months / 1 year, or day-fines (more for higher damages under related paragraphs) | GF | **Very low** for honest projects | Liquidity monitoring; timely Jahresabschluss |
| WiEReG report missing or wrong | WiEReG §§ 5, 6, 15 (until 9.7.2027) | Financial-offence penalties (amounts not extracted) | GF | **Low** | Company-level task, not for the app |

---

## 5. Gap check of SchloR's Infopaket and contract

Documents reviewed: "SchloR Direktkreditmappe" (16 pages, DKK 2024) and "SchloR Direktkreditvertrag 2026" (two-page form). Project facts used: SchloR GmbH (FN 486488z), owned 51 % by the Hausverein and 49 % by habiTAT. Total costs €5.94M. Financing: Direktkredite €2.946M, Direktkredit vereinsintern €0.4M, Stiftungsdarlehen €2.5M, own funds €94k. The sheet itself reports negative equity of €157,220.48 as of the 2022 Jahresabschluss.

### 5.1 Informationsblatt (pages 12–16) against the AltF-InfoV Anlage

| Item (AltF-InfoV) | SchloR | Status |
| --- | --- | --- |
| Risikowarnung (a)–(e) | Present, wording matches | **OK** |
| Teil A (a) identity, ownership, management, contacts | Present (named GFs) | **OK**; update on every GF change (Q1.3) |
| Teil A (b), (c) | Present | **OK**. Contract § 2 also lists "Umschuldung und Ausleihungen an andere gleichartige Projekte", which the sheet does not mention. Coherence gap (§ 4 Abs 9 checks coherence with contract terms) |
| Teil B (a) minimum target **and number of previous AltFG offers** | €3.5M; count missing | **Missing**: the number of offers |
| Teil B (b), (c) deadline / consequences | "laufendes Angebot", target reached | **Risk**: an open-ended offer has no end of offer period (see 2.4, Q2) |
| Teil B (d) maximum offer amount | €5,000,000 | **High risk**: an open offer counts at its offered amount for the €2M / 12 months test and the €5M / 7 years test. A €5M open offer arguably cannot be made under the AltFG (*our reading*, ErläutRV 187) |
| Teil B (e) own funds | €94,400 (financing plan says €94,000) | **Minor inconsistency** |
| Teil B (f) change of Eigenkapitalquote | Computes (equity + Nachrangdarlehen) / other loans = 143 % | **Risk of being misleading**: under the UGB, Nachrangdarlehen are liabilities and the company has negative equity. § 4 Abs 1 Z 1 bans presenting key facts "missverständlich". Show the balance-sheet equity ratio and label any "economic" ratio clearly |
| Teil C: legal structure, insolvency ranking, **Nachschusspflicht** | Clause quoted; Nachschuss not addressed | **Missing**: state "keine Nachschusspflicht" |
| Teil C: negative equity? Bilanzverlust? insolvency in the past 3 years? | Negative equity per **JA 2022** | **Outdated** (JA 2024 or 2025 should be current by Dec 2026); Bilanzverlust and insolvency questions not answered explicitly |
| Teil D (a), (b) | Present | **OK**; "Maßnahmen zur Risikobegrenzung" (the reserve mentioned in the FAQ) missing |
| Teil D (d) oversubscription; (f) collateral | Not addressed | **Add** "keine Besicherung"; oversubscription handling if a maximum stays |
| Teil E (a) rights attached | "Mit den Veranlagungen sind keine Rechte verbunden" | **Misleading**: lenders have repayment, interest, termination and statement rights. Say "keine über Teil D hinausgehenden Rechte (keine Stimm- oder Mitwirkungsrechte)" |
| Teil E (b) restrictions | "-" | **Fill** (subordination; no transfer) |
| Teil F (b) issuer costs | "keine" | **Questionable**: Prüfer, administration and interest costs exist. Estimate in % |
| Teil F (c) where to get more information | direktkredit.habidat.org/schlor (login) | **Check**: the sheet and contract terms must be public without registration |
| Teil F (d) complaint body for consumers | Magistratisches Bezirksamt 11 | **Probably wrong**: that is the penalty authority, not a consumer complaint or ADR body. Ask a lawyer which body to name (*unclear*) |
| **Prüfungsvermerk**: "Geprüft … am [Datum] von [Name, Funktion, Anschrift]" | "Die Informationen befinden sich gerade in Prüfung" | **Non-compliant**: § 4 Abs 1 Z 1 requires *checked* information when the offer is published |
| Hinweis on further documents | Present | **OK**; make sure the current JA, Geschäftsplan and terms are really published |
| Rest of the Mappe (FAQ, plans) = advertising and Geschäftsplan | "Nachrangigkeit ist vom Gesetzgeber … vorgeschrieben"; "nur ein Projekt Insolvenz" | **Tone down**: the law does not prescribe subordination, it is the way to avoid Einlagengeschäft. Third-party track-record claims must be accurate (§ 4 Abs 8) |

### 5.2 Kreditvertrag 2026

| Clause | Finding | Status |
| --- | --- | --- |
| § 1 "überwiesen oder bar eingezahlt" | Cash allowed | **Risk**: AML trail; recommend transfer only |
| § 2 purpose incl. "Ausleihungen an andere gleichartige Projekte" | Onward lending | **Lawyer check** (BWG § 1 Abs 1 Z 3, § 98 Abs 1) and coherence with the sheet |
| § 3, § 4 | Interest credited yearly, no compounding; statements online | **OK**; statements are a contractual promise (Soliloan's Kontomitteilung) |
| § 5 recall with 6 months notice "siehe jedoch Klauseln weiter unten" | Subject to § 6 | **OK** |
| § 6 Nachrangigkeit | Wording essentially the one upheld in OGH 3 Ob 228/22h; its own heading | **OK**. The sentence "nicht im Rahmen eines Gewerbes … nicht Einlagen" has no legal effect (VwGH 2013/17/0242). Harmless, but the clause carries no weight |
| § 7 Rücktrittsrecht | Reproduces AltFG § 4 Abs 7 | **OK, incomplete**: no FAGG § 18b notice for contracts concluded by email or post after 30.9.2026; no KSchG § 3 notice for contracts signed at events (*our reading*, Q5) |
| "Bei Darlehenssumme über 5.000 €" declaration addressed to the Prüfer | Declaration given to the § 4 Abs 9 Prüfer, who gets a contract copy | **Outdated**: since 2018 the declaration goes to the **issuer** (ErläutRV 187, 5). The threshold is the sum per Emission within 12 months, not per contract. Use a separate signed form kept by the GmbH |
| Missing: investor ID check | Name, address, IBAN only | **Gap**: AltFG § 4 Abs 6 and GewO § 365p (official photo ID) |
| Missing: confirmation of which Infopaket version was received, and when | — | **Gap**: the key evidence against § 4 Abs 7 withdrawals |
| Missing: data protection notice | — | Not researched (GDPR Art. 13 information is due when data is collected) |

### 5.3 Thresholds applied to SchloR (*our reading, needs a lawyer*)

- Outstanding Direktkredite are about €3.35M (including €0.4M "vereinsintern"; whether that tranche came from a public offer is unknown). That is below €5M, **but** the current open offer counts at its maximum of €5M under the Materialien's method.
- Fix: end the perpetual offer and start, for example, "Emission 2027" with a maximum such that outstanding (~€3.35M) + maximum ≤ €5M (so ≤ ~€1.65M) and money raised in the previous 12 months + maximum < €2M.
- Give it a fresh, checked information sheet based on the latest Jahresabschluss, send it to the VKI, publish it, and use an updated contract.

---

## 6. Implications for Soliloan

### 6.1 What the app already has

- **Projekt** with `Configuration` (address, IBAN, `country`, `deInvestmentActCompliance`).
- **Kreditgeber\*in** (`Lender`: `type` PERSON / ORGANISATION, `country`, `notificationType`, files, notes).
- **Kredit** (`Loan`: `signDate`, `amount`, `contractStatus`, savings-plan fields, `investmentTypeId`).
- **Zahlung** (`Transaction`: `paymentType` incl. CASH, `lenderNotifiedAt`).
- **Anlageart** / Bagatellgrenze for German projects (`InvestmentType`, `LimitationType`).
- **Benachrichtigungen** on the dashboard (`src/lib/dashboard/notifications/compute-notifications.ts`).
- **Export** as immutable snapshots (ADR 0006).
- `File` per lender or loan (no project-level file).
- `CommunicationTemplate` (EMAIL / DOCUMENT, `isPublic` for the lender portal).
- `Change` audit log.
- **Kontomitteilung**.

There is no concept of an Emission, no project-level documents, and no delivery log beyond `Transaction.lenderNotifiedAt`.

New domain terms this implies (raise via `domain-modeling` before naming code): **Emission** (an offer with period and maximum), **Informationsblatt** / **Infopaket-Version**, **Prüfvermerk**, **Anlegererklärung** (§ 3a declaration), **Zustellnachweis** (proof of delivery), **Rücktritt**. The existing Anlageart is a German-law grouping by interest rate. AT thresholds group by Emission instead, so do not reuse `InvestmentType` for it.

### 6.2 Requirement → capability

Labels: **R** = legally required (for AT projects in the AltFG regime), **RR** = risk reduction, **N** = nice to have.

| # | Requirement (source) | App capability | Label |
| --- | --- | --- | --- |
| 1 | Thresholds per issuer over 12 months / 7 years; open offers count at their maximum (AltFG § 3, § 4; ErläutRV 187) | **Emission** entity per project: name, number, offer start and end, minimum target, maximum amount, regime (≤ €250k / AltFG / other exemption), Genossenschaft flag (€750k). Every Kredit belongs to an Emission | R (data needed to comply) |
| 2 | Same | **Threshold engine** in `src/lib/` (pure, tested): rolling 12-month total (open = maximum, closed = raised), 7-year outstanding + open maxima, EEA scope. **Benachrichtigungen** when (a) creating or editing an Emission whose maximum breaks a limit, (b) intake approaches €250k (information duties start), (c) outstanding approaches €5M | R |
| 3 | € 5,000 per investor per Emission per 12 months; separate declaration; exemptions (AltFG § 3a) | `Lender.isConsumer` (don't infer from ORGANISATION). Check new Kredite and Einzahlungen against the rolling sum. Store **Anlegererklärung** (type: 2× income / 10 % assets, date, signed file) and block or warn if signing is above €5k without one dated on or before `signDate` | R |
| 4 | No instalments over 12 months; no commitment to buy more (AltFG § 3a Abs 3) | For AT AltFG Emissionen, block **savings contracts** (`isSavingsContract`) whose deposit schedule runs past 12 months, or whose total commits the lender beyond €5k without a declaration | R |
| 5 | Information package, publication, updates (AltFG § 4 Abs 1, 4; AltF-InfoV) | **Infopaket versions** per Emission, stored immutably like an Export: Informationsblatt PDF, Jahresabschluss or Eröffnungsbilanz, Geschäftsplan, contract terms, version number, valid-from, change summary. Optional structured Informationsblatt editor that follows the AltF-InfoV sections (A–F) and flags empty mandatory fields (e.g. "Zahl der Angebote", "Nachschusspflicht") | R (storage, versioning); N (editor) |
| 6 | Checked information (AltFG § 4 Abs 9) | **Prüfvermerk** per version: Prüfer name, function, address, date, confirmation file; independence checkbox. Block "publish" or "send to new lenders" for unchecked versions | R |
| 7 | VKI on the day of the offer (§ 4 Abs 2) | Checklist step with date and proof (email or receipt file) per Emission (and per version, conservatively) | R |
| 8 | Website publication without registration (§ 4 Abs 1) | **Public page per Emission** (no login) with current and previous versions as downloads; or an export bundle for the project's own website. Record publication date and URL | R if the project uses it as its website; otherwise RR |
| 9 | Delivery before signing (§ 4 Abs 2, 7) | **Zustellnachweis**: for every Kredit and every top-up, record which Infopaket version was sent, how, and when. Warn if `signDate` < delivery or missing. Show "Rücktritt window open" on the Kredit. Action "send current package + Rücktrittsbelehrung" to close the window (two weeks after delivery). Reuse the email pipeline (`src/lib/email.ts`) and store sent-message proof | R |
| 10 | Revision triggers (Q1.3, Q1.4) | Benachrichtigungen: "new Jahresabschluss year not uploaded", "GF or ownership changed since last version", "Infoblatt older than 12 months" | RR |
| 11 | Existing lenders and revisions (Q1.1) | Optional "notify all lenders of new version" bulk email with a link. **No acknowledgement needed** | N |
| 12 | Investor identification and AML (AltFG § 4 Abs 5, 6; GewO §§ 365n1, 365p, 365s, 365y) | Per Kreditgeber\*in: ID check record (document type, check date, checked by, copy stored with restricted access), PEP flag, beneficial owner for organisations. Per project: risk-assessment document. **Retention timer**: delete AML copies five years after the last Kredit closes. Block activating a Kredit without an ID check for AT AltFG Emissionen | R |
| 13 | Withdrawals (AltFG § 4 Abs 7; FAGG §§ 18a–18d; KSchG § 3) | Record **Rücktritt** (legal basis, received date) → repayment Zahlung due within 30 days (FAGG). For contracts concluded at a distance: FAGG information template and automatic **reminder email 1–7 days after signing** when the information came less than a day before. If Soliloan ever lets lenders sign online: the "Vertrag widerrufen" function (FAGG § 13a) | R for distance contracts (applicability unclear); otherwise RR |
| 14 | Advertising consistency (§ 4 Abs 8) | Predefined template blocks with the AltF-InfoV risk warning; flag templates that mention interest without the risk block | RR |
| 15 | Cash (Q4) | Benachrichtigung or warning on `paymentType = CASH` for AT projects | RR |
| 16 | Subordination proof (OGH 3 Ob 228/22h Rz 36) | Liquidity view: notified repayments due in the next 6 months vs. bank balance (already partly available via Bankanbindung). Export a dated snapshot when a repayment is deferred under the subordination clause | RR |
| 17 | Cross-border (DE lenders; KMG EEA scope) | Warning when an AT Emission takes money from non-AT residents; include it in EEA totals | RR |
| 18 | Tax | Kontomitteilung text: "keine KESt; Zinsen sind in der Einkommensteuererklärung anzugeben" | N |
| 19 | Sanctions | Optional name screening on creating a Kreditgeber\*in | N |
| 20 | Audit trail | Extend the `Change` audit log to Emission, Infopaket version, delivery, declaration and ID-check entities | RR |

Implementation notes for the team:

- Most of this touches schema, documents to Kreditgeber\*innen and email, which is **lane L** on the [risk list](../agents/risk-list.md).
- Project-level documents need a new storage model, because `File` requires `lenderId`.
- Threshold maths belongs in `src/lib/` as a pure module with tests.

### 6.3 Challenges to the proposed features

- **"Small projects < €250k: nothing required"**: no. Below €250k per 12 months, Soliloan should still enforce the €5k cap and declaration, the instalment ban, investor ID and AML records. The threshold is per 12 months of issuance (with open offers at their maximum), not the project's total size. A €1M project that raises €200k a year in capped Emissionen stays below it.
- **"250k up to 2M €/year (5M max): manage the Informationsblatt"**: right regime, but "per year" means rolling 12 months, including open offers at their offered maximum, and "5M max" means outstanding plus open offers over the 7-year observation period. The app must model Emissionen to compute this.
- **"Store the Infopaket with revisions"**: required in substance; add the Prüfvermerk, VKI proof and publication proof per version.
- **"Send revisions to lenders and have them acknowledge receipt"**: the law asks something different. *Existing* lenders need not receive revisions, and acknowledgement adds nothing. *New* lenders (and top-ups) must receive the current version **before signing**, and the issuer must be able to prove it. Build proof of delivery tied to `signDate`, not an acknowledgement workflow. A bulk "new version published" mail is optional.
- **"Multiple Emissionen per project(?)"**: yes, and it is the central feature. Without it the thresholds cannot be computed, and ongoing projects drift out of the AltFG.
- **"Money-laundering rules(?)"**: yes, through AltFG § 4 Abs 5/6 and the GewO (not the FM-GwG): ID check, PEP, risk assessment, retention and deletion.
- **Prospectus-obligated projects out of scope**: agreed. The threshold engine should still **warn** before a project crosses into that regime.
- **Missing from the list:** savings-plan restriction (§ 3a Abs 3), withdrawal-right tracking (AltFG / FAGG / KSchG), cash warning, public page without login, contract-template checks (subordination clause present; declaration addressed to the issuer).

---

## 7. Open questions for a lawyer, the FMA or the ministry

Questions (each with the reading in this note to confirm or reject):

1. **Open-ended offers:** does a "laufendes Angebot" with a €5M maximum count at €5M for § 3 Abs 1 Z 1 and Z 2? Is a revolving offer one Emission? (Our reading: yes; restructure into capped Emissionen.)
2. **Seven-year window:** do loans raised more than seven years ago but still outstanding count towards the €5M?
3. **Rollovers and extensions:** does re-lending after repayment, a top-up, or a contract extension without new money count as issuance (§ 3, § 4) and against the investor's €5k (§ 3a)?
4. **Re-check and VKI for revisions:** must each changed information sheet get a new § 4 Abs 9 Prüfvermerk, and must the VKI receive revisions?
5. **AML scope for small issuers:** how much of GewO §§ 365m ff applies (photo-ID copy for every €500 lender? simplified due diligence?), also below €250k?
6. **FAGG §§ 18a ff:** do they apply to an issuer borrowing from consumers by email or post (contracts after 30.9.2026)?
7. **Onward lending** to other habiTAT projects: is it Kreditgeschäft under BWG § 1 Abs 1 Z 3? Does it change the BWG § 98 exposure?
8. **Eigenkapitalquote** in Teil B(f): may qualified subordinated loans be presented as quasi-equity?
9. **Teil F(d) complaint body:** which body should be named?
10. **"Vereinsintern" loans:** are loans from Verein members part of the public offer and its thresholds?
11. **Restitution after withdrawal:** is the claim after an AltFG § 4 Abs 7 withdrawal subordinated?
12. **Prüfer independence:** may the GmbH's regular Steuerberater act as § 4 Abs 9 Prüfer?

Where to ask:

- **FMA** (competent for BWG and KMG questions such as Einlagengeschäft, prospectus duty, Emissionskalender, not for AltFG enforcement). The Kontaktstelle FinTech and the form "Rechtsanfragen zu Geschäftsmodellen" accept written enquiries from unlicensed businesses. The FMA does not answer abstract questions or give advice. Describe the concrete model, attach the contract and information sheet, and say which part you think might need a licence or prospectus and why ([FMA Kontaktstelle FinTech](https://www.fma.gv.at/kontaktstelle-fintech-sandbox/fintechnavigator/kontaktstelle-fintech/); [FMA Rechtsanfragen zu Geschäftsmodellen](https://www.fma.gv.at/banken/konzessionierung/rechtsanfragen-zu-geschaeftsmodellen/)). These pages were only visible as search snippets, because fma.gv.at blocked automated access. Check the current form before submitting.
- **Ministry (BMWET)**, which drafted the AltFG: Abteilung Wettbewerbspolitik und -recht, wettbewerbspolitik@bmwet.gv.at ([BMWET AltFG page](https://www.bmwet.gv.at/Ministerium/Rechtsvorschriften/Wirtschaftsrecht/Alternativfinanzierungsgesetz-.html)). Suited to questions 1–5. Answers are not binding.
- **Enforcement authority:** the Bezirksverwaltungsbehörde (in Vienna, the Magistrat).
- **Lawyer:** a Kapitalmarktrecht lawyer for questions 6–12 and for redrafting the sheet and contract. habiTAT could commission one review for all member projects.

Keep written answers. They support the "no fault" defence under VStG § 5 (*our reading*).

---

## 8. Sources

All accessed 2026-12-03.

### Primary: statutes and regulations (RIS, consolidated versions as of 03.12.2026)

- Alternativfinanzierungsgesetz (AltFG), BGBl. I Nr. 114/2015 idF BGBl. I Nr. 225/2021: https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241
- Alternativfinanzierungs-Informationsverordnung (AltF-InfoV), BGBl. II Nr. 242/2015 idF BGBl. II Nr. 264/2018: https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009263
- Kapitalmarktgesetz 2019 (KMG 2019), idF BGBl. I Nr. 27/2026: https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20010729
- Bankwesengesetz (BWG) § 1: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004827&Paragraf=1 ; § 98 (idF BGBl. I Nr. 93/2026, in force 30.10.2026): https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004827&Paragraf=98
- Gewerbeordnung 1994 §§ 365m–365z, e.g. § 365p: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10007517&Paragraf=365p (also 365n1, 365o, 365q, 365s, 365t, 365w, 365y via the same URL pattern)
- Finanzmarkt-Geldwäschegesetz (FM-GwG) §§ 1, 2: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009769&Paragraf=1
- Wirtschaftliche Eigentümer Registergesetz (WiEReG) §§ 6, 15 (repealed effective 10.07.2027 by BGBl. I Nr. 94/2026): https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009980&Paragraf=6
- Verwaltungsstrafgesetz 1991 (VStG) §§ 5, 9, 31: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10005770&Paragraf=9
- Fern- und Auswärtsgeschäfte-Gesetz (FAGG) idF BGBl. I Nr. 59/2026 (§§ 1a, 13a, 18a–18d, 19, 20): https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20008847 (the former Fern-Finanzdienstleistungs-Gesetz is no longer in force; it is listed in RIS for 01.01.2025 but not for 03.12.2026)
- Konsumentenschutzgesetz (KSchG) §§ 1, 3: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002462&Paragraf=3
- Einkommensteuergesetz 1988 §§ 27a, 41, 93: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10004570&Paragraf=27a
- Unternehmensgesetzbuch (UGB) §§ 212, 221, 268, 277: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001702&Paragraf=221
- Bundesabgabenordnung (BAO) § 132: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10003940&Paragraf=132
- Strafgesetzbuch (StGB) §§ 146, 159: https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10002296&Paragraf=159
- Not reached: Regulation (EU) 2020/1503 on EUR-Lex (automated access refused); used only through AltFG § 3 and KMG § 26a.

### Primary: Gesetzesmaterialien (parlament.gv.at)

- ErläutRV 628 BlgNR 25. GP (AltFG 2015), Erläuterungen: https://www.parlament.gv.at/dokument/XXV/I/628/fname_415867.pdf
- ErläutRV 187 BlgNR 26. GP (KMG/AltFG amendment 2018), Erläuterungen: https://www.parlament.gv.at/dokument/XXVI/I/187/fname_698402.pdf ; Textgegenüberstellung: https://www.parlament.gv.at/dokument/XXVI/I/187/imfname_698403.pdf

### Primary: case law (RIS Judikatur)

- OGH 12.07.2016, 4 Ob 47/16i (qualified subordinated loan = Veranlagung; BAK v. issuer, UWG): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20160712_OGH0002_0040OB00047_16I0000_000
- OGH 24.08.2017, 4 Ob 110/17f (VKI Verbandsklage; subordination clause outside § 879 Abs 3; no Einlagengeschäft): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20170824_OGH0002_0040OB00110_17F0000_000 ; Rechtssatz RS0131613: https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJR_20170824_OGH0002_0040OB00110_17F0000_001
- OGH 25.05.2023, 3 Ob 228/22h (clause transparent under § 6 Abs 3 KSchG; burden of proof on issuer): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20230525_OGH0002_0030OB00228_22H0000_000
- OGH 31.05.2023, 9 Ob 101/22a (same line): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20230531_OGH0002_0090OB00101_22A0000_000
- OLG Wien 26.03.2026, 1 R 30/26b (investor claims against platform and former GFs incl. alleged AltFG breaches; procedural only): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Justiz&Dokumentnummer=JJT_20260326_OLG0009_00100R00030_26B0000_000
- VwGH 29.11.2013, 2013/17/0242 (shoe and furniture GmbH, 195 lenders, ~€2.98M: unlicensed Einlagengeschäft; FMA stop order): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Vwgh&Dokumentnummer=JWT_2013170242_20131129X00 (Rechtssätze X01–X09)
- BVwG 22.06.2018, W107 2151963-1 (KMG advertising breaches in a qualified-subordinated-loan offer; €60,000): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Bvwg&Dokumentnummer=BVWGT_20180622_W107_2151963_1_00
- BVwG 02.03.2020, W107 2176622-1 (KMG penalty, €60,000; bond issuer): https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=Bvwg&Dokumentnummer=BVWGT_20200302_W107_2176622_1_00
- Searched without result (03.12.2026): RIS Lvwg and Vwgh for "AltFG" and "Alternativfinanzierungsgesetz", i.e. no published AltFG penalty decisions found.

### Secondary (to find primary sources or show practice)

- BMWET, Alternativfinanzierungsgesetz (overview, contact): https://www.bmwet.gv.at/Ministerium/Rechtsvorschriften/Wirtschaftsrecht/Alternativfinanzierungsgesetz-.html
- FMA, Kontaktstelle FinTech: https://www.fma.gv.at/kontaktstelle-fintech-sandbox/fintechnavigator/kontaktstelle-fintech/ ; Rechtsanfragen zu Geschäftsmodellen: https://www.fma.gv.at/banken/konzessionierung/rechtsanfragen-zu-geschaeftsmodellen/ ; FMA AltFG page (EN): https://www.fma.gv.at/en/?p=8748 ; FMA "Informationen zu Nachrangdarlehen" (cited in ErläutRV 187): https://www.fma.gv.at/fma-themenfokusse/informationen-zu-nachrangdarlehen/ ; FMA, Auslegungshinweise zum Einlagengeschäft (June 2015, cited in OGH 4 Ob 110/17f): https://www.fma.gv.at/wp-content/plugins/dw-fma/download.php?d=2394. **All fma.gv.at pages returned HTTP 403 to automated requests; content is known only from search-result snippets and from the court and parliamentary citations above.**
- Falter, "Österreich vs. Heini: eins zu null", 22.01.2014 (Staudinger fined €2,000): https://www.falter.at/zeitung/20140122/oesterreich-vs-heini-eins-zu-null
- Bikes and Rails, Direktkredit page (named Emission "Support BnR 2025-2028"; documents behind a form): https://www.bikesandrails.org/wp/direktkredit/
- Willy\*Fred, DK-Kit 2024.09 (older Informationsblatt structure; emission capped below €1.5M; tax note): https://willy-fred.org/wp-content/uploads/2025/02/2024.09_DK_KIT.pdf
- habiTAT (links to member projects' Direktkredit pages): https://habitat.servus.at/
- SchloR documents (provided by the user, not public sources): "SchloR Direktkreditmappe" (DKK 2024) and "SchloR Direktkreditvertrag 2026".
