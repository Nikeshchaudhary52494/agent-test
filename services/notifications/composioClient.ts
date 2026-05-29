import { Composio } from "@composio/core";

if (!process.env.COMPOSIO_API_KEY) {
  console.warn("COMPOSIO_API_KEY is not defined in environment variables.");
}

export const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY || "",
  toolkitVersions: {
    slack: "latest",
    SLACK: "latest"
  }
});
