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
import { Field, FieldLabel } from "@crm/ui/components/field";
import { Spinner } from "@crm/ui/components/spinner";
import { Textarea } from "@crm/ui/components/textarea";
import { useActionState, useId } from "react";
import { type ProfileProposalState, proposeProfileRollback } from "./actions";

const INITIAL_STATE: ProfileProposalState = {};

export function RollbackControl({
	operationId,
	personId,
	expectedRevision,
}: {
	operationId: string;
	personId: string;
	expectedRevision: string;
}) {
	const [state, action, pending] = useActionState(
		proposeProfileRollback,
		INITIAL_STATE,
	);
	const formId = useId();
	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button size="sm" variant="outline">
					Propose rollback
				</Button>
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Propose profile rollback</DialogTitle>
					<DialogDescription>
						Restoring the encrypted prior snapshot still requires exact Jarvis
						approval.
					</DialogDescription>
				</DialogHeader>
				<form id={formId} action={action} className="px-4">
					<input type="hidden" name="operation_id" value={operationId} />
					<input type="hidden" name="person_id" value={personId} />
					<input
						type="hidden"
						name="expected_revision"
						value={expectedRevision}
					/>
					<Field>
						<FieldLabel>Reason</FieldLabel>
						<Textarea name="reason" required maxLength={500} rows={3} />
					</Field>
					{state.error ? (
						<p className="mt-3 text-destructive">{state.error}</p>
					) : null}
					{state.actionId ? (
						<p className="mt-3">Rollback proposal created.</p>
					) : null}
				</form>
				<DialogFooter>
					<Button type="submit" form={formId} disabled={pending}>
						{pending ? <Spinner /> : null}
						Create rollback proposal
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
