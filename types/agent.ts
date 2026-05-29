export interface IdleMessage {
  type: 'static' | 'dynamic';
  message: string;
}

export interface IdleConfig {
  threshold: number;
  first: IdleMessage;
  second: IdleMessage;
  last: { message: string };
}

export interface ResponseConfig {
  fillerPhrases: boolean;
  personality: string;
}

export interface EndCallConfig {
  maxDuration: number;
  enabled: boolean;
  condition: string;
  message: string;
  messageType: 'static' | 'dynamic';
}

export interface TransferConfig {
  enabled: boolean;
  customApiTransfer: boolean;
  transfer_options: any[];
}

export interface AgentConfig {
  customTtsProvider: string;
  customTtsVoiceId: string | null;
  customTtsVoiceName: string;
  customTtsSpeed: number;
  customTtsModel: string;
  customLlmProvider: string;
  customLlmModel: string;
  customLlmTemperature: number;
  customLlmStreaming: boolean;
  customSttProvider: string;
  customSttModel: string;
  customSttLanguage: string;
  customSttSilenceMs: number;
  customSttNoise: boolean;
  customSttNumerals: boolean;
  customSttSmartFmt: boolean;
  customSttDiarize: boolean;
  customSttInterruption: boolean;
}

export interface AgentData {
  id: string;
  name?: string;
  welcomeMessage: string;
  isDynamic: boolean;
  isInterruptible: boolean;
  flows: any[];
  language: string;
  voice: string;
  isGeminiNative: boolean;
  idleConfig?: IdleConfig;
  responseConfig?: ResponseConfig;
  endCallConfig?: EndCallConfig;
  transferConfig?: TransferConfig;
  [key: string]: any;
}
