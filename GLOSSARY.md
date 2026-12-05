# SoliLoan

SoliLoan is the context for running a direct-credit (Direktkredit) project: the people, contracts, and money in that project, and the emails and documents generated from them.

Each term is German, because the app and its users are. Tickets, PRs, docs and UI copy use the German term. Code is in English: identifiers, file names, translation keys and stored keys use the term under _English_, and the name in backticks where the code already has one. _Avoid_ lists synonyms in either language.

## Language

### Users and roles

**Admin**:
A user who may see and change everything in every project. Plural: Admins.
_English_: admin (`User.isAdmin`)
_Avoid_: Administrator*in, Superuser

**Verwalter*in**:
A user who manages one or more projects and sees only those projects' data. Plural: Verwalter*innen.
*English*: manager (`User.managerOf`)
*Avoid*: Projektmanager, Manager*in

### Credit

**Kredit**:
A loan in a direct-credit project.
_English_: loan (`Loan`)
_Avoid_: Darlehen

**Kreditgeber*in**:
A person or organization that provides a Kredit. Plural: Kreditgeber*innen.
_English_: lender (`Lender`)
_Avoid_: Darlehensgeber, Kreditgeber

**Kreditkonto**:
A Kreditgeber*in's combined position in the project across their Kredite.
_Avoid_: Konto, Bankkonto

**Account**:
A person's login to the app, with their email and password. A Kreditgeber*in may exist without one.
_English_: account (`User` with a password)
_Avoid_: Konto, Zugang, Benutzerkonto

**Kreditvertrag**:
The contract for one Kredit.
_English_: loan contract (stored on `Loan`)
_Avoid_: Darlehensvertrag

**Kreditbetrag**:
The principal amount of a Kredit.
_English_: loan amount (`Loan.amount`)
_Avoid_: Darlehensbetrag

**Kreditlaufzeit**:
The contractual length of a Kredit, from the day the contract is signed until that contract ends. A Kredit that ends by notice has no fixed Kreditlaufzeit.
_Avoid_: Gesamtlaufzeit, Laufzeit

**Bisherige Kreditlaufzeit**:
How long a Kredit has already run, from the first deposit until repayment, or until today while the Kredit is still running.
_Avoid_: Kreditlaufzeit, Restlaufzeit

**Kündigungsart**:
How a Kredit is agreed to end: on a fixed date, after a fixed duration, or by a notice period.
_Avoid_: Kündigungstyp, Kündigungsmodalität

**Kündigungsfrist**:
The notice period of a Kredit that can be ended by notice.
_Avoid_: Kündigungsdauer

**Fälligkeitsdatum**:
The date a Kredit falls due for repayment.
_Avoid_: Rückzahlungsfrist, Endedatum

**Rückzahlungsdatum**:
The date a Kredit was actually repaid.
_Avoid_: Fälligkeitsdatum

**Ansparvertrag**:
A Kredit whose Kreditbetrag is paid in scheduled rates.
_Avoid_: Sparvertrag

**Kreditvorlage**:
A preset of terms for new Kredite in a project: fixed values and allowed ranges. A Kredit takes copies of its values; changing a Kreditvorlage doesn't change existing Kredite.
_English_: loan template (`LoanTemplate`)
_Avoid_: Vorlage (means document templates), Kreditprodukt, Kreditangebot

**Kontonummer**:
The number that identifies a Kreditgeber*in within a project; all their Kredite are booked under it. It is not a bank account number or IBAN.
_English_: lender number (`Lender.lenderNumber`)
_Avoid_: Kreditgebernummer

**Kreditnummer**:
The number that identifies one Kredit within a project.
_English_: loan number (`Loan.loanNumber`)
_Avoid_: Vertragsnummer

**Anlageart**:
A category of Kredite grouped for compliance with the Bagatellgrenze, identified by its interest rate.
_English_: investment type (`InvestmentType`)
_Avoid_: Anlageform

**Kontomitteilung**:
A yearly document for one Kreditgeber*in listing their Kredite, Zahlungen and interest for one year.
_English_: account notification (`ExportType.ACCOUNT_NOTIFICATIONS`)
_Avoid_: Kontoauszug, loan statement

