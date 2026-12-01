# Fit scoring, exactly as implemented

The scorer lives in the `Score Contacts` Code node of `Smart Automations Lead Scoring and Drafts`. It is deterministic, costs nothing, and runs on every row each time you start the workflow. This page records the rules so you can tune them without reading the code.

## Inputs

Only what the scraper already writes into `business_contacts`: company name, entity type, business category, directory category, emails, phones, websites, `record_key`.

## Name quality

| Value | Rule | Effect |
|---|---|---|
| `member_id` | name looks like `LCCI/2019/00002` | forced band D, `archived_duplicate`, never drafted |
| `address_tail` | name contains street, road, avenue, close, crescent, bus stop, roundabout, plaza, estate, layout, or is over 70 characters | scored, not drafted |
| `weak` | single word under 8 characters | scored, not drafted |
| `clean` | everything else | eligible for drafting |

## Points

| Signal | Points | Reason token |
|---|---|---|
| Any email | 25 | `email` |
| Email on a company domain, not free mail | 20 | `domain_email` |
| More than one email | 5 | `multi_email` |
| Any phone | 10 | `phone` |
| Any website | 15 | `website` |
| Registered-name suffix: Limited, Ltd, PLC, Company, Enterprises, Inc, Group, and Co, Partners, Ventures | 15 | `registered_name` |
| Business category differs from the directory category | 10 | `category` |
| Entity type is Company | 5 | `company` |

Capped at 100.

## Bands

| Band | Score | Lifecycle | Reaches the queue |
|---|---|---|---|
| A | 70 to 100 | `qualified` | yes |
| B | 50 to 69 | `qualified` | yes |
| C | 35 to 49 | `scored` | no, needs a human call |
| D | under 35 | `archived_poor_fit` | no |

`verify_status` is `syntax_ok` for a company-domain email, `free_mail` for gmail, yahoo, hotmail, outlook, live, aol, icloud, protonmail or ymail, and `no_email` when there is none. Nothing checks deliverability yet.

## What this gets wrong

- A free-mail address on a real company scores 25 plus phone and suffix, which lands in band B. That is deliberate: many Nigerian SMEs use gmail as their business mailbox. It does mean band B is mixed quality.
- No website signal is available from LCCI rows, so the 15 points are rarely awarded and band A is mostly company-domain plus suffix plus phone.
- Category points depend on the scraper's keyword classifier, which reads the table row text. It is often wrong at the edges, for example a farms business tagged as construction.
- Nothing here measures intent, size or whether they already have an automation vendor. That needs Stage 2 enrichment.

## Tuning without touching code

`config.w2_batch_cap` limits how many rows are scored per run. Band thresholds are in the code; if you change them, update this page in the same commit.
