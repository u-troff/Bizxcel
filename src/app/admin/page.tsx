import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";

import { Container } from "@/components/ui/Container";
import { applyQuestions } from "@/lib/sars-content";
import {
  ADMIN_COOKIE,
  adminConfigured,
  fetchLeads,
  verifySessionToken,
  type AdminLead,
} from "@/lib/sars-admin";
import { logout } from "./actions";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Leads | BizXcel",
  robots: { index: false, follow: false },
};

type View = "submitted" | "all";

const dateFormat = new Intl.DateTimeFormat("en-ZA", {
  timeZone: "Africa/Johannesburg",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[70vh] bg-cream py-8 sm:py-12">
      <Container className="max-w-5xl">{children}</Container>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[6px] border border-border bg-white px-4 py-3">
      <p className="font-serif text-3xl font-semibold text-navy">{value}</p>
      <p className="mt-0.5 text-sm text-muted">{label}</p>
    </div>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone: "gold" | "navy" | "plain" }) {
  const styles = {
    gold: "bg-gold text-white",
    navy: "bg-navy text-white",
    plain: "border border-border bg-white text-body",
  }[tone];
  return <span className={`rounded-[6px] px-2 py-0.5 text-xs font-semibold ${styles}`}>{children}</span>;
}

function Answer({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{label}</dt>
      <dd className="mt-0.5 text-base text-ink">{value || "Not answered"}</dd>
    </div>
  );
}

function LeadCard({ lead }: { lead: AdminLead }) {
  const submitted = lead.status === "submitted";
  const ad = [lead.utm_campaign, lead.utm_content].filter(Boolean).join(" / ");
  return (
    <li className="rounded-[10px] border border-border bg-white p-5">
      <div className="flex flex-wrap items-center gap-2">
        {submitted ? <Pill tone="gold">Sent</Pill> : <Pill tone="plain">Stopped at question {lead.last_step}</Pill>}
        {submitted ? (
          lead.qualified ? <Pill tone="navy">Lead</Pill> : <Pill tone="plain">Not a Lead</Pill>
        ) : null}
        {submitted ? <Pill tone="plain">{lead.crm_synced ? "In the CRM" : "Not in the CRM"}</Pill> : null}
        <span className="ml-auto text-sm text-muted">{dateFormat.format(new Date(lead.created_at))}</span>
      </div>

      {submitted ? (
        <div className="mt-3">
          <p className="font-serif text-xl font-semibold text-ink">{lead.business_name}</p>
          <p className="mt-1 text-base text-body">
            {lead.first_name}
            {lead.whatsapp ? (
              <>
                {" "}
                <a href={`tel:${lead.whatsapp}`} className="font-semibold text-gold underline underline-offset-2">
                  {lead.whatsapp}
                </a>
              </>
            ) : null}
            {lead.email ? <span className="block break-all">{lead.email}</span> : null}
          </p>
        </div>
      ) : null}

      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <Answer label="Business type" value={lead.situation} />
        <Answer label="Needs help with" value={lead.need} />
        <Answer label="Payroll" value={lead.staff} />
        <Answer label="How soon" value={lead.timing} />
        <Answer label="Area" value={lead.area} />
        <Answer label="Ad" value={ad || lead.utm_source} />
      </dl>
    </li>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const store = await cookies();
  const signedIn = verifySessionToken(store.get(ADMIN_COOKIE)?.value);

  if (!signedIn) {
    return (
      <main id="main-content" className="flex-1">
        <Shell>
          <div className="mx-auto max-w-md rounded-[10px] border border-border bg-white p-6 sm:p-8">
            <h1 className="font-serif text-2xl font-semibold text-ink">Leads login</h1>
            <p className="mb-6 mt-2 text-base text-body">For the BizXcel team only.</p>
            {adminConfigured() ? (
              <LoginForm />
            ) : (
              <p className="text-base font-semibold text-navy">
                Login is not set up. Add ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_SESSION_SECRET.
              </p>
            )}
          </div>
        </Shell>
      </main>
    );
  }

  const view: View = (await searchParams).view === "all" ? "all" : "submitted";
  const result = await fetchLeads();

  const leads = result.ok ? result.leads : [];
  const submitted = leads.filter((l) => l.status === "submitted");
  const shown = view === "all" ? leads : submitted;
  const total = applyQuestions.length;
  const steps = applyQuestions.slice(0, total - 1).map((q, i) => ({
    label: q.question,
    count: leads.filter((l) => l.last_step >= i + 1).length,
  }));

  const tab = (active: boolean) =>
    `rounded-[6px] px-4 py-2 text-base font-semibold ${
      active ? "bg-navy text-white" : "border border-border bg-white text-body hover:border-navy"
    }`;

  return (
    <main id="main-content" className="flex-1">
      <Shell>
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">Leads from /sars</h1>
          <form action={logout}>
            <button type="submit" className="text-base font-semibold text-body underline underline-offset-2">
              Log out
            </button>
          </form>
        </div>

        {!result.ok ? (
          <p role="alert" className="mt-6 rounded-[6px] border-2 border-navy bg-white p-4 text-base font-semibold text-navy">
            {result.error}
          </p>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Started the form" value={leads.length} />
              <Stat label="Sent it" value={submitted.length} />
              <Stat label="Count as a Lead" value={submitted.filter((l) => l.qualified).length} />
              <Stat label="In the CRM" value={submitted.filter((l) => l.crm_synced).length} />
            </div>

            <details className="mt-4 rounded-[6px] border border-border bg-white px-4 py-3">
              <summary className="cursor-pointer text-base font-semibold text-ink">Where people stop</summary>
              <ul className="mt-3 space-y-1 text-base text-body">
                {steps.map((s, i) => (
                  <li key={s.label} className="flex justify-between gap-4">
                    <span>
                      {i + 1}. {s.label}
                    </span>
                    <span className="font-semibold text-ink">{s.count}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-4">
                  <span>Sent the contact details</span>
                  <span className="font-semibold text-ink">{submitted.length}</span>
                </li>
              </ul>
            </details>

            <nav aria-label="Which leads to show" className="mt-6 flex gap-2">
              <Link href="/admin" className={tab(view === "submitted")}>
                Sent ({submitted.length})
              </Link>
              <Link href="/admin?view=all" className={tab(view === "all")}>
                Everyone ({leads.length})
              </Link>
            </nav>

            {shown.length ? (
              <ul className="mt-4 space-y-4">
                {shown.map((lead) => (
                  <LeadCard key={lead.id} lead={lead} />
                ))}
              </ul>
            ) : (
              <p className="mt-6 text-base text-body">Nothing here yet.</p>
            )}
            <p className="mt-6 text-sm text-muted">Newest first. Times are South African time. Shows the latest 300.</p>
          </>
        )}
      </Shell>
    </main>
  );
}