**Bagatellgrenze**:
The limit under § 2 VermAnlG (at most 20 units, or €100,000 within twelve months) up to which an Anlageart needs no prospectus.
_English_: exemption limit (`InvestmentType.limitationType`)
_Avoid_: VermAnlG-Limit

### Emissionen (AltFG)

**Emission**:
One public offer of Kredite under the Austrian AltFG, with an offer period and a maximum amount. Plural: Emissionen.
_English_: offering (`Offering`)
_Avoid_: Angebot, Kampagne, Anlageart

**Angebotszeitraum**:
The days on which an Emission takes Kredite, from its Angebotsbeginn to its Angebotsende. An Emission is open while its Angebotszeitraum runs; one without an Angebotsende stays open.
_English_: offer period (`Offering.offerStart`, `Offering.offerEnd`)
_Avoid_: Laufzeit (the term of a Kredit), Zeichnungsfrist

**Höchstbetrag**:
The most an Emission may take in, as the sum of the Kreditbeträge of its Kredite over its whole Angebotszeitraum; the Informationsblatt calls it the Höchstangebotssumme. While the Emission is open, it is what counts towards the AltFG limits.
_English_: maximum amount (`Offering.maximumAmount`)
_Avoid_: Emissionsvolumen, Obergrenze

**Mindestbetrag**:
The amount an Emission aims to take in at least; the Informationsblatt calls it the Mindestziel. It does not count towards the AltFG limits.
_English_: minimum amount (`Offering.minimumAmount`)
_Avoid_: Fundingschwelle, Zielbetrag

**Verwendungszweck**:
What the Kredite of an Emission finance, as the Informationsblatt and the Kreditvertrag state it. Not the payment reference of a bank booking.
_English_: loan purpose (`Offering.loanPurpose`)
_Avoid_: Mittelverwendung, Projektzweck

**Infopaket**:
The documents an Emission must give each Kreditgeber*in before they sign: Informationsblatt, Jahresabschluss, Geschäftsplan and Vertragsbedingungen.
_English_: information package
_Avoid_: Direktkreditmappe, Infomappe

**Informationsblatt**:
The sheet in the Infopaket whose content the AltF-InfoV prescribes and that a Prüfer checks.
_English_: information sheet
_Avoid_: Factsheet, KID

**Infopaket-Version**:
One dated state of an Emission's Infopaket that no longer changes once it is handed out. Plural: Infopaket-Versionen.
_English_: information package version (`InformationPackageVersion`)
_Avoid_: Revision

**Prüfvermerk**:
The record that an independent Prüfer checked the Informationsblatt of an Infopaket-Version for completeness, understandability and coherence, with name, function, address and date.
_English_: audit confirmation (`InformationPackageVersion.auditedAt`)
_Avoid_: Prüfbericht, Testat

**Zustellnachweis**:
The record that a Kreditgeber*in received a given Infopaket-Version, and when.
_English_: proof of delivery (`ProofOfDelivery`)
_Avoid_: Lesebestätigung, Quittung

**Nachtrag**:
One bulk entry that records Zustellnachweise and Anlegererklärungen for existing Kredite from their signed contracts; what it records is marked as nachgetragen.
_English_: backfill batch (`BackfillBatch`)
_Avoid_: Import, Massenänderung

**Empfangsbestätigung**:
A document, separate from the Kreditvertrag, in which a Kreditgeber*in confirms with their signature that they received a given Infopaket-Version. It is the strongest evidence for a Zustellnachweis.
_English_: receipt confirmation
_Avoid_: Empfangsbekenntnis

**Anlegererklärung**:
A Kreditgeber*in's separately signed statement that their Kredite in one Emission above €5,000 within twelve months are at most twice their monthly net income or at most ten percent of their financial assets.
_English_: investor declaration
_Avoid_: Selbstauskunft, 5k-Erklärung

**Verbraucher*in**:
A Kreditgeber*in who lends as a consumer rather than as a business; only Verbraucher*innen are bound by the €5,000 limit and have the AltFG withdrawal right. Plural: Verbraucher*innen.
_English_: consumer
_Avoid_: Privatperson

