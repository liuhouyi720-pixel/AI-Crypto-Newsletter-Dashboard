import { env } from "../configEnv";
import { prisma } from "../lib/prisma";

const KEY_OPENAI_API = "OPENAI_API_KEY";
const KEY_OPENAI_MODEL = "OPENAI_MODEL";
const DEFAULT_MODEL = "gpt-4.1-mini";

const clean = (value?: string | null): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (trimmed === "your_openai_api_key_here") return undefined;
  return trimmed;
};

export interface OpenAISettingsSnapshot {
  apiKey?: string;
  model: string;
  hasApiKey: boolean;
  keySource: "env" | "db" | "none";
}

export const getOpenAISettings = async (): Promise<OpenAISettingsSnapshot> => {
  const [dbApiKey, dbModel] = await Promise.all([getSettingValue(KEY_OPENAI_API), getSettingValue(KEY_OPENAI_MODEL)]);

  const fromDb = clean(dbApiKey);
  const fromEnv = clean(env.OPENAI_API_KEY);
  const apiKey = fromDb || fromEnv;
  const keySource: "env" | "db" | "none" = fromDb ? "db" : fromEnv ? "env" : "none";

  const model = clean(dbModel) || clean(env.OPENAI_MODEL) || DEFAULT_MODEL;

  return {
    apiKey,
    model,
    hasApiKey: Boolean(apiKey),
    keySource
  };
};

export const saveOpenAISettings = async (input: { apiKey?: string; model?: string }) => {
  const key = clean(input.apiKey);
  const model = clean(input.model);

  if (typeof input.apiKey === "string") {
    if (key) {
      await upsertSettingValue(KEY_OPENAI_API, key);
    } else {
      await deleteSettingValue(KEY_OPENAI_API);
    }
  }

  if (typeof input.model === "string") {
    if (model) {
      await upsertSettingValue(KEY_OPENAI_MODEL, model);
    } else {
      await deleteSettingValue(KEY_OPENAI_MODEL);
    }
  }

  return getOpenAISettings();
};

const getSettingValue = async (key: string): Promise<string | undefined> => {
  const rows = await prisma.$queryRaw<Array<{ value: string }>>`
    SELECT value
    FROM AppSetting
    WHERE key = ${key}
    LIMIT 1
  `;
  return rows[0]?.value;
};

const upsertSettingValue = async (key: string, value: string): Promise<void> => {
  await prisma.$executeRaw`
    INSERT INTO AppSetting (id, key, value, createdAt, updatedAt)
    VALUES (${`setting_${key}`}, ${key}, ${value}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = CURRENT_TIMESTAMP
  `;
};

const deleteSettingValue = async (key: string): Promise<void> => {
  await prisma.$executeRaw`DELETE FROM AppSetting WHERE key = ${key}`;
};
