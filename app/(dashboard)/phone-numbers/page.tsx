"use client";

import { useEffect, useState } from "react";
import { Phone } from "lucide-react";
import { PhoneNumbersList } from "@/components/phone-numbers/phone-numbers-list";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  StatsCardsSkeleton,
  TableSkeleton,
} from "@/components/shared/loading-skeletons";
import { summarizePhoneNumbers } from "@/lib/omnidim/phone-numbers";
import type { AgentOption, PhoneNumber } from "@/lib/types";

export default function PhoneNumbersPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [numbers, setNumbers] = useState<PhoneNumber[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState("all");

  useEffect(() => {
    async function loadAgentIds() {
      try {
        const res = await fetch("/api/account/agents", { cache: "no-store" });
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || "Failed to load account agents");
        }
        setAgents(Array.isArray(payload.agents) ? payload.agents : []);
      } catch (err) {
        console.error("Failed to fetch account agent IDs:", err);
        setAgents([]);
      }
    }
    loadAgentIds();
  }, []);

  useEffect(() => {
    async function loadPhoneNumbers() {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedAgentId !== "all") {
          params.set("agent_id", selectedAgentId);
        }
        const path = params.size
          ? `/api/phone-numbers?${params.toString()}`
          : "/api/phone-numbers";
        const res = await fetch(path);
        const payload = await res.json();

        if (!res.ok) {
          throw new Error(payload.error || "Failed to load phone numbers");
        }

        setNumbers(Array.isArray(payload.data) ? payload.data : []);
      } catch (err) {
        console.error("Failed to fetch phone numbers:", err);
        setNumbers([]);
      } finally {
        setIsLoading(false);
      }
    }

    loadPhoneNumbers();
  }, [selectedAgentId]);

  const summaryStats = summarizePhoneNumbers(numbers);
  const summary = [
    {
      label: "Total Numbers",
      value: summaryStats.total.toLocaleString(),
      color: "text-foreground",
    },
    {
      label: "Active",
      value: summaryStats.active.toLocaleString(),
      color: "text-foreground",
    },
    {
      label: "Inbound",
      value: summaryStats.inbound.toLocaleString(),
      color: "text-foreground",
    },
    {
      label: "Outbound",
      value: summaryStats.outbound.toLocaleString(),
      color: "text-foreground",
    },
    {
      label: "Total Mins Used",
      value: summaryStats.totalMinutes.toFixed(2),
      color: "text-foreground",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center gap-2\">
        <select
          value={selectedAgentId}
          onChange={(e) => setSelectedAgentId(e.target.value)}
          className="h-9 rounded-md border border-border/50 bg-card/60 px-3 text-xs text-foreground"
        >
          <option value="all">All agents</option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>
      </div>
      {isLoading ? (
        <StatsCardsSkeleton />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {summary.map((stat, i) => (
            <Card
              key={stat.label}
              className={`border-border/50 bg-card/60 animate-fade-in-up stagger-${i + 1}`}
            >
              <CardHeader className="pb-1 pt-4 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-4 px-4">
                <p className={`text-2xl font-bold ${stat.color}`}>
                  {stat.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-5">
        <CardHeader className="pb-4 flex flex-row items-center gap-2">
          <Phone className="h-4 w-4 text-primary" />
          <CardTitle className="text-base font-semibold">
            Phone Numbers
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TableSkeleton rows={5} cols={6} />
          ) : (
            <PhoneNumbersList
              numbers={numbers}
              onRefresh={() => {
                const params = new URLSearchParams();
                if (selectedAgentId !== "all") {
                  params.set("agent_id", selectedAgentId);
                }
                const path = params.size
                  ? `/api/phone-numbers?${params.toString()}`
                  : "/api/phone-numbers";
                fetch(path)
                  .then((res) => res.json())
                  .then((payload) => {
                    setNumbers(Array.isArray(payload.data) ? payload.data : []);
                  });
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