**Fernabsatz**:
A Kreditvertrag concluded without the Kreditgeber*in and the project meeting in person, only by post, email or other remote means.
_English_: distance contract
_Avoid_: Online-Abschluss, Fernvertrag

### Payments

**Zahlung**:
One booking on a Kredit: money paid in, paid out, or waived.
_English_: transaction (`Transaction`)

**Einzahlung**:
A Zahlung where the Kreditgeber*in pays money into the Kredit.
_English_: deposit (`TransactionType.DEPOSIT`)

**Teilrückzahlung**:
A Zahlung where part of the Kontostand is paid back to the Kreditgeber*in. It is always smaller than the Kontostand on its day.
_English_: partial repayment (`TransactionType.WITHDRAWAL`)

**Rückzahlung**:
An Abschlusszahlung that pays back the whole Kontostand.
_English_: repayment (`TransactionType.TERMINATION`)

**Teilerlassung**:
A Zahlung where the Kreditgeber*in waives part of the Kontostand. It is always smaller than the Kontostand on its day.
_English_: partial waiver (`TransactionType.NOTRECLAIMEDPARTIAL`)

**Erlassung**:
An Abschlusszahlung where the Kreditgeber*in waives the whole Kontostand.
_English_: waiver (`TransactionType.NOTRECLAIMED`)

**Abschlusszahlung**:
The Rückzahlung or Erlassung that closes a Kredit. A Kredit with an Abschlusszahlung is abgeschlossen: no Zahlung can follow it, and the Zahlungen before it cannot be created, changed or deleted until the Abschlusszahlung is deleted. Only the Abschlusszahlung itself can be edited.
_English_: closing transaction

**Zinsauszahlung**:
A Zahlung that pays out accrued interest without touching the paid-in capital.
_English_: interest payout (`TransactionType.INTERESTPAYMENT`)

**Kontostand**:
What is owed to the Kreditgeber*in on a given day: paid-in capital plus accrued interest, minus everything paid back, waived, or paid out as interest. It never goes below zero.
_English_: balance
_Avoid_: Saldo

**Einlagenstand**:
The capital paid in on a given day, without interest: Einzahlungen minus Teilrückzahlungen minus Teilerlassungen. It never exceeds the Kreditbetrag.
_English_: paid-in capital

**Abschlussdifferenz**:
The amount of a Rückzahlung or Erlassung minus the Kontostand on its day. A difference of one cent or less is ignored.
_English_: closing difference (`ClosingDifference`)

**Zinskorrektur**:
The Abschlussdifferenz added to the interest of the closing year, so that the Kontostand ends at zero.
_English_: interest correction

**Regelverstoß**:
A Zahlung that breaks one of the rules for the Zahlungen of a Kredit: the Einlagenstand never exceeds the Kreditbetrag, the Kontostand never goes below zero, a Teilrückzahlung or Teilerlassung stays below the Kontostand, and nothing follows an Abschlusszahlung.
_English_: rule violation (`Violation`)

### Interest

**Zinsmethode**:
The rule in a Kreditvertrag for how interest is calculated: how Zinstage are counted, how many days the year has, and whether interest earns interest.
_English_: interest method (`InterestMethod`)
_Avoid_: Zinsberechnungsmethode

**Zinstag**:
One day on which an amount earns interest. The day money arrives counts, the day it leaves does not. Plural: Zinstage.
_English_: interest day
_Avoid_: Verzinsungstag

**Zinsjahr**:
A calendar year for which a Kredit's interest is worked out and booked.
_English_: interest year
_Avoid_: Abrechnungsjahr

**Umstellungsjahr**:
The first Zinsjahr in which a project's interest follows the corrected calculation rules; earlier Zinsjahre keep the rules they were booked with.
_English_: interest changeover year (`Configuration.interestChangeoverYear`)
_Avoid_: Stichtag, Cutoff

### Accounting

**Jahresliste**:
The list of all Zahlungen and Zinserträge of all Kredite in a project for one calendar year, with totals, prepared for the accountant.
_English_: yearly list (`ExportType.YEARLY_LIST`)
_Avoid_: Buchhaltungsexport, XLS-Export, Jahresabschluss

