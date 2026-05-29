export const STT_PROVIDERS = [
  { value: "deepgram_stream", label: "Deepgram" },
  { value: "azure", label: "Azure AI Speech" },
  { value: "sarvam", label: "Sarvam" },
  { value: "soniox", label: "Soniox" },
] as const;

export const PROVIDER_DEFAULTS: Record<string, { model: string; language: string }> = {
  deepgram_stream: { model: "nova-3", language: "English" },
  azure: { model: "azure-speech", language: "English (American)" },
  sarvam: { model: "saaras:v3", language: "English (India)" },
  soniox: { model: "stt-rt-preview", language: "English" },
};

export const LANGUAGES = {
  full: [
    "English (American)", "English (India)", "English (Australian)", "English (British)",
    "English", "Hindi", "Bengali", "Gujarati", "Tamil", "Telugu", "Marathi", "Kannada", "Spanish",
  ],
  sarvam: [
    "English (India)", "Hindi", "Bengali", "Gujarati", "Tamil", "Telugu", "Marathi", "Kannada",
  ],
};

export const MODELS = {
  deepgram: ["nova-3", "nova-2", "enhanced"],
  soniox: ["stt-rt-preview"],
  sarvam: ["saaras:v3", "saarika:v2.5", "saaras:v2.5"],
};
