"use client";

import { signIn } from "@crm/auth/client";
import { Button } from "@crm/ui/components/button";
import { Spinner } from "@crm/ui/components/spinner";
import { useState } from "react";
import { toast } from "sonner";

export function SlackSignIn() {
	const [pending, setPending] = useState(false);

	async function handleClick() {
		setPending(true);
		const origin = window.location.origin;
		const { error } = await signIn.social({
			provider: "slack",
			callbackURL: `${origin}/`,
			errorCallbackURL: `${origin}/sign-in`,
		});
		if (error) {
			toast.error(error.message ?? "Could not reach the sign-in service.");
			setPending(false);
		}
	}

	return (
		<Button
			disabled={pending}
			onClick={handleClick}
			type="button"
			variant="outline"
		>
			{pending ? <Spinner data-icon="inline-start" /> : null}
			Continue with Slack
		</Button>
	);
}
