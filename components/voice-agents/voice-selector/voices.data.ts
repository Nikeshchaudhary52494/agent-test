export type Voice = {
  id: string;
  name: string;
  provider: string;
  model: string;
  tags: string[];
};

export const VOICES: Record<string, Voice[]> = {
  Cartesia: [
    {
      id: "a167e0f3-df7e-4d52-a9c3-f949145efdab",
      name: "Blake",
      provider: "Cartesia",
      model: "sonic-3",
      tags: ["masculine", "energetic", "american"],
    },
    {
      id: "5c5ad5e7-1020-476b-8b91-fdcbe9cc313c",
      name: "Daniela",
      provider: "Cartesia",
      model: "sonic-3",
      tags: ["feminine", "calm", "mexican"],
    },
    {
      id: "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
      name: "Jacqueline",
      provider: "Cartesia",
      model: "sonic-3",
      tags: ["feminine", "confident", "american"],
    },
    {
      id: "f31cc6a7-c1e8-4764-980c-60a361443dd1",
      name: "Robyn",
      provider: "Cartesia",
      model: "sonic-3",
      tags: ["feminine", "neutral", "australian"],
    },
  ],
  Sarvam: [
    // Bulbul v2 (Legacy)
    { id: "anushka", name: "Anushka", provider: "Sarvam", model: "bulbul:v2", tags: ["feminine", "clear", "professional", "legacy"] },
    { id: "manisha", name: "Manisha", provider: "Sarvam", model: "bulbul:v2", tags: ["feminine", "warm", "friendly", "legacy"] },
    { id: "vidya", name: "Vidya", provider: "Sarvam", model: "bulbul:v2", tags: ["feminine", "articulate", "precise", "legacy"] },
    { id: "arya", name: "Arya", provider: "Sarvam", model: "bulbul:v2", tags: ["feminine", "young", "energetic", "legacy"] },
    { id: "abhilash", name: "Abhilash", provider: "Sarvam", model: "bulbul:v2", tags: ["masculine", "deep", "authoritative", "legacy"] },
    { id: "karun", name: "Karun", provider: "Sarvam", model: "bulbul:v2", tags: ["masculine", "natural", "conversational", "legacy"] },
    { id: "hitesh", name: "Hitesh", provider: "Sarvam", model: "bulbul:v2", tags: ["masculine", "professional", "engaging", "legacy"] },

    // Bulbul v3 (Male)
    { id: "shubh", name: "Shubh", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "default", "hindi", "english"] },
    { id: "aditya", name: "Aditya", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "rahul", name: "Rahul", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "rohan", name: "Rohan", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "amit", name: "Amit", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "dev", name: "Dev", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "ratan", name: "Ratan", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "varun", name: "Varun", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "manan", name: "Manan", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "sumit", name: "Sumit", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "kabir", name: "Kabir", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "aayan", name: "Aayan", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "ashutosh", name: "Ashutosh", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "advait", name: "Advait", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "anand", name: "Anand", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "tarun", name: "Tarun", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "sunny", name: "Sunny", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "mani", name: "Mani", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "gokul", name: "Gokul", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "vijay", name: "Vijay", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "mohit", name: "Mohit", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "rehan", name: "Rehan", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },
    { id: "soham", name: "Soham", provider: "Sarvam", model: "bulbul:v3", tags: ["masculine", "hindi", "english"] },

    // Bulbul v3 (Female)
    { id: "ritu", name: "Ritu", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "priya", name: "Priya", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "neha", name: "Neha", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "pooja", name: "Pooja", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "simran", name: "Simran", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "kavya", name: "Kavya", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "ishita", name: "Ishita", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "shreya", name: "Shreya", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "roopa", name: "Roopa", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "tanya", name: "Tanya", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "shruti", name: "Shruti", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "suhani", name: "Suhani", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "kavitha", name: "Kavitha", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
    { id: "rupali", name: "Rupali", provider: "Sarvam", model: "bulbul:v3", tags: ["feminine", "hindi", "english"] },
  ]
};
