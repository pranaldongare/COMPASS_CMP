/**
 * Monitoring (2026-12-02): Grafana, opened from the console by the
 * administrator - only the administrator.
 *
 * The console never talks to Grafana. It asks the API for a one-minute token
 * and Grafana's address with it; the browser opens that once, and Grafana
 * keeps its own session from then on (at most 12 hours).
 */
import { apiGet, apiPost } from "@/lib/api";
import type { Timestamp } from "@/types";

export interface MonitoringStatus {
  /** Grafana's address and a signing key are both set on the server. */
  enabled: boolean;
}

export interface MonitoringToken {
  /** Grafana's address with the token in it. Open it once. */
  url: string;
  expires_at: Timestamp;
}

export const monitoringKey = ["monitoring"] as const;

export function getMonitoring(): Promise<MonitoringStatus> {
  return apiGet<MonitoringStatus>("/monitoring");
}

export function openMonitoringToken(): Promise<MonitoringToken> {
  return apiPost<MonitoringToken>("/monitoring/token");
}
