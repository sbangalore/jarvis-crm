import {
	SimpleTable,
	type SimpleTableColumn,
	SimpleTableRow,
} from "@crm/ui/components/simple-table";
import { TableCell } from "@crm/ui/components/table";
import type { Metadata } from "next";
import {
	PageShell,
	PageShellContent,
	PageShellDescription,
	PageShellHeader,
	PageShellHeading,
	PageShellTitle,
} from "@/components/page-shell";
import {
	jarvisCrmConfigured,
	listJarvisCrmActions,
	listJarvisPeople,
} from "@/lib/jarvis-crm";
import { requireSession } from "@/lib/session";
import { ProfileEditor } from "./profile-editor";
import { RollbackControl } from "./rollback-control";

export const metadata: Metadata = { title: "Relationships" };

const columns: SimpleTableColumn[] = [
	{ header: "Person" },
	{ header: "Circle" },
	{ header: "Channels" },
	{ header: "Timezone" },
	{ header: "Open work", align: "right" },
	{ header: "" },
];

export default async function RelationshipsPage() {
	await requireSession();
	const configured = jarvisCrmConfigured();
	let unavailable = false;
	const [people, actions] = configured
		? await Promise.all([
				listJarvisPeople().catch(() => {
					unavailable = true;
					return [];
				}),
				listJarvisCrmActions().catch(() => []),
			])
		: [[], []];
	const peopleById = new Map(
		people.map((person) => [person.person_id, person]),
	);

	return (
		<PageShell>
			<PageShellHeader>
				<PageShellHeading>
					<PageShellTitle>Relationships</PageShellTitle>
					<PageShellDescription>
						Jarvis is authoritative for identities, relationship context, and
						communication policy.
					</PageShellDescription>
				</PageShellHeading>
			</PageShellHeader>
			<PageShellContent>
				{!configured ? (
					<p>Jarvis CRM projection is not configured.</p>
				) : unavailable ? (
					<p>Jarvis CRM projection is temporarily unavailable.</p>
				) : people.length === 0 ? (
					<p>No relationships have been added yet.</p>
				) : (
					<SimpleTable columns={columns}>
						{people.map((person) => (
							<SimpleTableRow key={person.person_id}>
								<TableCell>{person.display_name}</TableCell>
								<TableCell>{person.relationship_circle}</TableCell>
								<TableCell>
									{[
										...new Set(person.identities.map((row) => row.provider)),
									].join(", ") || "None"}
								</TableCell>
								<TableCell>{person.timezone ?? "Unknown"}</TableCell>
								<TableCell className="text-right tabular-nums">
									{person.work.length}
								</TableCell>
								<TableCell>
									<ProfileEditor
										profile={{
											personId: person.person_id,
											displayName: person.display_name,
											relationshipCircle: person.relationship_circle,
											timezone: person.timezone ?? "",
											sensitivity: person.sensitivity,
											personality: JSON.stringify(person.personality, null, 2),
											disclosurePolicy: JSON.stringify(
												person.disclosure_policy,
												null,
												2,
											),
											channelPolicy: JSON.stringify(
												person.channel_policy,
												null,
												2,
											),
											expectedRevision: person.profile_revision,
										}}
									/>
								</TableCell>
							</SimpleTableRow>
						))}
					</SimpleTable>
				)}
				{actions.length > 0 ? (
					<section className="mt-8">
						<h2 className="mb-3 text-lg font-medium">
							Recent profile proposals
						</h2>
						<ul className="space-y-2">
							{actions.map((action) => (
								<li
									key={action.action_id}
									className="rounded-md border p-3 text-sm"
								>
									<span className="font-medium">
										{action.operation === "rollback_relationship_profile"
											? "Rollback"
											: "Profile change"}
									</span>{" "}
									— {action.operation_status ?? action.status}
									{action.error_code ? ` (${action.error_code})` : ""}
									{action.operation_status === "succeeded" &&
									action.operation_id &&
									action.person_id &&
									peopleById.has(action.person_id) ? (
										<span className="ml-3 inline-block">
											<RollbackControl
												operationId={action.operation_id}
												personId={action.person_id}
												expectedRevision={
													peopleById.get(action.person_id)?.profile_revision ??
													""
												}
											/>
										</span>
									) : null}
								</li>
							))}
						</ul>
					</section>
				) : null}
			</PageShellContent>
		</PageShell>
	);
}
