import "server-only";

export type JarvisIdentity = {
	identity_id: string;
	provider: string;
	account_id: string;
	address_or_handle: string;
	verification_status: string;
	verified_at: string | null;
};

export type JarvisInteraction = {
	event_id: string;
	provider: string;
	account_id: string;
	event_type: string;
	summary: string;
	source_uri: string;
	occurred_at: string;
	requires_response: boolean;
	provider_event_id: string;
	provider_thread_id: string;
	direction: string;
};

export type JarvisWork = {
	item_id: string;
	item_type: string;
	description: string;
	due_at: string | null;
	status: string;
	review_state: string;
	source_event_ids: string[];
	source_uris: string[];
};

export type JarvisHouseholdMembership = {
	household_id: string;
	label: string;
	role: string;
	timezone: string | null;
	shared_address_vault_ref: string | null;
	source_ref_hash: string;
	preferences: {
		preference_id: string;
		key: string;
		value: string;
		source_ref_hash: string;
	}[];
	important_dates: {
		important_date_id: string;
		label: string;
		date_value: string;
		recurrence: "once" | "annual";
		source_ref_hash: string;
	}[];
};

export type JarvisOrganizationMembership = {
	organization_id: string;
	name: string;
	relationship_type: string;
	role: string;
	source_ref_hash: string;
	projects: {
		organization_project_id: string;
		project_ref: string;
		label: string;
		source_ref_hash: string;
	}[];
};

export type JarvisPerson = {
	person_id: string;
	display_name: string;
	relationship_circle: string;
	timezone: string | null;
	sensitivity: string;
	identities: JarvisIdentity[];
	interactions: JarvisInteraction[];
	work: JarvisWork[];
	preferences: unknown[];
	households: JarvisHouseholdMembership[];
	organizations: JarvisOrganizationMembership[];
	personality: Record<string, unknown>;
	disclosure_policy: Record<string, unknown>;
	channel_policy: Record<string, unknown>;
	policy_ids: string[];
	profile_revision: string;
};

export type JarvisProfileChanges = Partial<
	Pick<
		JarvisPerson,
		| "display_name"
		| "relationship_circle"
		| "timezone"
		| "sensitivity"
		| "personality"
		| "disclosure_policy"
		| "channel_policy"
	>
>;

export type JarvisChangeProposal = {
	action_id: string;
	payload_hash: string;
	status: string;
	expires_at: string;
};

export type JarvisCrmActionStatus = {
	action_id: string;
	operation: string;
	status: string;
	created_at: string;
	expires_at: string;
	operation_id: string | null;
	person_id: string | null;
	operation_status: string | null;
	receipt_id: string | null;
	error_code: string | null;
};

