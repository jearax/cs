import { confirm } from '@clack/prompts';
import { Option } from 'commander';

import { previewReset, runReset } from '@/commands/reset/services/reset.service';
import { CliError } from '@/core/errors/cli.error';
import { examplesText } from '@/core/ui/help-examples.ui';

import type { Command } from 'commander';

const EXAMPLE_ROWS: ReadonlyArray<readonly [string, string]> = [
	['cs reset', 'Ask first, then keep only the default profile and re-activate it'],
	['cs reset -f', 'Reset without asking, for a script']
];

const confirmReset = async (): Promise<boolean> => {
	// The prompt reads stdin: without a terminal it would hang or read EOF as a cancel.
	if (process.stdin.isTTY !== true) {
		throw new CliError('cs reset needs a terminal to confirm.', {
			hint: 'Run: cs reset --force to skip the confirmation.'
		});
	}

	const { profiles, aliases, notices } = await previewReset();

	for (const notice of notices) {
		process.stderr.write(`   ! ${notice}\n`);
	}

	if (profiles.length > 0) {
		process.stdout.write(`Profiles to remove: ${profiles.join(', ')}\n`);
	}

	if (aliases.length > 0) {
		process.stdout.write(`Aliases to remove: ${aliases.join(', ')}\n`);
	}

	process.stdout.write('The default profile goes back to its official values; its token and env are cleared.\n');

	const answer = await confirm({
		message: 'Reset cs? This cannot be undone.',
		initialValue: false
	});

	// A cancel (Ctrl+C) answers with a symbol, not with false.
	return answer === true;
};

export const registerResetCommand = (program: Command): void => {
	program
		.command('reset')
		.description('Reset to the default profile')
		.addOption(new Option('--force, -f', 'Skip the confirmation'))
		.addHelpText('after', examplesText(EXAMPLE_ROWS))
		.action(async (options: { force?: boolean }) => {
			if (options.force !== true && !(await confirmReset())) {
				process.stdout.write('Aborted.\n');

				return;
			}

			const result = await runReset();

			for (const notice of result.notices) {
				process.stderr.write(`   ! ${notice}\n`);
			}

			if (result.removed.length > 0) {
				process.stdout.write(`Removed profiles: ${result.removed.join(', ')}\n`);
			}

			if (result.cleanedAliases.length > 0) {
				process.stdout.write(`Removed aliases: ${result.cleanedAliases.join(', ')}\n`);
			}

			process.stdout.write('Reset complete. Active profile: default\n');
		});
};
