import "reflect-metadata";
import { describe, expect, test } from "bun:test";
import { validateEnv } from "../src/config/env.validation";

const base = {
	NODE_ENV: "test",
	DATABASE_URL: "postgresql://localhost:5432/crm_test",
	BETTER_AUTH_SECRET: "test-secret-at-least-thirty-two-characters",
	ALLOWED_SIGN_IN: "owner@example.com",
};

describe("OAuth environment validation", () => {
	test("accepts a Slack-only private deployment", () => {
		const env = validateEnv({
			...base,
			SLACK_CLIENT_ID: "client-id",
			SLACK_CLIENT_SECRET: "client-secret",
			SLACK_TEAM_ID: "T123",
		});
		expect(env.SLACK_TEAM_ID).toBe("T123");
		expect(env.API_HOST).toBe("0.0.0.0");
	});

	test("fails closed when no sign-in provider is configured", () => {
		expect(() => validateEnv(base)).toThrow(
			"configure at least one Google or Slack",
		);
	});

	test("rejects a partially configured provider", () => {
		expect(() =>
			validateEnv({ ...base, SLACK_CLIENT_ID: "client-id" }),
		).toThrow("client ID and secret must be set together");
	});
});
