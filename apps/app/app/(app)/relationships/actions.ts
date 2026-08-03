"use server";

import { revalidatePath } from "next/cache";
import {
	getJarvisPerson,
	type JarvisProfileChanges,
	proposeJarvisProfileChange,
	proposeJarvisProfileRollback,
} from "@/lib/jarvis-crm";
import { requireAppAccess } from "@/lib/session";

export type ProfileProposalState = { error?: string; actionId?: string };

function value(form: FormData, key: string): string {
	return String(form.get(key) ?? "").trim();
}

export async function proposeProfileRollback(
	_previous: ProfileProposalState,
	form: FormData,
): Promise<ProfileProposalState> {
	await requireAppAccess();
	try {
		const person = await getJarvisPerson(value(form, "person_id"));
		if (person.profile_revision !== value(form, "expected_revision")) {
			return {
				error: "This profile changed. Reload before proposing rollback.",
			};
		}
		const proposal = await proposeJarvisProfileRollback(
			person,
			value(form, "operation_id"),
			value(form, "reason"),
		);
		revalidatePath("/relationships");
		return { actionId: proposal.action_id };
	} catch (error) {
		return {
			error:
				error instanceof Error ? error.message : "Rollback proposal failed",
		};
	}
}

function objectValue(form: FormData, key: string): Record<string, unknown> {
	const raw = value(form, key);
	if (!raw) return {};
	const parsed: unknown = JSON.parse(raw);
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
		throw new Error(`${key} must be a JSON object`);
	}
	return parsed as Record<string, unknown>;
}

export async function proposeProfileChange(
	_previous: ProfileProposalState,
	form: FormData,
): Promise<ProfileProposalState> {
	await requireAppAccess();
	try {
		const person = await getJarvisPerson(value(form, "person_id"));
		if (person.profile_revision !== value(form, "expected_revision")) {
			return {
				error: "This profile changed. Reload before proposing an edit.",
			};
		}
		const changes: JarvisProfileChanges = {};
		const scalars = {
			display_name: value(form, "display_name"),
			relationship_circle: value(form, "relationship_circle"),
			timezone: value(form, "timezone"),
			sensitivity: value(form, "sensitivity"),
		};
		for (const [key, next] of Object.entries(scalars)) {
			if (next && next !== (person[key as keyof typeof scalars] ?? "")) {
				changes[key as keyof typeof scalars] = next;
			}
		}
		for (const key of [
			"personality",
			"disclosure_policy",
			"channel_policy",
		] as const) {
			const next = objectValue(form, key);
			if (JSON.stringify(next) !== JSON.stringify(person[key]))
				changes[key] = next;
		}
		const proposal = await proposeJarvisProfileChange(
			person,
			changes,
			value(form, "reason"),
		);
		revalidatePath("/relationships");
		return { actionId: proposal.action_id };
	} catch (error) {
		return {
			error: error instanceof Error ? error.message : "Proposal failed",
		};
	}
}
