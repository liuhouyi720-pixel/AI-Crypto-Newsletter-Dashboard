import crypto from "crypto";

export const buildContentHash = (title: string, url: string, rawContent: string): string => {
  return crypto.createHash("sha256").update(`${title}|${url}|${rawContent}`).digest("hex");
};
