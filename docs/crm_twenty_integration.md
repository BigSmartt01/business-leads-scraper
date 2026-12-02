# Twenty CRM integration

Status: designed, not built against a live instance. Placeholders are marked `FILL_ME`. Nothing here activates by itself.

Twenty is self-hosted on the same Contabo VPS. That is good news: the sync can run inside the same network and no third party sees the lead data.

## Why bother

The Sheet is fine for review but it is not a CRM. Twenty gives activity history, owners, notes, and a place for the reply that arrives three weeks later. The queue stays the operational surface. Twenty becomes the record of the relationship once a lead is approved.

Rule: the Sheet is the source of truth up to approval. From `approved` onward, Twenty is the source of truth and the Sheet keeps the queue state only.

## What has to be filled in first

| Placeholder | What I need from you | Where it goes |
|---|---|---|
| `FILL_ME_TWENTY_BASE_URL` | e.g. `https://twenty.yourdomain.com` | `config` tab, key `twenty_base_url` |
| `FILL_ME_API_TOKEN` | A workspace API token with write access | n8n credential `Twenty API` (HTTP Header Auth), header `Authorization: Bearer <token>` |
| `FILL_ME_WORKSPACE_SUBDOMAIN` | only if your install routes on a subdomain | same credential, header `X-Twenty-Workspace` if required |
| `FILL_ME_OBJECT_NAMES` | confirm `companies` and `people` are the object names on your version | GraphQL node bodies below |

Do not paste the token into the Sheet or the repo. n8n credentials only.

## Mapping

| Sheet column | Twenty object | Field | Note |
|---|---|---|---|
| `company_or_product_name` | Company | `name` | required |
| `best_email` domain | Company | `domainName` | strip the local part |
| `best_email` | Person | `email` | primary email |
| `best_phone` | Person | `phone` | E.164 if you have it, raw otherwise |
| `fit_score` | Company | `FILL_ME_SCORE_FIELD` | create a custom number field, or drop it |
| `source_name` | Company | `FILL_ME_SOURCE_FIELD` | where the lead came from |
| `notes` | Person | `note` or a Note object | keep the score reasons |

## Two sync directions, built separately

### Outbound: Sheet to Twenty (build this first)

Trigger: manual, or a schedule you approve later.
Reads `outreach_queue` where `outreach_status` is `approved`.
Per row, two steps because Twenty needs the company id before the person:

1. `companyUpsert` on `name`, returns `id`.
2. `personCreate` with `email`, `phone`, `companyId` from step 1.

Cap: 10 rows per run while unproven. Idempotent key: `record_key` written to a Twenty custom field or into the person note, so a rerun does not duplicate.

GraphQL shape, verify against your version:

```graphql
mutation CreateCompany($input: CompanyCreateInput!) {
  createCompany(data: $input) { id name }
}
```

```graphql
mutation CreatePerson($input: PersonCreateInput!) {
  createPerson(data: $input) { id name }
}
```

If your build exposes the REST core API instead, the same two calls become `POST /rest/companies` and `POST /rest/people`, which is simpler in n8n and needs no GraphQL node.

### Inbound: Twenty to Sheet (later)

Only needed once replies are being logged in Twenty. A daily read of companies updated in the last 24 hours, writing `reply_status` and `notes` back into `outreach_queue` by matched email. Build after the outbound path has run clean for a week.

## Where it sits in the chain

```
Scraper -> Scoring and Drafts -> [human approval] -> Twenty sync -> mailbox (manual)
```

The sync runs after approval, never before. There is no path from a scraped row to Twenty without a human setting `approved`, which keeps junk out of the CRM.

## Traffic and failure behaviour

- Runs on the same VPS, so latency is local. Still cap at 10 per run and 200 per day.
- If Twenty is down, the run fails at the first HTTP node, nothing is written, and the queue rows keep `approved`. Rerun when it is back. No partial rows because each row is created only after its company call succeeds.
- If a person already exists, the person call fails on the unique email constraint. Treat that as success: read the existing id and continue. That branch is why the cap is low at first.

## Open questions

1. Does your Twenty version expose `createCompany` or only `createOneCompany`? The mutation name moved between versions.
2. Custom fields for `fit_score` and `source_name`: create them, or drop both and keep the score in the note?
3. Who is the owner of record for imported leads? Twenty needs a `ownerId` if you want the leads assigned rather than unassigned.

## Verified against the live instance, 2026-12-02

The base URL is `https://crm.62.171.144.94.sslip.io`. GraphQL lives at
`POST /graphql`. Header auth already works through the n8n credential
`Twenty CRM API` (`zMCNlLildQRM8QYc`), type `httpHeaderAuth`.

Reading people is one query, no mutations needed:

```
query { people(first: 60) { totalCount edges { node {
  id name { firstName lastName } jobTitle
  emails { primaryEmail } company { id name }
} } } }
```

Two schema notes that cost time if missed. The flat `name` field comes back
null, so read `name.firstName` and `name.lastName`. `emails` and `phones` are
objects with a `primary` member, not plain strings.

The instance currently holds only the default sample workspace. Five people,
five companies, all created in a single batch on 2026-12-01. Nothing there is
a real lead, and those five addresses belong to real people at Notion,
Anthropic, Airbnb, Figma and Stripe. The outbound renderer blocks those
domains.

That reframes question 3 above: until real rows are pushed in, there is nobody
to own. The open questions about mutation names are untested because nothing
in the current build writes to Twenty.
