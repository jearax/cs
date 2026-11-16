import { access, rm } from 'node:fs/promises';

import { atomicWriteFile } from '@/core/utils/atomic-write.util';
import { launcherPath, profileArtifactPath } from '@/modules/profiles/constants/paths.constant';
import { buildLauncherContent } from '@/modules/profiles/services/launcher.service';

const LAUNCHER_FILE_MODE = 0o755;

/** The launcher carries no secret: it names the artifact that holds the token. */
export const renderAliasLauncher = async (aliasName: string, targetProfileName: string): Promise<string> => {
	const path = launcherPath(aliasName);

	await atomicWriteFile(path, buildLauncherContent(targetProfileName), LAUNCHER_FILE_MODE);

	return path;
};

export const removeAliasLauncher = async (aliasName: string): Promise<void> => {
	await rm(launcherPath(aliasName), { force: true });
};

/**
 * Re-renders every alias launcher, whatever its target, so a launcher on disk never keeps an
 * older shape than the current renderer writes.
 */
export const renderAliasLaunchers = async (aliases: Record<string, string>): Promise<string[]> => {
	const names = Object.keys(aliases);

	for (const [name, target] of Object.entries(aliases)) {
		await renderAliasLauncher(name, target);
	}

	return names;
};

/** The launcher points at a rendered artifact, so the target must have one. */
export const profileArtifactExists = async (profileName: string): Promise<boolean> => {
	try {
		await access(profileArtifactPath(profileName));

		return true;
	} catch {
		return false;
	}
};
