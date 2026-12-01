# Outreach email templates

Status: draft, nothing sends. No send node exists in any workflow. This file defines the copy and the merge contract for Stage 5 (`W4 Outreach`) in [phase2_architecture.md](phase2_architecture.md).

Every template here is plain text. Approval happens in the `outreach_queue` tab, not in n8n. In Phase 2a the operator copies an approved draft and sends it by hand.

## 1. Rules the copy must obey

1. Plain text only. No HTML body, no tracking pixel, no images, no attachments, no shortened links.
2. First touch is 70 to 110 words. Follow-up is 30 to 50 words.
3. One ask per email. Never two.
4. No invented familiarity ("I loved your recent post"), no invented facts. Every specific claim must trace to a column in the Sheet.
5. No claim about results, revenue, or client names unless it is in the sender facts block and the operator has confirmed it.
6. No urgency, no scarcity, no "just following up" twice, no guilt framing.
7. No em dashes. No exclamation marks. No emoji.
8. Sender identity in the body: real first name, real company, one line on what you do.
9. Every email carries a one line opt out and a postal address in the signature. An opt out request gets logged as `unsubscribed` and is terminal.
10. British-neutral spelling, ₦ only where a figure is confirmed.

## 2. Merge contract

Rendered by a Code node from a single `outreach_queue` row joined to `business_contacts` on `record_key`. Any field that is empty is dropped with its surrounding clause, not rendered as a blank.

| Token | Source column | Fallback if empty |
|---|---|---|
| `{{company}}` | `company_or_product_name` | do not send, flag `name_quality` |
| `{{category}}` | `business_category` | fall back to `directory_category` |
| `{{directory}}` | `source_name` | drop the sentence |
| `{{observation}}` | `score_reasons` or enriched public fact, operator-written | drop the sentence |
| `{{sender_first_name}}` | config | required |
| `{{sender_role}}` | config | required |
| `{{company_name}}` | config | required |
| `{{offer_line}}` | config | required, one sentence, approved copy |
| `{{proof_line}}` | config | drop cleanly if empty |
| `{{ask}}` | config | default "Would a 15 minute call be useful?" |
| `{{booking_url}}` | config | drop, keep the reply ask only |
| `{{postal_address}}` | config | required, legal |
| `{{unsubscribe_line}}` | config | required, legal |

`sender_facts` lives in the `config` tab as key/value rows so copy changes need no workflow edit. `template_version` on each row records which version rendered it.

## 3. Template A: first touch

Used for `score_band` A and B, `verify_status` ok, `name_quality` clean.

```
Subject: {{subject_line}}

Hi {{first_name_or_team}},

{{observation}}

{{offer_line}}

{{proof_line}}

{{ask}}

{{sender_first_name}}
{{sender_role}}, {{company_name}}
{{booking_url}}
{{postal_address}}
{{unsubscribe_line}}
```

Worked example, filled, to show the target register:

```
Subject: admin load at {{company}}

Hi {{first_name_or_team}},

I saw {{company}} listed under {{category}} in {{directory}}, and had a look at your contact page.

I build small automations that take repetitive admin off a team's hands: enquiry triage, quote follow-up, and keeping records in one sheet instead of three.

Would a 15 minute call be useful? If not, no follow-up from me.

Ayodele
Founder, Smart Automations
Lagos, Nigeria
Reply "stop" and I will not contact you again.
```

Notes on the two lines that carry the email:

- `{{observation}}` is the only line that proves a human looked. It must name something real: the directory and category, a service line, or a public fact from enrichment. One sentence. Never flattering, never generic. Good: "I saw you listed under freight forwarding in ELAN, and your site mentions clearing and forwarding for importers." Bad: "I came across your impressive company."
- `{{offer_line}}` is fixed, approved copy. One sentence, concrete noun, no adjectives. "I build small automations that take repetitive admin off a team's hands" beats "I help businesses unlock efficiency with AI."

## 4. Template A variants: category line

One template, one swap. The generator picks the `observation` frame from `business_category`, then the operator edits the specifics during review. Three frames cover the current lead pool.

| Category group | Observation frame |
|---|---|
| Professional services (legal, accounting, consulting, real estate) | "Most {{category}} firms your size lose hours a week to enquiry triage and document chasing. I noticed {{company}} handles {{service_line}}." |
| Trade, logistics, manufacturing, FMCG | "{{company}} shows up under {{category}} in {{directory}}, which usually means quotes, orders, and delivery updates all run through one person's phone." |
| Education, training, associations, membership bodies | "{{company}} lists {{programme_or_membership}}, and membership or enrolment admin tends to be where the week disappears." |

Everything else gets Template A with a hand written `observation`. No frame, no guess.

## 5. Template B: follow-up, one only

