"use client";

import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CallLogsTab from "@/components/voice-agents/call-logs-tab";
import { useAgentDetails } from "@/hooks/useAgentDetails";
import AgentSkeleton from "@/components/voice-agents/agent-details/AgentSkeleton";
import AgentHeader from "@/components/voice-agents/agent-details/AgentHeader";
import AssistantSettingsCard from "@/components/voice-agents/agent-details/AssistantSettingsCard";
import WelcomeMessageCard from "@/components/voice-agents/agent-details/WelcomeMessageCard";
import FlowBuilder from "@/components/voice-agents/configurations/FlowBuilder";
import FieldExtractionCard from "@/components/voice-agents/agent-details/FieldExtractionCard";

import CallConfigurationCard from "@/components/voice-agents/agent-details/CallConfigurationCard";

export default function AgentEditPage() {
  const params = useParams();
  const agentId = params.agentId as string;

  const { state, setters, handlers } = useAgentDetails(agentId);

  if (state.isLoading) {
    return <AgentSkeleton />;
  }

  return (
    <div className="max-w-330 space-y-6">
      <AgentHeader
        agentId={agentId}
        agentName={state.agentData?.name}
        isTesting={state.isTesting}
        isDeploying={state.isDeploying}
        onTest={handlers.handleTestAgent}
        onDeploy={handlers.handleDeploy}
      />

      <Tabs defaultValue="agent-details" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="agent-details">Agent Details</TabsTrigger>
          <TabsTrigger value="call-configuration">Call Configuration</TabsTrigger>
          <TabsTrigger value="extractions">Data Extractions</TabsTrigger>
          <TabsTrigger value="logs">Call Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="agent-details" className="space-y-6">
          <AssistantSettingsCard
            selectedLanguage={state.selectedLanguage}
            onLanguageChange={setters.setSelectedLanguage}
            customConfig={state.customConfig}
            onCustomConfigChange={(updates: any) =>
              setters.setCustomConfig((prev: any) => ({ ...prev, ...updates }))
            }
          />

          <WelcomeMessageCard
            welcomeMessage={state.welcomeMessage}
            onWelcomeMessageChange={setters.setWelcomeMessage}
            isDynamic={state.isDynamic}
            onDynamicChange={setters.setIsDynamic}
            isInterruptible={state.isInterruptible}
            onInterruptibleChange={setters.setIsInterruptible}
          />

          <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-3">
            <CardHeader>
              <CardTitle>Conversational Flow</CardTitle>
            </CardHeader>
            <CardContent>
              <FlowBuilder
                items={state.flowItems}
                setItems={setters.setFlowItems}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="call-configuration" className="space-y-6">
          <CallConfigurationCard
            idleConfig={state.idleConfig}
            onIdleConfigChange={setters.setIdleConfig}
            responseConfig={state.responseConfig}
            onResponseConfigChange={setters.setResponseConfig}
            endCallConfig={state.endCallConfig}
            onEndCallConfigChange={setters.setEndCallConfig}
            transferConfig={state.transferConfig}
            onTransferConfigChange={setters.setTransferConfig}
          />
        </TabsContent>

        <TabsContent value="extractions" className="space-y-6">
          <div className="animate-fade-in-up">
            <FieldExtractionCard
              extractionConfig={state.extractionConfig}
              onExtractionConfigChange={setters.setExtractionConfig}
              hasAdvancedExtraction={state.hasAdvancedExtraction}
              onHasAdvancedExtractionChange={setters.setHasAdvancedExtraction}
              hasAgentPerformance={state.hasAgentPerformance}
              onHasAgentPerformanceChange={setters.setHasAgentPerformance}
            />
          </div>
        </TabsContent>

        <TabsContent value="logs">
          <CallLogsTab agentId={agentId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
