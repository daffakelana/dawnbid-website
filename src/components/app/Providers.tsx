"use client";

// Public provider records (whitepaper §17): a list and one page per provider.
import Link from "next/link";
import { getModel } from "@/lib/models";
import { LIMITED_HISTORY, PUBLIC_RECORDS, onTimeShare, recordById, type PublicRecord } from "@/lib/providerRecord";
import { useAppState, type Job } from "@/lib/store";
import { StateChip, workState } from "./JobView";
import { Empty, Facts, Icon, Meta, PageHead, Section, Usdg, useNow } from "./ui";

const n = (v: number) => v.toLocaleString("en-US");

function Note({ children }: { children: string }) {
  return (
    <p className="ap-note pv-note">
      <Icon name="info" size={14} />
      {children}
    </p>
  );
}

/** On-time share, or "Limited history" under ten eligible assignments. Never a perfect score by default. */
function OnTime({ r }: { r: PublicRecord }) {
  const share = onTimeShare(r);
  if (share === null)
    return (
      <span className="pv-ontime">
        <span>Limited history</span>
        <span className="pv-sub">{r.eligible} eligible</span>
      </span>
    );
  return (
    <span className="pv-ontime">
      <span className="num">{share.toFixed(1)}%</span>
      <span className="pv-sub num">
        {r.onTime} of {r.eligible}
      </span>
    </span>
  );
}

export function ProvidersList() {
  return (
    <div className="ap-page">
      <PageHead title="Providers" context="Last 30 days. Example data." />
      <div className="ap-table-wrap">
        <table className="ap-table is-stack pv-table">
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col">Region</th>
              <th scope="col">Models</th>
              <th scope="col" className="r">
                On time
              </th>
              <th scope="col" className="r">
                Jobs
              </th>
              <th scope="col" className="r">
                Upheld claims
              </th>
            </tr>
          </thead>
          <tbody>
            {PUBLIC_RECORDS.map((r) => (
              <tr key={r.id}>
                <td className="ap-td-main">
                  <Link href={`/app/providers/${r.id}`} className="pv-name">
                    {r.name}
                  </Link>
                </td>
                <td data-k="Region">
                  <Meta icon="globe">{r.region}</Meta>
                </td>
                <td data-k="Models" className="pv-models">
                  {r.models.map((id) => getModel(id)?.name ?? id).join(", ")}
                </td>
                <td className="r" data-k="On time">
                  <OnTime r={r} />
                </td>
                <td className="r num" data-k="Jobs">
                  {r.assignments}
                </td>
                <td className="r num" data-k="Upheld claims">
                  {r.upheldClaims}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Providers that actually ran rows of this job: the winner, and a replacement that took over. */
function ranOn(j: Job) {
  const winner = j.offers.find((o) => o.id === j.winner)?.provider;
  const awarded = j.phase === "running" || j.phase === "delivered" || j.phase === "final" || (j.phase === "cancelled" && !!j.stop);
  if (!winner || !awarded) return [];
  const done = j.phase === "delivered" || j.phase === "final";
  return done && j.replacement ? [winner, j.replacement.to] : [winner];
}

export function ProviderView({ id }: { id: string }) {
  const s = useAppState();
  const now = useNow(1000);
  const r = recordById(id);

  if (!r) {
    return (
      <div className="ap-page">
        <PageHead title="Provider not found" />
        <Empty
          title={`No provider called ${id}`}
          art="provider-rack"
          action={
            <Link href="/app/providers" className="lp-btn lp-btn-primary">
              <Icon name="server" />
              All providers
            </Link>
          }
        >
          The example data has {PUBLIC_RECORDS.length} providers.
        </Empty>
      </div>
    );
  }

  const share = onTimeShare(r);
  const mine = s.hydrated && s.session ? s.jobs.filter((j) => ranOn(j).includes(r.name)) : [];

  return (
    <div className="ap-page">
      <PageHead
        title={r.name}
        context={
          <span className="ap-metas">
            <Meta icon="globe" label="Region">
              {r.region}
            </Meta>
            <Meta icon="cpu" label="Models">
              {r.models.length} models
            </Meta>
            <Meta icon="info">Example data</Meta>
          </span>
        }
        actions={
          <Link href="/app/providers" className="lp-btn">
            <Icon name="server" />
            All providers
          </Link>
        }
      />

      <Section id="pv-rec" title="Last 30 days">
        <Facts
          className="pv-facts"
          items={[
            {
              k: "On time",
              v:
                share === null ? (
                  <>
                    Limited <span className="unit">{r.eligible} eligible</span>
                  </>
                ) : (
                  <>
                    {share.toFixed(1)}%{" "}
                    <span className="unit">
                      {r.onTime} of {r.eligible}
                    </span>
                  </>
                ),
            },
            { k: "Jobs", v: n(r.assignments) },
            { k: "Rows accepted", v: n(r.acceptedRows) },
            { k: "Late", v: n(r.late) },
            { k: "Replaced", v: n(r.replacements) },
            { k: "Upheld claims", v: n(r.upheldClaims) },
          ]}
        />
        <Note>
          {`Under ${LIMITED_HISTORY} eligible jobs, so no on-time score yet.`}
        </Note>
      </Section>

      <Section id="pv-models" title="Models">
        <div className="ap-table-wrap">
          <table className="ap-table is-stack pv-table">
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Revision</th>
                <th scope="col" className="r">
                  Context
                </th>
              </tr>
            </thead>
            <tbody>
              {r.models.map((mid) => {
                const m = getModel(mid);
                return (
                  <tr key={mid}>
                    <td className="ap-td-main">{m?.name ?? mid}</td>
                    <td data-k="Revision" className="dim">
                      {m?.revision ?? ""}
                    </td>
                    <td className="r num" data-k="Context">
                      {m ? `${n(m.context)} tokens` : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="pv-jobs" title="Your jobs">
        {!s.hydrated || !now ? (
          <p className="ap-note">Loading</p>
        ) : !s.session ? (
          <Note>Sign in to see your jobs here.</Note>
        ) : mine.length === 0 ? (
          <Note>{`None of your jobs ran on ${r.name} yet.`}</Note>
        ) : (
          <div className="ap-table-wrap">
            <table className="ap-table is-stack pv-table">
              <thead>
                <tr>
                  <th scope="col">Job</th>
                  <th scope="col">Model</th>
                  <th scope="col">State</th>
                  <th scope="col" className="r">
                    Rows
                  </th>
                  <th scope="col" className="r">
                    Charged
                  </th>
                </tr>
              </thead>
              <tbody>
                {mine.map((j) => {
                  const charged = j.phase === "delivered" || j.phase === "final" ? j.charge : "0";
                  return (
                    <tr key={j.id}>
                      <td className="ap-td-main">
                        <Link href={`/app/jobs/${j.id}`} className="pv-name ap-id">
                          {j.id}
                        </Link>
                      </td>
                      <td data-k="Model">{getModel(j.model)?.name ?? j.model}</td>
                      <td data-k="State">
                        <StateChip state={workState(j, now)} />
                      </td>
                      <td className="r num" data-k="Rows">
                        {n(j.rows)}
                      </td>
                      <td className="r" data-k="Charged">
                        <Usdg micro={charged} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