Sent 4 to 7 days after first touch, only if `outreach_status` is still `sent` and not `replied`. Never a second follow-up.

```
Subject: Re: {{original_subject}}

Hi {{first_name_or_team}},

Short bump on the note above about {{pain_phrase}} at {{company}}.

If it is not a priority this quarter, say so and I will close the file.

{{sender_first_name}}
{{unsubscribe_line}}
```

`{{pain_phrase}}` is a 3 to 6 word noun phrase reused from the first touch. Reusing the thread keeps it honest and avoids a new email that reads like a campaign.

## 6. Subject lines

Rules: lowercase or sentence case, 2 to 6 words, no colon-plus-hook pattern, no company name alone, no question mark, no "quick question".

| Use | Line |
|---|---|
| Default | `admin load at {{company}}` |
| Trade and logistics | `quotes and delivery updates at {{company}}` |
| Professional services | `enquiry triage at {{company}}` |
| Membership bodies | `membership admin at {{company}}` |
| Plain, no claim | `{{company}} and one process` |

Pick the subject before the body. If the subject cannot be made specific, the lead is not ready to send.

## 7. Reply handling copy

Replies are handled by a human in Phase 2a. These are the short answers to keep response time low.

**Positive or interested**

```
Thanks {{first_name}}. I can do {{two_time_slots}} or tell me what suits.
Nothing needed before the call, I will keep it to 15 minutes and come with one concrete idea for {{company}}.
```

**Not now**

```
Understood. I will close the file and not chase. If {{trigger}} becomes a priority, reply here and I will pick it up.
```

**Not interested**

```
Fair enough. I will not contact you again. All the best with {{company}}.
```

Then set `outreach_status=unsubscribed` where the reply asks for no contact, otherwise `rejected` with the reason in `notes`.

## 8. Renderer behaviour

Code node, no model call, deterministic:

1. Read one row from `outreach_queue` where `outreach_status=draft_ready` is being written or `approved` is being rendered for manual send.
2. Join `business_contacts` on `record_key`.
3. Drop every token whose source is empty, plus the sentence or line it sits in. Never leave "I saw in , and had a look".
4. Normalise whitespace, collapse blank lines to one, strip trailing spaces.
5. Hard stops: empty `{{company}}`, empty `best_email`, `name_quality` of `member_id` or `weak`, `verify_status` not ok, `outreach_status` in `replied` or `unsubscribed`. Any hit writes `notes` and skips the row.
6. Write `draft_subject`, `draft_body`, `template_version`, `outreach_status=draft_ready`.
7. Optional LLM pass, only if it is enabled later: it may rewrite `observation` for specificity. It may not change the offer line, the ask, the signature, or the opt out. Any output that fails a length and banned-phrase check gets discarded and the deterministic draft stands.

## 9. Compliance and safety

- Public business contacts only. No personal emails harvested from profiles, no purchased lists, no scraped private data. This is enforced upstream in W1 and W3, not by the template.
- Nigerian NDPR applies to personal data. Business contact details of a named role at a company are still personal data. Keep the lawful basis documented as legitimate interest for B2B contact, honour every opt out in the same working day, and delete on request.
- One opt out line in every email, plain, no link. A reply saying stop is enough. `unsubscribed` is terminal and no workflow may send to that row again.
- No claim, price, or client reference in templates until the sender facts block is confirmed by Ayodele. Unconfirmed numbers are a liability, not persuasion.
- Sending mailbox must have SPF, DKIM, and DMARC passing before the first send, on a separate sending domain per the architecture, with volume warmed over 2 to 4 weeks.

## 10. Before the first send: checklist

- [ ] `sender_facts` filled in `config` and reviewed by Ayodele: name, role, company, offer line, proof line, ask, booking URL, postal address, opt out line.
- [ ] Sending domain registered, SPF, DKIM, DMARC passing.
- [ ] Warmup started, daily cap set in `config` (`w4_daily_send_cap`).
- [ ] `outreach_queue` tab created with the column set from the architecture doc.
- [ ] 20 drafts generated and read by hand, zero placeholder leakage, zero generic observations.
- [ ] Opt out and unsubscribed paths tested on a throwaway row.
- [ ] Kill switch (`kill_switch=stop_all`) verified to stop draft generation.
- [ ] `w4_send_enabled` still `false`. Automation of send is Phase 2b and needs its own approval.

## 11. Open items for Ayodele

1. Offer line: one sentence, what Smart Automations sells, in your words. Needed before Template A is final.
2. Proof line: one verifiable fact or client outcome, or say none and the line is dropped.
3. Booking URL, or reply only.
4. From name and reply-to mailbox on the sending domain.
5. Postal address and legal entity name for the signature.
6. Whether any price belongs in outreach at all. Default: no price on first touch.