**Zinsertrag**:
The interest a Kredit earns in one Zinsjahr, including any Zinskorrektur.
_English_: interest income (`TransactionType.INTEREST`)
_Avoid_: Zinsgutschrift, Zinsen

**Kontomitteilung**:
The yearly statement to one Kreditgeber*in of the balances, Zahlungen and Zinserträge of their Kredite for one calendar year. Plural: Kontomitteilungen.
_English_: account notification (`ExportType.ACCOUNT_NOTIFICATIONS`)
_Avoid_: Jahreskontomitteilung, Kontoauszug, Jahresmitteilung

**Export**:
A file generated from a project's data for one calendar year, either a Jahresliste or the Kontomitteilungen of all its Kreditgeber*innen, and kept unchanged as a record of what was handed out. Plural: Exporte.
_English_: export (`Export`)
_Avoid_: Download, Bericht, Auswertung

### Import

**Import**:
One run that creates Kreditgeber*innen, Kredite and their opening Zahlungen from a file. An Import owns everything it created and can be deleted as a whole.
_English_: import (`Import`)
_Avoid_: Import-Lauf, Upload

**Importstichtag**:
The day of an imported Kredit's opening Kontostand and Einlagenstand.
_English_: opening date (`ImportOpening`)
_Avoid_: Stichtag, Importdatum, cut-off date

**Zinsübertrag**:
A Zahlung, created by an Import, that carries the interest accrued before the Importstichtag into a Kredit. It raises the Kontostand but not the Einlagenstand. It is no Zinsertrag; it is paid out with the yearly interest of its Importstichtag's year.
_English_: interest carryover (`TransactionType.INTERESTCARRYOVER`)
_Avoid_: Anfangszinsen, initial interest

### Bank

**Bankanbindung**:
A project's read access to its bank account through GoCardless. It expires after the period the bank allows (usually 90 days) and must then be connected again.
_English_: bank connection (`BankConnection`)
_Avoid_: Bankverbindung, Bankkonto-Verbindung, requisition

**Bankimport**:
Loading Buchungen from the Bankanbindung, assigning them to Kredite and taking them over as Zahlungen. Buchungen not taken over are discarded 30 days after the last edit (ADR 0015).
_English_: bank import (`BankImportBatch`, `BankImportRow`)
_Avoid_: Banktransaktionen importieren, Import (that is the file import)

**Buchung**:
One booked transaction on the bank account, as loaded by a Bankimport. Taken over, it becomes a Zahlung.
_English_: bank transaction (`BankImportRow`)
_Avoid_: Banktransaktion, Umsatz

### Dashboard

**Benachrichtigung**:
A condition in a Direktkredit project that the person running the project should look at. Plural: Benachrichtigungen.
_English_: notification
_Avoid_: Benachrichtigungsart

**Benachrichtigungsart**:
How a Kreditgeber*in is contacted: online, email, or post.
_English_: notification type (`NotificationType`)
_Avoid_: Benachrichtigung

### Template blocks

**Bedingung**:
Whether a template block is shown. An empty Bedingung means the block is always shown.
_English_: condition (`TemplateCondition`)
_Avoid_: Filter

**Regel**:
One criterion inside a Bedingung. The block is shown only when every Regel matches.
_English_: rule (`TemplateConditionRule`)
_Avoid_: Filter

**Formularfeld**:
A template block that prints one value of the Kreditgeber*in, Kredit or Emission with a label, or a field to fill in on screen or by hand when the value is not known yet; or a box to tick.
_English_: form field (`FormField`)
_Avoid_: Eingabefeld

**Vertragsformular**:
A Kreditvertrag printed before its Kredit exists, for one Emission: Formularfelder without a value can be filled in, and the variants of a Bedingung on an unknown value are printed to tick. It may carry a Kreditgeber*in's data and the terms of a Kreditvorlage.
_English_: contract form (`getContractFormTemplateDataUnsafe`)
_Avoid_: Antrag, Zeichnungsschein

**Blankovertrag**:
A Vertragsformular without a Kreditgeber*in's data, handed out with the Infopaket.
_English_: blank contract
_Avoid_: Leervertrag, Musterformular
