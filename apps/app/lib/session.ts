import { auth, hasSyncScopes, type Session } from "@crm/auth";
import { db } from "@crm/db";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export const getSession = cache(
	async (): Promise<Session | null> =>
		auth.api.getSession({ headers: await headers() }),
);

export async function requireSession(): Promise<Session> {
	const session = await getSession();

	if (!session) {
		redirect("/sign-in");
	}

	return session;
}

const grantedScope = cache(async (userId: string): Promise<string | null> => {
	const account = await db.account.findFirst({
		where: { userId, providerId: "google" },
		select: { scope: true },
	});

	return account?.scope ?? null;
});

const linkedProviders = cache(async (userId: string): Promise<Set<string>> => {
	const accounts = await db.account.findMany({
		where: { userId },
		select: { providerId: true },
	});
	return new Set(accounts.map((account) => account.providerId));
});

export async function requireAppAccess(): Promise<Session> {
	const session = await requireSession();
	const providers = await linkedProviders(session.user.id);

	if (providers.has("slack")) {
		return session;
	}
	if (providers.has("google")) {
		if (!hasSyncScopes(await grantedScope(session.user.id))) {
			redirect("/grant-access");
		}
		return session;
	}

	redirect("/sign-in");
}

export async function requireGoogleAccess(): Promise<Session> {
	const session = await requireSession();

	if (!hasSyncScopes(await grantedScope(session.user.id))) {
		redirect("/grant-access");
	}

	return session;
}
