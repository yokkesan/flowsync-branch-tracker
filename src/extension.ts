import * as vscode from 'vscode';

import { FlowSyncStatusBar } from './statusBar';
import {
	deleteAccessToken,
	getAccessToken,
	promptAndSaveAccessToken,
} from './tokenService';
import {
	buildConnectedMessage,
	sendCurrentWorkContext,
} from './workContextService';

let statusBar: FlowSyncStatusBar | undefined;

async function handleSetAccessToken(
	context: vscode.ExtensionContext,
): Promise<void> {
	const saved =
		await promptAndSaveAccessToken(context);

	if (saved) {
		statusBar?.show('ready');
	}
}

async function handleClearAccessToken(
	context: vscode.ExtensionContext,
): Promise<void> {
	const deleted =
		await deleteAccessToken(context);

	if (deleted) {
		statusBar?.show('notConfigured');
	}
}

async function handleSendWorkContext(
	context: vscode.ExtensionContext,
): Promise<void> {
	statusBar?.show(
		'sending',
		'現在のGit情報を取得して送信しています。',
	);

	const result =
		await sendCurrentWorkContext(context);

	if (!result.ok) {
		if (
			result.reason ===
			'token_not_configured'
		) {
			statusBar?.show('notConfigured');

			const selectedAction =
				await vscode.window.showWarningMessage(
					result.message,
					'設定する',
				);

			if (selectedAction === '設定する') {
				await handleSetAccessToken(context);
			}

			return;
		}

		statusBar?.show(
			'error',
			result.message,
		);

		await vscode.window.showErrorMessage(
			result.message,
		);

		return;
	}

	const connectedMessage =
		buildConnectedMessage(result.response);

	statusBar?.show(
		'connected',
		connectedMessage,
	);

	await vscode.window.showInformationMessage(
		[
			'FlowSync Pulseへ作業情報を送信しました。',
			`プロジェクト: ${result.response.project_name}`,
			`ブランチ: ${result.response.branch_name}`,
			`照合状態: ${result.response.match_status}`,
			`タスク: ${
				result.response.task_key ??
				result.response.task_name ??
				'未特定'
			}`,
		].join('\n'),
		{ modal: true },
	);
}

export async function activate(
	context: vscode.ExtensionContext,
): Promise<void> {
	console.log(
		'FlowSync Branch Tracker activated',
	);

	statusBar = new FlowSyncStatusBar();

	context.subscriptions.push({
		dispose: () => {
			statusBar?.dispose();
		},
	});

	context.subscriptions.push(
		vscode.commands.registerCommand(
			'flowsync-branch-tracker.setAccessToken',
			async () => {
				await handleSetAccessToken(context);
			},
		),
		vscode.commands.registerCommand(
			'flowsync-branch-tracker.clearAccessToken',
			async () => {
				await handleClearAccessToken(context);
			},
		),
		vscode.commands.registerCommand(
			'flowsync-branch-tracker.sendWorkContext',
			async () => {
				await handleSendWorkContext(context);
			},
		),
	);

	const accessToken =
		await getAccessToken(context);

	statusBar.show(
		accessToken
			? 'ready'
			: 'notConfigured',
	);
}

export function deactivate(): void {
	statusBar?.dispose();
	statusBar = undefined;
}