import { afterEach, describe, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
const {
	listJarvisCrmActions,
	listJarvisPeople,
	proposeJarvisProfileChange,
	proposeJarvisProfileRollback,
} = await import("../lib/jarvis-crm");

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
	interactions: [
		{
			event_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
			provider: "imessage",
			account_id: "personal",
			event_type: "message",
			summary: "Dinner Thursday",
			source_uri: "imessage://thread/1",
			occurred_at: "2026-08-02T12:00:00Z",
			requires_response: true,
			provider_event_id: "message-1",
			provider_thread_id: "chat-guid-1",
			direction: "inbound",
		},
	],
	work: [
		{
			item_id: "dddddddd-dddd-dddd-dddd-dddddddddddd",
			item_type: "commitment",
			description: "Book dinner",
			due_at: null,
			status: "open",
			review_state: "confirmed",
			source_event_ids: ["cccccccc-cccc-cccc-cccc-cccccccccccc"],
			source_uris: ["imessage://thread/1"],
		},
	],
	preferences: [],
	households: [
		{
			household_id: "33333333-3333-3333-3333-333333333333",
			label: "Home Household",
			role: "parent",
			timezone: "America/New_York",
			shared_address_vault_ref: "vault://identity/shared-home",
			source_ref_hash: `sha256:${"b".repeat(64)}`,
			preferences: [
				{
					preference_id: "55555555-5555-5555-5555-555555555555",
					key: "Dinner time",
					value: "6:30 PM",
					source_ref_hash: `sha256:${"d".repeat(64)}`,
				},
			],
			important_dates: [
				{
					important_date_id: "66666666-6666-6666-6666-666666666666",
					label: "Anniversary",
					date_value: "2020-09-12",
					recurrence: "annual" as const,
					source_ref_hash: `sha256:${"e".repeat(64)}`,
				},
			],
		},
	],
	organizations: [
		{
			organization_id: "44444444-4444-4444-4444-444444444444",
			name: "Example Foundation",
			relationship_type: "community",
			role: "chair",
			source_ref_hash: `sha256:${"c".repeat(64)}`,
			projects: [
				{
					organization_project_id: "77777777-7777-7777-7777-777777777777",
					project_ref: "jarvis://project/community-garden",
					label: "Community garden",
					source_ref_hash: `sha256:${"f".repeat(64)}`,
				},
			],
		},
	],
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
		globalThis.fetch = (async (
			input: RequestInfo | URL,
			init?: RequestInit,
		) => {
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
		}) as unknown as typeof fetch;
		expect((await listJarvisPeople())[0]?.display_name).toBe("Alex Example");
		expect((await listJarvisPeople())[0]?.households[0]?.role).toBe("parent");
		expect((await listJarvisPeople())[0]?.households[0]?.important_dates[0]?.recurrence).toBe("annual");
		expect((await listJarvisPeople())[0]?.organizations[0]?.name).toBe(
			"Example Foundation",
		);
		expect((await listJarvisPeople())[0]?.organizations[0]?.projects[0]?.label).toBe("Community garden");
	});

	test("rejects an unversioned projection instead of guessing", async () => {
		configure();
		globalThis.fetch = (async () =>
			Response.json([
				{ ...person, profile_revision: "" },
			])) as unknown as typeof fetch;
		await expect(listJarvisPeople()).rejects.toThrow("projection shape");
	});

	test("creates an exact revision-bound profile proposal", async () => {
		configure();
		let request: Request | undefined;
		globalThis.fetch = (async (
			input: RequestInfo | URL,
			init?: RequestInit,
		) => {
			request = new Request(input, init);
			return Response.json({
				action_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
				payload_hash: `sha256:${"b".repeat(64)}`,
				status: "proposed",
				expires_at: "2026-08-03T12:00:00Z",
			});
		}) as unknown as typeof fetch;

		await proposeJarvisProfileChange(
			person,
			{ personality: { warmth: "high", brevity: "brief" } },
			"Use the confirmed conversational style",
		);

		expect(request?.method).toBe("POST");
		expect(request?.headers.get("Authorization")).toBe(
			"Bearer projection-only-token",
		);
		expect(await request?.json()).toEqual({
			expected_revision: person.profile_revision,
			expected_policy_ids: person.policy_ids,
			reason: "Use the confirmed conversational style",
			source_uri: "jarvis-crm://relationships",
			personality: { warmth: "high", brevity: "brief" },
		});
	});

	test("does not send empty or stale profile proposals", async () => {
		configure();
		let calls = 0;
		globalThis.fetch = (async () => {
			calls += 1;
			return new Response(null, { status: 409 });
		}) as unknown as typeof fetch;
		await expect(
			proposeJarvisProfileChange(person, {}, "reason"),
		).rejects.toThrow("At least one");
		await expect(
			proposeJarvisProfileChange(person, { sensitivity: "private" }, "reason"),
		).rejects.toThrow("reload");
		expect(calls).toBe(1);
	});

	test("reads only the purpose-limited CRM action status projection", async () => {
		configure();
		globalThis.fetch = (async () =>
			Response.json([
				{
					action_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
					operation: "update_relationship_profile",
					status: "proposed",
					created_at: "2026-08-03T12:00:00Z",
					expires_at: "2026-08-03T12:15:00Z",
					operation_id: null,
					person_id: null,
					operation_status: null,
					receipt_id: null,
					error_code: null,
				},
			])) as unknown as typeof fetch;
		expect((await listJarvisCrmActions())[0]?.status).toBe("proposed");
	});

	test("creates a current revision-bound rollback proposal", async () => {
		configure();
		let request: Request | undefined;
		globalThis.fetch = (async (
			input: RequestInfo | URL,
			init?: RequestInit,
		) => {
			request = new Request(input, init);
			return Response.json({
				action_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
				payload_hash: `sha256:${"c".repeat(64)}`,
				status: "proposed",
				expires_at: "2026-08-03T12:15:00Z",
			});
		}) as unknown as typeof fetch;
		await proposeJarvisProfileRollback(
			person,
			"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
			"Restore the confirmed prior profile",
		);
		expect(String(request?.url)).toContain(
			"/v1/crm/profile-operations/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/rollback-proposals",
		);
		expect(await request?.json()).toEqual({
			expected_revision: person.profile_revision,
			expected_policy_ids: person.policy_ids,
			reason: "Restore the confirmed prior profile",
		});
	});
});
