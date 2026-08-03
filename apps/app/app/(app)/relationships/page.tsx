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
	{ header: "Households / organizations" },
	{ header: "Timezone" },
	{ header: "Open work", align: "right" },
	{ header: "" },
];

const interactionColumns: SimpleTableColumn[] = [
	{ header: "Person" },
	{ header: "Channel" },
	{ header: "Thread" },
	{ header: "Direction" },
	{ header: "Summary" },
	{ header: "Occurred" },
];

const workColumns: SimpleTableColumn[] = [
	{ header: "Person" },
	{ header: "Type" },
	{ header: "Work" },
	{ header: "Status" },
	{ header: "Due" },
	{ header: "Sources", align: "right" },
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
	const interactions = people
		.flatMap((person) =>
			person.interactions.map((interaction) => ({ person, interaction })),
		)
		.sort(
			(left, right) =>
				Date.parse(right.interaction.occurred_at) -
				Date.parse(left.interaction.occurred_at),
		);
	const work = people.flatMap((person) =>
		person.work.map((item) => ({ person, item })),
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
								<TableCell>
									{[
										...person.households.map((row) =>
											`${row.label} (${row.role}; ${row.preferences.length} preferences; ${row.important_dates.length} dates)`,
										),
										...person.organizations.map((row) =>
											`${row.name} (${row.role}; ${row.projects.length} projects)`,
										),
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
				{interactions.length > 0 ? (
					<section>
						<h2>Cross-channel conversations</h2>
						<p>
							Threads remain separated by provider and account even when they
							resolve to the same person.
						</p>
						<SimpleTable columns={interactionColumns}>
							{interactions.map(({ person, interaction }) => (
								<SimpleTableRow key={interaction.event_id}>
									<TableCell>{person.display_name}</TableCell>
									<TableCell>
										{interaction.provider} / {interaction.account_id}
									</TableCell>
									<TableCell>
										{interaction.provider_thread_id ||
											interaction.provider_event_id}
									</TableCell>
									<TableCell>{interaction.direction}</TableCell>
									<TableCell>{interaction.summary}</TableCell>
									<TableCell>
										{new Date(interaction.occurred_at).toLocaleString()}
									</TableCell>
								</SimpleTableRow>
							))}
						</SimpleTable>
					</section>
				) : null}
				{work.length > 0 ? (
					<section>
						<h2>Commitments and tasks</h2>
						<p>Every item retains its originating message or email evidence.</p>
						<SimpleTable columns={workColumns}>
							{work.map(({ person, item }) => (
								<SimpleTableRow key={`${item.item_type}:${item.item_id}`}>
									<TableCell>{person.display_name}</TableCell>
									<TableCell>{item.item_type}</TableCell>
									<TableCell>{item.description}</TableCell>
									<TableCell>
										{item.status} / {item.review_state}
									</TableCell>
									<TableCell>
										{item.due_at
											? new Date(item.due_at).toLocaleString()
											: "Unscheduled"}
									</TableCell>
									<TableCell>{item.source_uris.length}</TableCell>
								</SimpleTableRow>
							))}
						</SimpleTable>
					</section>
				) : null}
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