function configuration(): {
	url: URL;
	token: string;
	principal: string;
} | null {
	const rawUrl = process.env.JARVIS_CRM_API_URL?.trim();
	const token = process.env.JARVIS_CRM_PROJECTION_TOKEN?.trim();
	const principal = process.env.JARVIS_CRM_PRINCIPAL_ID?.trim();
	if (!rawUrl && !token && !principal) return null;
	if (!rawUrl || !token || !principal) {
		throw new Error("Jarvis CRM projection configuration is incomplete");
	}
	const url = new URL(rawUrl);
	if (!new Set(["http:", "https:"]).has(url.protocol)) {
		throw new Error("Jarvis CRM projection URL must use HTTP or HTTPS");
	}
	return { url, token, principal };
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parsePerson(value: unknown): JarvisPerson {
	if (!isRecord(value)) throw new Error("Invalid Jarvis person projection");
	const strings = [
		"person_id",
		"display_name",
		"relationship_circle",
		"sensitivity",
	];
	if (strings.some((key) => typeof value[key] !== "string")) {
		throw new Error("Invalid Jarvis person identity");
	}
	if (
		typeof value.profile_revision !== "string" ||
		!/^sha256:[0-9a-f]{64}$/.test(value.profile_revision) ||
		!Array.isArray(value.identities) ||
		!Array.isArray(value.interactions) ||
		!Array.isArray(value.work) ||
		!Array.isArray(value.preferences) ||
		!Array.isArray(value.households) ||
		!Array.isArray(value.organizations) ||
		!Array.isArray(value.policy_ids) ||
		!isRecord(value.personality) ||
		!isRecord(value.disclosure_policy) ||
		!isRecord(value.channel_policy)
	) {
		throw new Error("Invalid Jarvis person projection shape");
	}
	const identities = value.identities.map((identity) => {
		if (!isRecord(identity))
			throw new Error("Invalid Jarvis identity projection");
		for (const key of [
			"identity_id",
			"provider",
			"account_id",
			"address_or_handle",
			"verification_status",
		]) {
			if (typeof identity[key] !== "string")
				throw new Error("Invalid Jarvis identity projection");
		}
		return identity as JarvisIdentity;
	});
	const interactions = value.interactions.map((interaction) => {
		if (!isRecord(interaction))
			throw new Error("Invalid Jarvis interaction projection");
		for (const key of [
			"event_id",
			"provider",
			"account_id",
			"event_type",
			"summary",
			"source_uri",
			"occurred_at",
			"provider_event_id",
			"provider_thread_id",
			"direction",
		]) {
			if (typeof interaction[key] !== "string")
				throw new Error("Invalid Jarvis interaction projection");
		}
		if (typeof interaction.requires_response !== "boolean")
			throw new Error("Invalid Jarvis interaction projection");
		return interaction as JarvisInteraction;
	});
	const work = value.work.map((item) => {
		if (!isRecord(item)) throw new Error("Invalid Jarvis work projection");
		for (const key of [
			"item_id",
			"item_type",
			"description",
			"status",
			"review_state",
		]) {
			if (typeof item[key] !== "string")
				throw new Error("Invalid Jarvis work projection");
		}
		if (
			(item.due_at !== null && typeof item.due_at !== "string") ||
			!Array.isArray(item.source_event_ids) ||
			!item.source_event_ids.every((row) => typeof row === "string") ||
			!Array.isArray(item.source_uris) ||
			!item.source_uris.every((row) => typeof row === "string")
		) {
			throw new Error("Invalid Jarvis work projection");
		}
		return item as JarvisWork;
	});
	const households = value.households.map((membership) => {
		if (!isRecord(membership))
			throw new Error("Invalid Jarvis household membership projection");
		for (const key of ["household_id", "label", "role", "source_ref_hash"]) {
			if (typeof membership[key] !== "string")
				throw new Error("Invalid Jarvis household membership projection");
		}
		if (
			(membership.timezone !== null && typeof membership.timezone !== "string") ||
			(membership.shared_address_vault_ref !== null &&
				typeof membership.shared_address_vault_ref !== "string") ||
			!/^sha256:[0-9a-f]{64}$/.test(membership.source_ref_hash as string) ||
			!Array.isArray(membership.preferences) ||
			!Array.isArray(membership.important_dates)
		) throw new Error("Invalid Jarvis household membership projection");
		for (const preference of membership.preferences) {
			if (!isRecord(preference) || ["preference_id", "key", "value", "source_ref_hash"].some(
				(key) => typeof preference[key] !== "string",
			) || !/^sha256:[0-9a-f]{64}$/.test(preference.source_ref_hash as string))
				throw new Error("Invalid Jarvis household preference projection");
		}
		for (const importantDate of membership.important_dates) {
			if (!isRecord(importantDate) || [
				"important_date_id", "label", "date_value", "recurrence", "source_ref_hash",
			].some((key) => typeof importantDate[key] !== "string") ||
				!new Set(["once", "annual"]).has(importantDate.recurrence as string) ||
				!/^sha256:[0-9a-f]{64}$/.test(importantDate.source_ref_hash as string))
				throw new Error("Invalid Jarvis household important date projection");
		}
		return membership as JarvisHouseholdMembership;
	});
	const organizations = value.organizations.map((membership) => {
		if (!isRecord(membership))
			throw new Error("Invalid Jarvis organization membership projection");
		for (const key of [
			"organization_id", "name", "relationship_type", "role", "source_ref_hash",
		]) {
			if (typeof membership[key] !== "string")
				throw new Error("Invalid Jarvis organization membership projection");
		}
		if (!/^sha256:[0-9a-f]{64}$/.test(membership.source_ref_hash as string) ||
			!Array.isArray(membership.projects))
			throw new Error("Invalid Jarvis organization membership projection");
		for (const project of membership.projects) {
			if (!isRecord(project) || [
				"organization_project_id", "project_ref", "label", "source_ref_hash",
			].some((key) => typeof project[key] !== "string") ||
				!/^sha256:[0-9a-f]{64}$/.test(project.source_ref_hash as string))
				throw new Error("Invalid Jarvis organization project projection");
		}
		return membership as JarvisOrganizationMembership;
	});
	return { ...value, identities, interactions, work, households, organizations } as JarvisPerson;
}

export function jarvisCrmConfigured(): boolean {
	return configuration() !== null;
}

export async function listJarvisPeople(limit = 500): Promise<JarvisPerson[]> {
	if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
		throw new Error("Jarvis CRM projection limit is invalid");
	}
	const config = configuration();
	if (!config) return [];
	const endpoint = new URL("/v1/crm/people", config.url);
	endpoint.searchParams.set("limit", String(limit));
	const response = await fetch(endpoint, {
		cache: "no-store",
		headers: {
			Authorization: `Bearer ${config.token}`,
			"X-Jarvis-Principal": config.principal,
		},
		signal: AbortSignal.timeout(10_000),
	});
	if (!response.ok)
		throw new Error(`Jarvis CRM projection unavailable (${response.status})`);
	const payload: unknown = await response.json();
	if (!Array.isArray(payload) || payload.length > limit) {
		throw new Error("Invalid Jarvis CRM projection response");
	}
	return payload.map(parsePerson);
}

