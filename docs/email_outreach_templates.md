# Outreach email templates

Status: draft, nothing sends. No send node exists in any workflow. This file defines the copy and the merge contract for Stage 5 (`W4 Outreach`) in [phase2_architecture.md](phase2_architecture.md).

Every template is plain text. Approval happens in the `outreach_queue` tab, not in n8n. In Phase 2a the operator copies an approved draft and sends it by hand.

## 1. The offer, in one line

Fixed copy, not per-lead invention:

> I build practical automation workflows that connect the tools a business already uses, so routine steps like lead routing, follow-ups, and record keeping happen in the background while the team stays on customers and closing work.

Supporting line for the body, when a second sentence is needed:

> The bottleneck is rarely demand. It is what happens after an enquiry arrives.

Never claim revenue, hours saved, or client results until the sender facts block holds a confirmed number.

## 2. Rules the copy must obey

1. Plain text only. No HTML body, no tracking pixel, no images, no attachments, no shortened links on first touch.
2. First touch is 70 to 110 words. Follow-up is 30 to 50 words.
3. One ask per email. Never two. The default ask is the demo video, not a meeting.
4. No invented familiarity, no invented facts. Every specific claim traces to a column in the Sheet.
5. No urgency, no scarcity, no "just following up" twice, no guilt framing.
6. No em dashes. No exclamation marks. No emoji. No emoji-decorated company names leaking from a directory.
7. Sender identity in the body: real first name, real company, one line on what you do.
8. Every email carries a one line opt out and a postal address. An opt out gets logged as `unsubscribed` and is terminal.
9. British-neutral spelling.
10. Greeting: use a first name only when a named decision maker is known. Directory emails rarely carry names, so the default is a bare "Hi," and the sentence starts on the company. Never "Hi there" plus a company name.

## 3. Merge contract

Rendered by a Code node from one `outreach_queue` row joined to `business_contacts` on `record_key`, plus the `config` tab and `demo_library`. A token whose source is empty is dropped with its clause or line, never rendered blank.

| Token | Source | Fallback if empty |
|---|---|---|
| `{{company}}` | `company_or_product_name` | do not send, flag name quality |
| `{{first_name_or_team}}` | `decision_maker_name` | render as `,` alone, so the line reads "Hi," |
| `{{category}}` | `business_category` | fall back to `directory_category` |
| `{{category_group}}` | derived from `business_category` | `business` |
| `{{directory}}` | `source_name` | drop the sentence |
| `{{observation}}` | operator-written from `score_reasons` or an enriched public fact | drop the sentence |
| `{{offer_line}}` | config | required |
| `{{ask}}` | config | default "Want me to send the 90 second demo?" |
| `{{demo_url}}` | `demo_library` joined on `demo_key` | drop the line, ask becomes "Want me to send the demo?" |
| `{{sender_first_name}}` | config | required |
| `{{sender_role}}` | config | required |
| `{{company_name}}` | config | required |
| `{{postal_address}}` | config | required, legal |
| `{{unsubscribe_line}}` | config | required, legal |

`sender_facts` and `default_demo_key` live in the `config` tab as key/value rows, so copy and demo swaps need no workflow edit. `template_version` on each row records which version rendered it.

## 4. Template A: first touch

For `score_band` A and B, `verify_status` ok, name quality clean.

```
Subject: {{subject_line}}

Hi{{first_name_or_team}},

{{observation}}

With most {{category_group}} teams I speak to, the bottleneck is not demand. It is what happens after an enquiry arrives: it sits in WhatsApp or a form, gets copied into a sheet by hand, and someone chases the update.

{{offer_line}}

{{ask}}

{{sender_first_name}}
{{sender_role}}, {{company_name}}
{{demo_url}}
{{postal_address}}
{{unsubscribe_line}}
```

Filled example, showing the target register:

```
Subject: enquiry follow-up at {{company}}

Hi,

I saw {{company}} listed under {{category}} in {{directory}}, and your contact page mentions quotes and delivery updates.

With most trade and logistics teams I speak to, the bottleneck is not demand. It is what happens after an enquiry arrives: it sits in WhatsApp or a form, gets copied into a sheet by hand, and someone chases the update.

I build practical automation workflows that connect the tools a business already uses, so those steps run in the background.

Want me to send the 90 second demo?

Ayodele
Founder, Smart Automations
{demo link}
Lagos, Nigeria
Reply "stop" and I will not contact you again.
```

The two lines that carry the email:

- `{{observation}}` is the only line that proves a person looked. One sentence, naming something real: the directory, the category, a service line. Never flattering, never generic. Good: "I saw you listed under freight forwarding in ELAN, and your site mentions clearing and forwarding for importers." Bad: "I came across your impressive company."
- `{{offer_line}}` stays fixed. A concrete noun beats an adjective every time.

## 5. Template B: follow-up, one only

Sent 4 to 7 days after first touch, only while `outreach_status` is `sent` and not `replied`. Never a second follow-up.

```
Subject: Re: {{original_subject}}

Hi{{first_name_or_team}},

Short bump on the note above about {{pain_phrase}} at {{company}}. One worked example of the fix: {{one_line_example}}

If it is not a priority this quarter, say so and I will close the file.

{{sender_first_name}}
{{unsubscribe_line}}
```

`{{pain_phrase}}` is a 3 to 6 word noun phrase reused from the first touch. `{{one_line_example}}` is one concrete automated step, for example "new enquiries land in one tracker and get an instant reply with next steps". Never a claim about results.

## 6. Subject lines

Rules: sentence case, 2 to 6 words, no colon-plus-hook, no company name alone, no question mark, no "quick question", no "cut manual follow-ups" style benefit-stacking.

