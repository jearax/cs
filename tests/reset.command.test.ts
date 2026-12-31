import { readFile } from 'node:fs/promises';

import { confirm } from '@clack/prompts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	claudeSettingsPath,
	csConfigPath,
	launcherPath,
	profileArtifactPath
} from '@/modules/profiles/constants/paths.constant';

import { runCli } from './support/cli';
import { useTempHome } from './support/temp-home';

vi.mock('@clack/prompts', async (importOriginal) => {
	return {
		...(await importOriginal<object>()),
		confirm: vi.fn()
	};
});

useTempHome();

const exists = async (path: string): Promise<boolean> => {
	try {
		await readFile(path);

		return true;
	} catch {
		return false;
	}
};

describe('cs reset', () => {
	it('keeps only the default profile and lists the removed names', async () => {
		await runCli(['config', '-n', 'work', '-u', 'https://example.com', '-t', 'sk-secret-token']);

		const { stdout, exitCode } = await runCli(['reset', '--force']);

		expect(stdout).toContain('Removed profiles: work');
		expect(stdout).toContain('Reset complete. Active profile: default');
		expect(exitCode).toBe(0);

		const config = JSON.parse(await readFile(csConfigPath(), 'utf8')) as {
			profiles: Record<string, { url: string }>;
			currentProfile?: string;
		};

		expect(Object.keys(config.profiles)).toEqual(['default']);
		expect(config.profiles['default']?.url).toBe('https://api.anthropic.com');
		expect(config.currentProfile).toBe('default');
	});

	it('removes the artifacts of the profiles it removes', async () => {
		await runCli(['config', '-n', 'work', '-u', 'https://example.com', '-t', 'sk-secret-token']);

		await runCli(['reset', '--force']);

		expect(await exists(profileArtifactPath('work'))).toBe(false);
		expect(await exists(launcherPath('work'))).toBe(false);
	});

	it('activates the default profile in the global settings', async () => {
		await runCli(['config', '-n', 'work', '-u', 'https://example.com', '-t', 'sk-secret-token']);
		await runCli(['use', 'work']);

		await runCli(['reset', '--force']);

		const settings = JSON.parse(await readFile(claudeSettingsPath(), 'utf8')) as {
			env: Record<string, string>;
		};

		expect(settings.env['ANTHROPIC_BASE_URL']).toBe('https://api.anthropic.com');
	});

	it('restores the default artifact and leaves no launcher behind', async () => {
		await runCli(['config', '-n', 'work', '-u', 'https://example.com', '-t', 'sk-secret-token']);

		await runCli(['reset', '--force']);

		expect(await exists(profileArtifactPath('default'))).toBe(true);
		expect(await exists(launcherPath('default'))).toBe(false);
	});
});

describe('cs reset confirmation', () => {
	const originalIsTty = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');

	const setStdinTty = (value: boolean): void => {
		Object.defineProperty(process.stdin, 'isTTY', {
			value,
			configurable: true
		});
	};

	beforeEach(async () => {
		vi.mocked(confirm).mockReset();
		setStdinTty(true);

		await runCli(['config', '-n', 'work', '-u', 'https://example.com', '-t', 'sk-secret-token']);
		await runCli(['alias', 'planner', 'work']);
	});

	afterEach(() => {
		if (originalIsTty === undefined) {
			Reflect.deleteProperty(process.stdin, 'isTTY');
		} else {
			Object.defineProperty(process.stdin, 'isTTY', originalIsTty);
		}
	});

	it('names what goes and resets on a yes', async () => {
		vi.mocked(confirm).mockResolvedValue(true);

		const { stdout, exitCode } = await runCli(['reset']);

		expect(stdout).toContain('Profiles to remove: work');
		expect(stdout).toContain('Aliases to remove: planner');
		expect(stdout).toContain('Reset complete. Active profile: default');
		expect(vi.mocked(confirm).mock.calls[0]?.[0].initialValue).toBe(false);
		expect(exitCode).toBe(0);
		expect(await exists(profileArtifactPath('work'))).toBe(false);
	});

	it.each([
		['a no', false],
		['a cancel', Symbol('cancel')]
	])('changes nothing on %s', async (_label, answer) => {
		vi.mocked(confirm).mockResolvedValue(answer as boolean);

		const before = await readFile(csConfigPath(), 'utf8');
		const { stdout, exitCode } = await runCli(['reset']);

		expect(stdout).toContain('Aborted.');
		expect(stdout).not.toContain('Reset complete');
		expect(exitCode).toBe(0);
		expect(await readFile(csConfigPath(), 'utf8')).toBe(before);
		expect(await exists(launcherPath('planner'))).toBe(true);
	});

	it('refuses without a terminal and changes nothing', async () => {
		setStdinTty(false);

		const before = await readFile(csConfigPath(), 'utf8');
		const { stderr, exitCode } = await runCli(['reset']);

		expect(stderr).toContain('cs reset --force');
		expect(exitCode).toBe(1);
		expect(vi.mocked(confirm).mock.calls).toHaveLength(0);
		expect(await readFile(csConfigPath(), 'utf8')).toBe(before);
	});

	it('skips the prompt with -f, terminal or not', async () => {
		setStdinTty(false);

		const { stdout, exitCode } = await runCli(['reset', '-f']);

		expect(stdout).toContain('Reset complete. Active profile: default');
		expect(exitCode).toBe(0);
		expect(vi.mocked(confirm).mock.calls).toHaveLength(0);
	});
});