export async function getJarvisPerson(personId: string): Promise<JarvisPerson> {
	if (!/^[0-9a-f-]{36}$/i.test(personId))
		throw new Error("Invalid Jarvis person ID");
	const config = configuration();
	if (!config) throw new Error("Jarvis CRM projection is not configured");
	const endpoint = new URL(
		`/v1/crm/people/${encodeURIComponent(personId)}`,
		config.url,
	);
	const response = await fetch(endpoint, {
		cache: "no-store",
		headers: {
			Authorization: `Bearer ${config.token}`,
			"X-Jarvis-Principal": config.principal,
		},
		signal: AbortSignal.timeout(10_000),
	});
	if (!response.ok)
		throw new Error(
			`Jarvis person projection unavailable (${response.status})`,
		);
	return parsePerson(await response.json());
}

export async function listJarvisCrmActions(
	limit = 20,
): Promise<JarvisCrmActionStatus[]> {
	if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
		throw new Error("Jarvis CRM action limit is invalid");
	}
	const config = configuration();
	if (!config) return [];
	const endpoint = new URL("/v1/crm/actions", config.url);
	endpoint.searchParams.set("limit", String(limit));
	const response = await fetch(endpoint, {
		cache: "no-store",
		headers: {
			Authorization: `Bearer ${config.token}`,
			"X-Jarvis-Principal": config.principal,
		},
		signal: AbortSignal.timeout(10_000),
	});
	if (!response.ok)
		throw new Error(
			`Jarvis CRM action status unavailable (${response.status})`,
		);
	const payload: unknown = await response.json();
	if (!Array.isArray(payload) || payload.length > limit) {
		throw new Error("Invalid Jarvis CRM action status response");
	}
	return payload.map((row) => {
		if (
			!isRecord(row) ||
			typeof row.action_id !== "string" ||
			typeof row.operation !== "string" ||
			typeof row.status !== "string" ||
			typeof row.created_at !== "string" ||
			typeof row.expires_at !== "string"
		) {
			throw new Error("Invalid Jarvis CRM action status row");
		}
		for (const key of [
			"operation_id",
			"person_id",
			"operation_status",
			"receipt_id",
			"error_code",
		]) {
			if (row[key] !== null && typeof row[key] !== "string") {
				throw new Error("Invalid Jarvis CRM action status row");
			}
		}
		return row as JarvisCrmActionStatus;
	});
}

