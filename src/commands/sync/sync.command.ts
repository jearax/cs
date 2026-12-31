import { runSync } from '@/commands/sync/services/sync.service';
import { examplesText } from '@/core/ui/help-examples.ui';

import type { ModelChange } from '@/commands/sync/services/sync.service';
import type { Command } from 'commander';

const EXAMPLE_ROWS: ReadonlyArray<readonly [string, string]> = [
	['cs sync', 'Move default to the model IDs this cs version ships; other profiles stay']
];

const MODEL_LABELS: Readonly<Record<ModelChange['field'], string>> = {
	haiku: 'Haiku: ',
	sonnet: 'Sonnet:',
	opus: 'Opus:  ',
	fable: 'Fable: '
};

export const registerSyncCommand = (program: Command): void => {
	program
		.command('sync')
		.description('Sync the default profile with the current Claude models')
		.addHelpText('after', examplesText(EXAMPLE_ROWS))
		.action(async () => {
			const result = await runSync();

			for (const notice of result.notices) {
				process.stderr.write(`   ! ${notice}\n`);
			}

			if (result.changes.length === 0) {
				process.stdout.write('Profile "default" is already in sync.\n');

				return;
			}

			process.stdout.write('Profile "default" synced.\n');

			for (const change of result.changes) {
				process.stdout.write(`${MODEL_LABELS[change.field]} ${change.from || '(empty)'} → ${change.to}\n`);
			}
		});
};
