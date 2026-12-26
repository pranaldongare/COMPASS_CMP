/** A part of a record's page: its name over a card. */
import * as React from "react";

import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/primitives";

export function RecordSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <section aria-labelledby={id}>
      <Card className="overflow-clip rounded-2xl">
        <CardHeader>
          <CardTitle id={id}>{title}</CardTitle>
        </CardHeader>
        <CardBody>{children}</CardBody>
      </Card>
    </section>
  );
}
