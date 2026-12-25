"use client";

import { useMinimalCheckoutMessages } from "@/components/checkout/minimalCheckoutMessages";

export type BankDetails = {
  bank_name?: string | null;
  account_name?: string | null;
  account_number?: string | null;
  routing_number?: string | null;
  branch?: string | null;
};

/** Account to pay into. Renders nothing until an account number is set in the admin. */
export function BankTransferDetails({ details }: { details?: BankDetails | null }) {
  const { tr } = useMinimalCheckoutMessages();
  if (!details?.account_number) return null;

  const rows = [
    [tr("bank_name"), details.bank_name],
    [tr("account_name"), details.account_name],
    [tr("account_number"), details.account_number],
    [tr("branch"), details.branch],
    [tr("routing_number"), details.routing_number],
  ].filter(([, value]) => value);

  return (
    <div className="rounded-xl bg-muted/50 p-4 text-sm">
      <dl className="space-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="select-all break-words text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-muted-foreground">{tr("bank_reference")}</p>
    </div>
  );
}
