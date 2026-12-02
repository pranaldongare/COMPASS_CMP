/**
 * Monitoring (2026-12-02): the administrator opens Grafana from here.
 *
 * Grafana shows how the platform runs - services up or down, errors, queues,
 * the key service, the relay, the servers - and never a person's record. It
 * takes nobody's password: the console signs the administrator in with a
 * one-minute token, and Grafana keeps its own session for up to 12 hours.
 */
"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Activity, ExternalLink } from "lucide-react";

import { PageHeader } from "@/components/layout/app-shell";
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui/primitives";
import {
  getMonitoring,
  monitoringKey,
  openMonitoringToken,
} from "@/features/monitoring/api";
import { isApiError } from "@/lib/errors";
import { useToast } from "@/providers";

/** The tab is opened before the token is asked for, so no popup blocker
 *  stops it; it is pointed at Grafana once the token arrives, or closed. */
function openBlankTab(): Window | null {
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  return tab;
}

export default function MonitoringPage() {
  const toast = useToast();
  const status = useQuery({ queryKey: monitoringKey, queryFn: getMonitoring });
  const open = useMutation({ mutationFn: openMonitoringToken });

  async function openGrafana() {
    const tab = openBlankTab();
    try {
      const { url } = await open.mutateAsync();
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch (err) {
      tab?.close();
      toast.error(
        "Monitoring did not open",
        isApiError(err) ? err.userMessage() : "Try again in a moment.",
      );
    }
  }

  return (
    <>
      <PageHeader
        title="Monitoring"
        description="Grafana: how the platform's services, queues and servers are running."
      />
      {status.isLoading && <Skeleton className="h-48" />}
      {status.error && (
        <Alert tone="danger" title="Could not check the monitoring">
          {status.error.message}
        </Alert>
      )}
      {status.data && (
        <Card>
          <CardHeader>
            <CardTitle>Grafana</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4">
            <p className="text-sm text-text-muted">
              Dashboards and alerts for the API, the background work, the key service, the
              relay, the database, Redis, the servers and the portal on AWS. No
              person&apos;s record is in it. You are signed in to Grafana as yourself, for
              up to 12 hours; each time you open it is on the audit trail.
            </p>
            {status.data.enabled ? (
              <Button
                variant="primary"
                onClick={() => void openGrafana()}
                loading={open.isPending}
              >
                <Activity className="h-4 w-4" aria-hidden />
                Open monitoring
                <ExternalLink className="h-4 w-4" aria-hidden />
              </Button>
            ) : (
              <Alert tone="info" title="Monitoring is not set up">
                Grafana&apos;s address and the key that signs you in are set on the API
                server (GRAFANA_URL and MONITORING_TOKEN_PRIVATE_KEY). Ask whoever runs the
                servers.
              </Alert>
            )}
          </CardBody>
        </Card>
      )}
    </>
  );
}
