# Claude Code prompt: business-only /sars form

Paste everything in the box into Claude Code, opened in ~/Desktop/Bizxcel.

```text
Read CLAUDE.md and src/app/sars/TRACKING.md first.

The /sars form is changing from individual taxpayers to businesses only. The
code changes are already in the working tree on branch funnel-sars-nov
(uncommitted). Your job: check them against the spec below, fix anything that
does not match, test, then commit and push. If any part is missing (for
example the files were reset), build it from the spec.

SPEC
1. Questions, in src/lib/sars-content.ts (one per screen, then contact):
   - situation: "What kind of business do you run?"
     Company (Pty) Ltd or CC / Starting a company, not registered yet /
     Sole proprietor / It's for my personal tax
   - need: "What does the business need help with most?"
     Monthly bookkeeping and payroll / Company tax, VAT or PAYE is behind /
     A SARS letter, audit or debt / Switching from our current accountant /
     Registering a new company
   - staff: "How many people are on the payroll?"
     Just me / 2 to 5 / 6 to 20 / More than 20
   - timing: "How soon do you want it sorted?" This week / This month / Just looking
   - area: "Where is the business based?" (same four options as before)
   - contact: first name, business name (required, autocomplete organization),
     WhatsApp, email (optional), consent.
2. Qualification (src/lib/sars-apply.ts isQualified): Lead only when situation
   is "Company (Pty) Ltd or CC" or "Starting a company, not registered yet"
   AND timing is not "Just looking". CHOICE_OPTIONS and CONTACT_KEYS include
   situation, staff and business_name. cleanContact handles business_name
   (required, max 120 chars).
3. ApplyFlow: Lead (browser + /api/meta-event, same event id) only when
   qualified. Otherwise fire Apply_JustLooking if timing is "Just looking",
   else Apply_NotBusiness. saveLead stores qualified.
4. Thank-you page: NextStepContent shows nextStep.subNotFit when the stored
   lead has qualified === false, otherwise nextStep.sub.
5. /api/sars-lead: business_name required on submit. CRM intake sends
   sendWelcome: lead.qualified and the new answers (business name, business
   type, payroll size). Email alert lists them; subject says NOT A FIT when
   not qualified.
6. supabase/sars-leads.sql: business_name and staff columns (add column if not
   exists) and both in sars_lead_save. situation holds the business type.
7. Hero copy is for business owners ("Is your business behind with SARS, or
   not sure where it stands?").
8. Add Apply_NotBusiness to the table in src/app/sars/TRACKING.md, and update
   the Lead row: fires only for a company (or one being registered) that
   picked This week or This month.

CHECKS
- npm run build passes, and npm run lint has no new errors.
- Run the dev server and go through /sars at 375px wide three times:
  a) Company, This month: Lead fires once (check the console / Meta test
     events), thank-you shows the normal text.
  b) Sole proprietor, This week: no Lead, Apply_NotBusiness fires, thank-you
     shows the "registered companies" text.
  c) Company, Just looking: no Lead, Apply_JustLooking fires.
- No em-dashes or en-dashes in any copy.
- Every question's options are still the server's allow-list (an unknown
  option is rejected by /api/sars-lead).

FINISH
Commit with the message "Business-only /sars form" and push the branch.
Then tell me, in plain words: what you changed beyond what was already there,
the test results, and that I must re-run supabase/sars-leads.sql in the CRM's
Supabase project.
```

After it runs:
1. Re-run `supabase/sars-leads.sql` in the CRM's Supabase project (adds business name and payroll size).
2. Deploy, then pause the "running a side hustle" ad.
3. Expect fewer Leads for a week or two while Meta relearns who to show the ads to.