| Use | Line |
|---|---|
| Default | `enquiry follow-up at {{company}}` |
| Trade and logistics | `quotes and delivery updates at {{company}}` |
| Professional services | `enquiry triage at {{company}}` |
| Membership bodies | `membership admin at {{company}}` |
| Plain, no claim | `one process at {{company}}` |

Pick the subject before the body. If the subject cannot be made specific, the lead is not ready to send.

## 7. Reply handling copy

Handled by a human in Phase 2a. Keep the response time low.

**Wants the demo**

```
Here it is: {{demo_url}}

It runs about 90 seconds and shows one enquiry going from form to tracker to reply with no manual step. If it is useful, I can sketch the same flow for {{company}} on a 15 minute call.
```

**Positive or interested**

```
Thanks {{first_name}}. I can do {{two_time_slots}} or tell me what suits. Nothing needed before the call, I will keep it to 15 minutes and come with one concrete idea for {{company}}.
```

**Not now**

```
Understood. I will close the file and not chase. If {{trigger}} becomes a priority, reply here and I will pick it up.
```

**Not interested**

```
Fair enough. I will not contact you again. All the best with {{company}}.
```

Then set `outreach_status=unsubscribed` when the reply asks for no contact, otherwise `rejected` with the reason in `notes`.

## 8. Demo video library

One video, one place, one merge token. The instinct to keep project demos in a single folder is right; the folder just needs a naming contract and an index the workflow can read.

Structure in Drive, inside `04_Video_and_Audio/Automation Demos/`:

```
Automation Demos/
  lead-scraper_20261202_90s.mp4
  autocloser_20261202_90s.mp4
  <project-slug>_<yyyymmdd>_<duration>s.mp4
```

Rules:

1. File name is `<project-slug>_<yyyymmdd>_<n>s.mp4`. Lowercase, hyphens, no spaces. Sorted by name, the folder stays readable.
2. One video per use case, 60 to 120 seconds, no audio dependency. Assume sound off: the demo must read from the screen alone.
3. First three seconds state the problem in text. Nobody watches past ten seconds without a reason.
4. Share as anyone-with-link viewer, never editor. Verify in a logged out browser before it goes in an email.
5. Archive originals outside the folder. The folder holds send-ready files only.

The `demo_library` tab in the Sheet is the index the workflow reads:

| Column | Purpose |
|---|---|
| `demo_key` | Stable token, matches `config.default_demo_key` or a category override |
| `project_name` | Human label |
| `file_name` | Exact Drive file name |
| `drive_url` | Anyone-with-link URL used in email |
| `duration_s` | Seconds, checked against the naming |
| `status` | `live`, `draft`, `retired` |
| `added_at` | Date |

Where Drive stops being enough: a Drive link is a weak first impression and gives no signal on opens or watch time. Once there are more than one or two demos, move playback to a page on the business domain, one section per use case, and keep Drive as the archive. The template only ever reads `drive_url`, so that swap is a data change, not a copy change.

## 9. Renderer behaviour

Code node, no model call, deterministic:

1. Read one row from `outreach_queue`, join `business_contacts` on `record_key`, join `demo_library` on `demo_key`, read `config`.
2. Drop every token whose source is empty, plus the sentence or line it sits in. Never leave "I saw in , and had a look".
3. Normalise whitespace, collapse blank lines to one, strip trailing spaces.
4. Hard stops: empty `company`, empty `best_email`, name quality `member_id` or `weak`, `verify_status` not ok, `outreach_status` in `replied` or `unsubscribed`. Any hit writes `notes` and skips the row.
5. Write `draft_subject`, `draft_body`, `template_version`, `outreach_status=draft_ready`.
6. Optional LLM pass, only if enabled later: it may sharpen `observation` for specificity. It may not touch the offer line, the ask, the signature, or the opt out. Output failing a length or banned-phrase check is discarded and the deterministic draft stands.

## 10. Compliance and safety

- Public business contacts only. No personal emails harvested from profiles, no purchased lists, no scraped private data. Enforced upstream in W1 and W3.
- Nigerian NDPR applies. Business contact details of a named role are still personal data. Document legitimate interest for B2B contact, honour every opt out the same working day, delete on request.
- One opt out line in every email, plain text, no link. A reply saying stop is enough. `unsubscribed` is terminal.
- No price, no client name, no metric until confirmed in the sender facts block.
- Sending mailbox must pass SPF, DKIM, and DMARC before the first send, on a separate sending domain per the architecture, warmed over 2 to 4 weeks.

## 11. Before the first send: checklist

- [ ] `sender_facts` filled in `config` and reviewed: name, role, company, offer line, ask, postal address, opt out line.
- [ ] `default_demo_key` set and the demo row live in `demo_library` with a working anyone-with-link URL.
- [ ] Demo link opens in a logged out browser.
- [ ] Sending domain registered, SPF, DKIM, DMARC passing.
- [ ] Warmup started, `w4_daily_send_cap` set.
- [ ] `outreach_queue` and `demo_library` tabs created.
- [ ] 20 drafts read by hand: no placeholder leakage, no generic observations.
- [ ] Opt out and unsubscribed paths tested on a throwaway row.
- [ ] `kill_switch` verified to stop draft generation.
- [ ] `w4_send_enabled` still `false`. Automating send is Phase 2b and needs its own approval.

## 12. Open items for Ayodele

1. Proof line: one verifiable fact or client outcome, or none and it is dropped. Default: none on first touch.
2. Reply-to mailbox on the sending domain.
3. Postal address and legal entity for the signature.
4. Whether any price appears in outreach. Default: no price on first touch.
5. Demo `demo_key` and category overrides, if more than one demo is planned.
