import { configuredSignInProviders } from "@crm/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthHeading, AuthShell } from "@/components/auth-shell";
import { getSession } from "@/lib/session";
import { GoogleSignIn } from "./google-sign-in";
import { SlackSignIn } from "./slack-sign-in";

export const metadata: Metadata = {
	title: "Sign in",
};

export default async function SignInPage() {
	const session = await getSession().catch((error: unknown) => {
		console.error("Sign-in: could not read the session.", error);
		return null;
	});

	if (session) {
		redirect("/");
	}

	return (
		<AuthShell>
			<AuthHeading
				title="Welcome back"
				description="Sign in with an approved account to continue."
			/>

			{configuredSignInProviders.slack ? <SlackSignIn /> : null}
			{configuredSignInProviders.google ? <GoogleSignIn /> : null}

			<p className="text-center text-muted-foreground text-sm/5">
				Jarvis CRM is private. Only the explicitly allow-listed owner account
				can sign in.
			</p>
		</AuthShell>
	);
}
