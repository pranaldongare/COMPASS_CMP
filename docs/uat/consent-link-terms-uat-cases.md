# UAT: a consent link's expiry and use limit, changed in place (0077)

| ID | Who | Steps | Expected |
|---|---|---|---|
| LT-01 | DCO Admin | *Consent links*, a live link, *Change expiry*: a date a month on, a reason | Saved; the same URL still opens the notice; *Earlier changes* lists it with the reason |
| LT-02 | DCO Admin | *Change expiry*: a date in the past | Refused: a date in the future |
| LT-03 | DCO Admin | *Change expiry*: a use limit below the uses already made | Refused, saying how many uses there have been |
| LT-04 | DCO Admin | *Change expiry* with no reason | Refused: say why |
| LT-05 | DCO Admin | A link that has run out: *Renew (same URL)* | It is live again with the same address; the change says renewed |
| LT-06 | DCO Admin | A revoked link | No *Change expiry* or *Renew*: only *New link* |
| LT-07 | DCO Admin | *Replace*, tick *Give the new link its own expiry and use limit*, choose them | The new link has those terms; the old one stops working |
| LT-08 | DCO Admin | *Replace* without ticking it | The new link keeps the old one's terms |
| LT-09 | DCO Admin | *Runs out*: *Within 7 days* | Only live links ending within a week |
| LT-10 | Legal | Open *Consent links* | Reads them; no *Change expiry* (Legal reads links, it does not change them) |
| LT-11 | Auditor | Audit trail, the link | *Link terms changed*, with the terms before and after and that a reason was given |
