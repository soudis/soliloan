# The Bankimport keeps bank data briefly instead of encrypting it

The Bankimport stores Buchungen with counterparty name, IBAN and remittance text, including those of people who are no Kreditgeber*innen (rent, suppliers). We protect this data by keeping little of it for a short time, not by encrypting it. Staged Buchungen keep only the parsed fields, not the full GoCardless transaction. A Buchung is deleted when it is taken over as a Zahlung. Buchungen nobody loaded or edited for 30 days are discarded by a daily job and recorded as discarded, like "Restliche Zeilen verwerfen", so the next load does not fetch them again. Unlinking the Bankanbindung deletes its staged Buchungen. The Bankanbindung itself asks GoCardless only for account details and transactions, never balances.

We rejected encrypting the bank data with a key in the app's environment: it only helps against a leaked database dump, and whoever has the server has the key too. We rejected a passphrase held by the managers because a lost passphrase loses the Bankanbindung and every import would ask for it. We rejected storing Buchungen of non-Kreditgeber*innen without name and IBAN, because managers assign Buchungen by hand that the matching did not recognise. We rejected re-fetching discarded Buchungen on the next load: then the 30 days would not mean deleted.

## Consequences

- A Buchung forgotten for 30 days does not come back in the Bankimport; the manager books it by hand from the bank statement. The import page says so.
- The 30 days count per Bankimport batch: loading Buchungen or editing a row starts them again.
- Data protection assessment and organisational to-dos: [docs/privacy/bank-import.md](../privacy/bank-import.md).
