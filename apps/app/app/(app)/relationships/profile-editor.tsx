"use client";

import { Button } from "@crm/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@crm/ui/components/dialog";
import { Field, FieldGroup, FieldLabel } from "@crm/ui/components/field";
import { Input } from "@crm/ui/components/input";
import { Spinner } from "@crm/ui/components/spinner";
import { Textarea } from "@crm/ui/components/textarea";
import { useActionState, useId } from "react";
import { type ProfileProposalState, proposeProfileChange } from "./actions";

export type EditableProfile = {
	personId: string;
	displayName: string;
	relationshipCircle: string;
	timezone: string;
	sensitivity: string;
	personality: string;
	disclosurePolicy: string;
	channelPolicy: string;
	expectedRevision: string;
};

const INITIAL_STATE: ProfileProposalState = {};

export function ProfileEditor({ profile }: { profile: EditableProfile }) {
	const [state, action, pending] = useActionState(
		proposeProfileChange,
		INITIAL_STATE,
	);
	const formId = useId();

	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button size="sm" variant="outline">
					Edit
				</Button>
			</DialogTrigger>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Propose relationship profile changes</DialogTitle>
					<DialogDescription>
						This creates an expiring Jarvis proposal. Nothing changes until the
						exact proposal is approved.
					</DialogDescription>
				</DialogHeader>
				<form id={formId} action={action} className="px-4">
					<input type="hidden" name="person_id" value={profile.personId} />
					<input
						type="hidden"
						name="expected_revision"
						value={profile.expectedRevision}
					/>
					<FieldGroup>
						<Field>
							<FieldLabel>Display name</FieldLabel>
							<Input name="display_name" defaultValue={profile.displayName} />
						</Field>
						<Field>
							<FieldLabel>Relationship circle</FieldLabel>
							<Input
								name="relationship_circle"
								defaultValue={profile.relationshipCircle}
							/>
						</Field>
						<Field>
							<FieldLabel>Timezone</FieldLabel>
							<Input name="timezone" defaultValue={profile.timezone} />
						</Field>
						<Field>
							<FieldLabel>Sensitivity</FieldLabel>
							<Input name="sensitivity" defaultValue={profile.sensitivity} />
						</Field>
						<Field>
							<FieldLabel>Personality (JSON)</FieldLabel>
							<Textarea
								name="personality"
								rows={4}
								defaultValue={profile.personality}
							/>
						</Field>
						<Field>
							<FieldLabel>Disclosure policy (JSON)</FieldLabel>
							<Textarea
								name="disclosure_policy"
								rows={4}
								defaultValue={profile.disclosurePolicy}
							/>
						</Field>
						<Field>
							<FieldLabel>Channel policy (JSON)</FieldLabel>
							<Textarea
								name="channel_policy"
								rows={4}
								defaultValue={profile.channelPolicy}
							/>
						</Field>
						<Field>
							<FieldLabel>Reason</FieldLabel>
							<Textarea name="reason" required maxLength={500} rows={3} />
						</Field>
					</FieldGroup>
					{state.error ? (
						<p className="mt-3 text-destructive">{state.error}</p>
					) : null}
					{state.actionId ? (
						<p className="mt-3 text-green-700">
							Proposal created. Approve action {state.actionId} in Jarvis.
						</p>
					) : null}
				</form>
				<DialogFooter>
					<Button type="submit" form={formId} disabled={pending}>
						{pending ? <Spinner /> : null}
						Create proposal
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
