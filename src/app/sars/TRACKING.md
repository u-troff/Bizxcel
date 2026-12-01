# /sars tracking

Every browser event goes to ONE Meta dataset, "BizXcel SARS Funnel"
(`NEXT_PUBLIC_META_SARS_PIXEL_ID`), with `trackSingle` / `trackSingleCustom`,
never a bare `fbq('track')`. With no dataset ID set, every call is skipped.

Server events go through `/api/meta-event`. The browser only names the pixel
("sars"); the server looks up the dataset and token (`META_SARS_CAPI_TOKEN`).
It accepts `Lead` and `Contact` only.

| Event | Type | Where | Fires when | Dedupe |
|---|---|---|---|---|
| `PageView` | standard | `layout.tsx` | Every /sars page load | none |
| `VSL_Play`, `VSL_25` `VSL_40` `VSL_50` `VSL_75` `VSL_95` | custom | `useWistiaMilestones`, /sars | Playing with sound, at least half on screen, no seeks | once per page load |
| `Apply_Start` | custom | `ApplyFlow`, /sars (embedded) and /sars/apply | First answer on /sars (the form is on every page view, so page load is not a start). On /sars/apply, the first visit. | once per visitor (sessionStorage) |
| `Apply_Step` `{ step, key }` | custom | `ApplyFlow` | Each answer, and the contact screen | per answer |
| `Apply_JustLooking` | custom | `ApplyFlow` | Submitted with timing "Just looking" (whatever the business type) | once |
| `Apply_NotBusiness` | custom | `ApplyFlow` | "It's for my personal tax" on the first question (the flow stops there, no contact screen), or submitted with "Sole proprietor" and timing "This week" or "This month" | once per page load |
| `Lead` | standard, browser + server | `ApplyFlow` | Submitted by a company ("Company (Pty) Ltd or CC") or one being registered ("Starting a company, not registered yet") that picked "This week" or "This month" | the flow's `eventId`, also stored on the sars_leads row |
| `Contact` | standard, browser + server | `trackWhatsAppContact`, /sars/next-step | WhatsApp button tap | `wa_` + the `eid` URL param |

**Optimise the campaign for `Lead`.** It fires only for companies that want it
sorted, so Meta learns from the businesses the ad is for. "Just looking" and
non-company answers never fire it. They still reach the thank-you page, but no
automatic WhatsApp welcome goes out. The VSL and Apply events are for audiences
and diagnosis, never the optimisation goal.

The form has five questions then the contact screen: business type (`situation`),
what it needs help with, payroll size (`staff`), how soon, and where it is based.
The contact screen adds the business name. `isQualified` in `src/lib/sars-apply.ts`
is the one place that decides what counts.

## Where the answers go

`/api/sars-lead` saves every step to `sars_leads` in the CRM's Supabase project
(`supabase/sars-leads.sql`), so drop-off per question is visible:

```sql
select last_step, count(*) from sars_leads group by 1 order by 1;
```

On the final submit (first time only), after the response is sent:
1. the lead goes into the CRM through `/api/leads/intake` (`CRM_INTAKE_URL`, `CRM_INTAKE_SECRET`),
   and the row is marked `crm_synced` with the CRM's client id,
2. an email goes to `LEAD_NOTIFICATION_EMAIL`,
3. a backup record goes to KV (or the log).

## Personal data

First name, WhatsApp number and email are kept in sessionStorage
(`bizxcel_lead`) for the thank-you page, never in a URL. The only thing in the
URL is the random `eid`. The server hashes them before they go to Meta.

## Testing

1. Set `META_SARS_TEST_EVENT_CODE` and watch Events Manager > Test Events. Remove it before ads go live.
2. Go through the form on /sars three times:
   - Company, "This month": Lead fires once (browser + server, deduplicated), the thank-you page shows the normal text.
   - Sole proprietor, "This week": no Lead, `Apply_NotBusiness` fires, the thank-you page shows the "registered companies" text.
   - Company, "Just looking": no Lead, `Apply_JustLooking` fires.
   - "It's for my personal tax" on the first question: the flow stops with "We focus on businesses", `Apply_NotBusiness` fires, no Lead. "Change my answer" returns to the first question.
3. Check the rows in `sars_leads` (business name and payroll size are filled), and the lead in the CRM pipeline.
4. After changing `supabase/sars-leads.sql`, re-run it in the CRM's Supabase project. It is safe to run again.
