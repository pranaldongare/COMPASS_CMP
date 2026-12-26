/** Of everything she was asked for, how much she allows now: a half dial, and under
 *  it her consents by how they stand. */
import { Dial, number, percent } from "@/components/charts";

export function Allowed({
  granted,
  asked,
  states,
}: {
  /** Purposes she said yes to, and all she was asked about. */
  granted: number;
  asked: number;
  states: { key: string; name: string; count: number }[];
}) {
  return (
    <div className="allowed my-auto flex flex-col items-center">
      <Dial
        value={percent(granted, asked)}
        parts={[
          {
            key: "granted",
            share: asked > 0 ? granted / asked : 0,
            color: "var(--viz-one)",
          },
        ]}
        className="max-w-56"
      />
      <p className="mt-3 text-xs text-text-muted">
        <span className="tabular font-semibold text-text">
          {number(granted)} of {number(asked)}
        </span>{" "}
        {asked === 1 ? "purpose" : "purposes"} allowed
      </p>
      <dl className="mt-6 flex w-full divide-x divide-border border-t border-border/60 pt-4">
        {states.map((s) => (
          <div
            key={s.key}
            className="flex min-w-0 flex-1 flex-col-reverse justify-end px-1 text-center"
          >
            <dt className="mt-0.5 text-xs leading-tight text-text-muted">{s.name}</dt>
            <dd className="tabular text-lg leading-tight font-bold text-text">
              {number(s.count)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
