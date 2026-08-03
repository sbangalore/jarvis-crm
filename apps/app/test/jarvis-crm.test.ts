import { afterEach, describe, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
const { listJarvisPeople } = await import("../lib/jarvis-crm");

const originalFetch = globalThis.fetch;

afterEach(() => {
	globalThis.fetch = originalFetch;
	delete process.env.JARVIS_CRM_API_URL;
	delete process.env.JARVIS_CRM_PROJECTION_TOKEN;
	delete process.env.JARVIS_CRM_PRINCIPAL_ID;
});

function configure() {
	process.env.JARVIS_CRM_API_URL = "https://jarvis.internal";
	process.env.JARVIS_CRM_PROJECTION_TOKEN = "projection-only-token";
	process.env.JARVIS_CRM_PRINCIPAL_ID = "11111111-1111-1111-1111-111111111111";
}

const person = {
	person_id: "22222222-2222-2222-2222-222222222222",
	display_name: "Alex Example",
	relationship_circle: "friend",
	timezone: "America/New_York",
	sensitivity: "normal",
	identities: [],
	interactions: [],
	work: [],
	preferences: [],
	personality: {},
	disclosure_policy: {},
	channel_policy: {},
	policy_ids: [],
	profile_revision: `sha256:${"a".repeat(64)}`,
};

describe("Jarvis CRM projection client", () => {
	test("is inert when projection credentials are absent", async () => {
		expect(await listJarvisPeople()).toEqual([]);
	});

	test("uses only the dedicated server-side projection identity", async () => {
		configure();
		globalThis.fetch = (async (input, init) => {
			expect(String(input)).toBe(
				"https://jarvis.internal/v1/crm/people?limit=500",
			);
			expect(new Headers(init?.headers).get("Authorization")).toBe(
				"Bearer projection-only-token",
			);
			expect(new Headers(init?.headers).get("X-Jarvis-Principal")).toBe(
				"11111111-1111-1111-1111-111111111111",
			);
			return Response.json([person]);
		}) as typeof fetch;
		expect((await listJarvisPeople())[0]?.display_name).toBe("Alex Example");
	});

	test("rejects an unversioned projection instead of guessing", async () => {
		configure();
		globalThis.fetch = (async () =>
			Response.json([{ ...person, profile_revision: "" }])) as unknown as typeof fetch;
		await expect(listJarvisPeople()).rejects.toThrow("projection shape");
	});
});
