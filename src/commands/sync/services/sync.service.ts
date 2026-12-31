import { CliError } from '@/core/errors/cli.error';
import { OFFICIAL_PROFILE } from '@/modules/profiles/constants/profile.constant';
import { writeProfileGlobally } from '@/modules/profiles/services/global-write.service';
import { renderProfileArtifacts } from '@/modules/profiles/services/render-artifacts.service';
import {
	findProfile,
	getCurrentProfileName,
	loadCsConfig,
	saveCsConfig,
	upsertProfile
} from '@/modules/profiles/services/storage.service';

const MODEL_FIELDS = ['haiku', 'sonnet', 'opus', 'fable'] as const;

export type ModelChange = {
	field: (typeof MODEL_FIELDS)[number];
	from: string;
	to: string;
};

export type SyncResult = {
	changes: ModelChange[];
	notices: string[];
};

/** An empty URL is the `/login` mode, which talks to the official API too. */
const isOfficialUrl = (url: string): boolean => {
	return url === '' || url.replace(/\/+$/, '') === OFFICIAL_PROFILE.url;
};

export const runSync = async (): Promise<SyncResult> => {
	const { config, notices } = await loadCsConfig();
	const existing = findProfile(config, 'default');

	if (existing === undefined) {
		throw new CliError('Profile "default" not found.', {
			hint: 'Run: cs config to create it.'
		});
	}

	if (!isOfficialUrl(existing.url)) {
		throw new CliError(`Profile "default" points at ${existing.url}, which may not serve the Claude models.`, {
			hint: 'Set its models by hand: cs config -s <model> -o <model>'
		});
	}

	const changes = MODEL_FIELDS.filter((field) => {
		return existing[field] !== OFFICIAL_PROFILE[field];
	}).map((field) => {
		return {
			field,
			from: existing[field],
			to: OFFICIAL_PROFILE[field]
		};
	});

	if (changes.length === 0) {
		return {
			changes,
			notices
		};
	}

	const { haiku, sonnet, opus, fable } = OFFICIAL_PROFILE;

	const profile = upsertProfile(config, 'default', {
		haiku,
		sonnet,
		opus,
		fable
	});

	// cs.json commits last, so a failed write leaves the old models there and a rerun repairs the rest.
	await renderProfileArtifacts('default', profile, config.env ?? {}, config.aliases ?? {});

	if (getCurrentProfileName(config) === 'default') {
		await writeProfileGlobally(config, 'default', profile);
	} else {
		await saveCsConfig(config);
	}

	return {
		changes,
		notices
	};
};