export async function proposeJarvisProfileChange(
	person: JarvisPerson,
	changes: JarvisProfileChanges,
	reason: string,
): Promise<JarvisChangeProposal> {
	const config = configuration();
	if (!config) throw new Error("Jarvis CRM projection is not configured");
	const normalizedReason = reason.trim();
	if (!normalizedReason || normalizedReason.length > 500) {
		throw new Error("A concise change reason is required");
	}
	const exactChanges = Object.fromEntries(
		Object.entries(changes).filter(([, value]) => value !== undefined),
	);
	if (Object.keys(exactChanges).length === 0) {
		throw new Error("At least one relationship profile change is required");
	}
	const endpoint = new URL(
		`/v1/crm/people/${encodeURIComponent(person.person_id)}/change-proposals`,
		config.url,
	);
	const response = await fetch(endpoint, {
		method: "POST",
		cache: "no-store",
		headers: {
			Authorization: `Bearer ${config.token}`,
			"Content-Type": "application/json",
			"X-Jarvis-Principal": config.principal,
		},
		body: JSON.stringify({
			expected_revision: person.profile_revision,
			expected_policy_ids: person.policy_ids,
			reason: normalizedReason,
			source_uri: "jarvis-crm://relationships",
			...exactChanges,
		}),
		signal: AbortSignal.timeout(10_000),
	});
	if (!response.ok) {
		throw new Error(
			response.status === 409
				? "Relationship profile changed; reload before proposing an edit"
				: `Jarvis change proposal failed (${response.status})`,
		);
	}
	const payload: unknown = await response.json();
	if (
		!isRecord(payload) ||
		typeof payload.action_id !== "string" ||
		typeof payload.payload_hash !== "string" ||
		!/^sha256:[0-9a-f]{64}$/.test(payload.payload_hash) ||
		typeof payload.status !== "string" ||
		typeof payload.expires_at !== "string"
	) {
		throw new Error("Invalid Jarvis change proposal response");
	}
	return payload as JarvisChangeProposal;
}

export async function proposeJarvisProfileRollback(
	person: JarvisPerson,
	operationId: string,
	reason: string,
): Promise<JarvisChangeProposal> {
	const config = configuration();
	if (!config) throw new Error("Jarvis CRM projection is not configured");
	if (!/^[0-9a-f-]{36}$/i.test(operationId)) {
		throw new Error("Invalid Jarvis CRM operation ID");
	}
	const normalizedReason = reason.trim();
	if (!normalizedReason || normalizedReason.length > 500) {
		throw new Error("A concise rollback reason is required");
	}
	const endpoint = new URL(
		`/v1/crm/profile-operations/${encodeURIComponent(operationId)}/rollback-proposals`,
		config.url,
	);
	const response = await fetch(endpoint, {
		method: "POST",
		cache: "no-store",
		headers: {
			Authorization: `Bearer ${config.token}`,
			"Content-Type": "application/json",
			"X-Jarvis-Principal": config.principal,
		},
		body: JSON.stringify({
			expected_revision: person.profile_revision,
			expected_policy_ids: person.policy_ids,
			reason: normalizedReason,
		}),
		signal: AbortSignal.timeout(10_000),
	});
	if (!response.ok) {
		throw new Error(
			response.status === 409
				? "Relationship profile changed; reload before proposing rollback"
				: `Jarvis rollback proposal failed (${response.status})`,
		);
	}
	const payload: unknown = await response.json();
	if (
		!isRecord(payload) ||
		typeof payload.action_id !== "string" ||
		typeof payload.payload_hash !== "string" ||
		!/^sha256:[0-9a-f]{64}$/.test(payload.payload_hash) ||
		typeof payload.status !== "string" ||
		typeof payload.expires_at !== "string"
	) {
		throw new Error("Invalid Jarvis rollback proposal response");
	}
	return payload as JarvisChangeProposal;
}
