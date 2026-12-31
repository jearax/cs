import { readFile, writeFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { claudeSettingsPath, csConfigPath, profileArtifactPath } from '@/modules/profiles/constants/paths.constant';
import { OFFICIAL_PROFILE } from '@/modules/profiles/constants/profile.constant';

import { runCli } from './support/cli';
import { useTempHome } from './support/temp-home';

import type { CsConfig } from '@/modules/profiles/types/profile.type';

useTempHome();

const { haiku, sonnet, opus, fable } = OFFICIAL_PROFILE;

const OLD_MODELS = ['-s', 'claude-sonnet-4-5', '-o', 'claude-opus-4-5', '-f', 'claude-fable-4-5'];

const readConfig = async (): Promise<CsConfig> => {
	return JSON.parse(await readFile(csConfigPath(), 'utf8')) as CsConfig;
};

describe('cs sync', () => {
	it('moves only the models of default and prints each change', async () => {
		await runCli(['config', '-t', 'sk-secret-token', ...OLD_MODELS]);

		const seeded = await readConfig();

		seeded.profiles['default'] = {
			...OFFICIAL_PROFILE,
			...seeded.profiles['default'],
			env: { MY_KEY: 'kept' }
		};
		await writeFile(csConfigPath(), JSON.stringify(seeded));

		const { stdout, exitCode } = await runCli(['sync']);

		expect(stdout).toBe(
			[
				'Profile "default" synced.',
				`Sonnet: claude-sonnet-4-5 → ${sonnet}`,
				`Opus:   claude-opus-4-5 → ${opus}`,
				`Fable:  claude-fable-4-5 → ${fable}`,
				''
			].join('\n')
		);
		expect(exitCode).toBe(0);
		expect((await readConfig()).profiles['default']).toEqual({
			url: 'https://api.anthropic.com',
			token: 'sk-secret-token',
			haiku,
			sonnet,
			opus,
			fable,
			env: { MY_KEY: 'kept' }
		});
	});

	it('leaves the other profiles and the aliases alone', async () => {
		await runCli(['config', ...OLD_MODELS]);
		await runCli(['config', '-n', 'work']);
		await runCli(['alias', 'planner', 'work']);

		const before = await readConfig();

		await runCli(['sync']);

		const after = await readConfig();

		expect(after.profiles['work']).toEqual(before.profiles['work']);
		expect(after.aliases).toEqual({ planner: 'work' });
	});

	it('updates the rendered file and the global settings when default is active', async () => {
		await runCli(['config', ...OLD_MODELS]);
		await runCli(['use', 'default']);

		expect(await readFile(claudeSettingsPath(), 'utf8')).toContain('claude-opus-4-5');

		await runCli(['sync']);

		expect(await readFile(profileArtifactPath('default'), 'utf8')).not.toContain('claude-opus-4-5');
		expect(await readFile(claudeSettingsPath(), 'utf8')).not.toContain('claude-opus-4-5');
	});

	it('leaves the global settings and the active profile alone when another profile is active', async () => {
		await runCli(['config', ...OLD_MODELS]);
		await runCli(['config', '-n', 'work', '-u', 'https://example.com', '-t', 'sk-secret-token']);
		await runCli(['use', 'work']);

		const before = await readFile(claudeSettingsPath(), 'utf8');

		await runCli(['sync']);

		expect(await readFile(claudeSettingsPath(), 'utf8')).toBe(before);
		expect((await readConfig()).currentProfile).toBe('work');
		expect((await readConfig()).profiles['default']?.opus).toBe(opus);
	});

	it('reports a default that is already in sync', async () => {
		const { stdout, exitCode } = await runCli(['sync']);

		expect(stdout).toBe('Profile "default" is already in sync.\n');
		expect(exitCode).toBe(0);
	});

	it('refuses a default on another provider and changes nothing', async () => {
		await runCli(['config', '-u', 'https://api.z.ai/api/anthropic', '-t', 'sk-secret-token', '-o', 'glm-4.6']);

		const before = await readFile(csConfigPath(), 'utf8');
		const { stderr, exitCode } = await runCli(['sync']);

		expect(stderr).toContain('https://api.z.ai/api/anthropic');
		expect(exitCode).toBe(1);
		expect(await readFile(csConfigPath(), 'utf8')).toBe(before);
	});

	it.each(['', 'https://api.anthropic.com/'])('syncs a default whose URL is "%s"', async (url) => {
		await runCli(['config', '-u', url, ...OLD_MODELS]);

		const { exitCode } = await runCli(['sync']);

		expect(exitCode).toBe(0);
		expect((await readConfig()).profiles['default']?.opus).toBe(opus);
	});

	it('keeps the old models in cs.json when the global write is refused, so a rerun repairs it', async () => {
		await runCli(['config', ...OLD_MODELS]);
		await runCli(['use', 'default']);
		await writeFile(claudeSettingsPath(), '{ broken');

		const { exitCode } = await runCli(['sync']);

		expect(exitCode).toBe(1);
		expect((await readConfig()).profiles['default']?.opus).toBe('claude-opus-4-5');
	});
});
