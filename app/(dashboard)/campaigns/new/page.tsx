"use client";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { CsvUploader } from "@/components/campaigns/csv/CsvUploader";
import { CsvMappingTable } from "@/components/campaigns/csv/CsvMappingTable";
import { StepProgressBar } from "@/components/campaigns/new/StepProgressBar";
import { Step1CampaignConfig } from "@/components/campaigns/new/Step1CampaignConfig";
import { Step4LaunchReview } from "@/components/campaigns/new/Step4LaunchReview";

export default function NewCampaignWizard() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [campaignId, setCampaignId] = useState<string | null>(null);

  // ── Step 1 State ────────────────────────────────────────────────────────────
  const [name, setName] = useState("");
  const [agentId, setAgentId] = useState("");
  const [concurrencyLimit, setConcurrencyLimit] = useState(5);
  const [campaignType, setCampaignType] = useState<"batch" | "webhook">("batch");
  const [agents, setAgents] = useState<any[]>([]);

  // Derived: required script variables for the selected agent
  const selectedAgent = agents.find((a) => String(a.id) === agentId);
  const scriptVariables: string[] = (() => {
    const config = selectedAgent?.agent_configs;
    if (Array.isArray(config)) return config[0]?.script_variables ?? [];
    return config?.script_variables ?? [];
  })();

  // ── Advanced Settings ────────────────────────────────────────────────────────
  const [retryScheduleType, setRetryScheduleType] = useState<"immediate" | "next_day">("immediate");
  const [dailyStartTime, setDailyStartTime] = useState("09:00");
  const [dailyStopTime, setDailyStopTime] = useState("18:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [rescheduleEnabled, setRescheduleEnabled] = useState(true);
  const [outboundNumbers, setOutboundNumbers] = useState<string[]>([]);
  const [callsPerNumber, setCallsPerNumber] = useState(10);
  const [availableNumbers, setAvailableNumbers] = useState<any[]>([]);

  // ── Step 2 / 3 CSV State ─────────────────────────────────────────────────────
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<any[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  // ── Data Fetching ─────────────────────────────────────────────────────────────
  useEffect(() => {
    async function fetchConfig() {
      const aRes = await fetch("/api/voice-agents");
      if (aRes.ok) {
        const data = await aRes.json();
        setAgents(data.agents || []);
      }

      const pRes = await fetch("/api/phone-numbers");
      if (pRes.ok) {
        const data = await pRes.json();
        setAvailableNumbers(data.data || []);
      }
    }
    fetchConfig();
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────────
  const handleCreateDraft = async () => {
    if (!name || !agentId) {
      toast.warning("Please fill all fields");
      return;
    }

    if (campaignType === "batch") {
      setStep(2);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          agent_id: agentId,
          concurrency_limit: concurrencyLimit,
          campaign_type: campaignType,
          retry_schedule_type: retryScheduleType,
          daily_start_time: dailyStartTime,
          daily_stop_time: dailyStopTime,
          timezone,
          reschedule_enabled: rescheduleEnabled,
          outbound_numbers: outboundNumbers,
          calls_per_number: callsPerNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (campaignType === "webhook") {
        router.push(`/campaigns/${data.id}`);
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadComplete = (parsedHeaders: string[], parsedData: any[]) => {
    // Clean headers (trim whitespace)
    const cleanHeaders = parsedHeaders.map(h => h.trim());
    setHeaders(cleanHeaders);
    setPreview(parsedData);

    // Auto-map each required variable to the best-matching CSV header
    const allVars = ["phone_number", ...scriptVariables];
    const initialMapping: Record<string, string> = {};

    allVars.forEach((varName) => {
      const lowerVar = varName.toLowerCase();
      
      // Special handling for phone_number aliases
      if (lowerVar === "phone_number") {
        const phoneMatch = cleanHeaders.find(h => {
          const l = h.toLowerCase();
          return l === "phone" || l === "mobile" || l === "contact" || l.includes("phone") || l.includes("mobile");
        });
        if (phoneMatch) {
          initialMapping[varName] = phoneMatch;
          return;
        }
      }

      const terms = varName.replace(/_/g, " ").toLowerCase().split(" ");
      const match = cleanHeaders.find((h) => {
        const lower = h.toLowerCase();
        return terms.every((t) => lower.includes(t));
      });
      initialMapping[varName] = match ?? "";
    });

    setMapping(initialMapping);
    setStep(3);
  };

  const handleSaveMapping = async () => {
    if (!mapping["phone_number"]) {
      toast.warning("You must select a CSV column for the Phone Number variable.");
      return;
    }
    setIsSubmitting(true);
    try {
      let currentCampaignId = campaignId;

      // If campaign doesn't exist yet (batch mode with "No Draft" logic), create it now
      if (!currentCampaignId) {
        const cRes = await fetch("/api/campaigns", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            agent_id: agentId,
            concurrency_limit: concurrencyLimit,
            campaign_type: "batch",
            retry_schedule_type: retryScheduleType,
            daily_start_time: dailyStartTime,
            daily_stop_time: dailyStopTime,
            timezone,
            reschedule_enabled: rescheduleEnabled,
            outbound_numbers: outboundNumbers,
            calls_per_number: callsPerNumber,
          }),
        });
        const cData = await cRes.json();
        if (!cRes.ok) throw new Error(cData.error);
        currentCampaignId = cData.id;
        setCampaignId(cData.id);
      }

      const res = await fetch(`/api/campaigns/${currentCampaignId}/mapping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mapping, csvData: preview }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStep(4);
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLaunch = async () => {
    if (!campaignId) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/execute`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      router.push(`/campaigns/${campaignId}`);
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto space-y-6 pt-6">
      <StepProgressBar step={step} totalSteps={4} />

      <Card className="bg-card/60 border-border/50 backdrop-blur-sm shadow-sm">
        {step === 1 && (
          <CardContent>
            <Step1CampaignConfig
              name={name} setName={setName}
              campaignType={campaignType} setCampaignType={setCampaignType}
              agentId={agentId} setAgentId={setAgentId}
              agents={agents}
              concurrencyLimit={concurrencyLimit} setConcurrencyLimit={setConcurrencyLimit}
              retryScheduleType={retryScheduleType} setRetryScheduleType={setRetryScheduleType}
              dailyStartTime={dailyStartTime} setDailyStartTime={setDailyStartTime}
              dailyStopTime={dailyStopTime} setDailyStopTime={setDailyStopTime}
              timezone={timezone} setTimezone={setTimezone}
              rescheduleEnabled={rescheduleEnabled} setRescheduleEnabled={setRescheduleEnabled}
              availableNumbers={availableNumbers}
              outboundNumbers={outboundNumbers} setOutboundNumbers={setOutboundNumbers}
              callsPerNumber={callsPerNumber} setCallsPerNumber={setCallsPerNumber}
              isSubmitting={isSubmitting}
              onNext={handleCreateDraft}
              isWorkspaceReady={true}
            />
          </CardContent>
        )}

        {step === 2 && (
          <CardContent className="pt-6">
            <CsvUploader
              onUploadComplete={handleUploadComplete}
              onBack={() => setStep(1)}
            />
          </CardContent>
        )}

        {step === 3 && (
          <CardContent className="pt-6">
            <CsvMappingTable
              scriptVariables={scriptVariables}
              headers={headers}
              mapping={mapping}
              setMapping={setMapping}
              onBack={() => setStep(2)}
              onNext={handleSaveMapping}
              isSubmitting={isSubmitting}
            />
          </CardContent>
        )}

        {step === 4 && (
          <CardContent>
            <Step4LaunchReview
              isSubmitting={isSubmitting}
              onLaunch={handleLaunch}
              onBack={() => setStep(3)}
            />
          </CardContent>
        )}
      </Card>
    </div>
  );
}
