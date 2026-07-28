import * as vscode from 'vscode';

import {
	disconnectCurrentSession,
} from './disconnectService';
import {
	disposeLogger,
	initializeLogger,
	isTerminalLoggingEnabled,
	logError,
	logInfo,
	setTerminalLoggingEnabled,
} from './logger';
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
let extensionContext:
	vscode.ExtensionContext | undefined;

async function handleSetAccessToken(
	context: vscode.ExtensionContext,
): Promise<void> {
	logInfo('アクセストークン設定を開始します。');

	try {
		const saved =
			await promptAndSaveAccessToken(context);

		if (saved) {
			statusBar?.show('ready');
			statusBar?.showSyncStatus(false);

			logInfo(
				'アクセストークンを保存しました。',
			);

			return;
		}

		logInfo(
			'アクセストークン設定をキャンセルしました。',
		);
	} catch (error: unknown) {
		logError(
			'アクセストークン設定に失敗しました',
			error,
		);

		throw error;
	}
}

async function handleClearAccessToken(
	context: vscode.ExtensionContext,
): Promise<void> {
	logInfo('アクセストークン削除を開始します。');

	try {
		const deleted =
			await deleteAccessToken(context);

		if (deleted) {
			statusBar?.show('notConfigured');
			statusBar?.showSyncStatus(false);

			logInfo(
				'アクセストークンを削除しました。',
			);

			return;
		}

		logInfo(
			'アクセストークン削除をキャンセルしました。',
		);
	} catch (error: unknown) {
		logError(
			'アクセストークン削除に失敗しました',
			error,
		);

		throw error;
	}
}

async function handleToggleTerminalLogging(): Promise<void> {
	const enabled =
		isTerminalLoggingEnabled();

	await setTerminalLoggingEnabled(
		!enabled,
	);

	statusBar?.showTerminalLoggingStatus(
		!enabled,
	);
}

async function handleSendWorkContext(
	context: vscode.ExtensionContext,
): Promise<void> {
	logInfo('作業情報の送信を開始します。');

	statusBar?.show(
		'sending',
		'現在のGit情報を取得して送信しています。',
	);

	statusBar?.showSyncStatus(true);

	try {
		const result =
			await sendCurrentWorkContext(context);

		if (!result.ok) {
			logError(
				`作業情報の送信に失敗しました: ${result.reason} / ${result.message}`,
			);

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

				if (
					selectedAction === '設定する'
				) {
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

		logInfo(
			[
				'作業情報の送信に成功しました。',
				`project_id=${result.response.project_id}`,
				`project_name=${result.response.project_name}`,
				`repository_url=${result.response.repository_url}`,
				`branch_name=${result.response.branch_name}`,
				`match_status=${result.response.match_status}`,
				`task_id=${result.response.task_id ?? 'null'}`,
			].join(' '),
		);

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
	} catch (error: unknown) {
		logError(
			'作業情報の送信中に予期しないエラーが発生しました',
			error,
		);

		statusBar?.show(
			'error',
			'作業情報の送信に失敗しました。',
		);

		await vscode.window.showErrorMessage(
			'作業情報の送信に失敗しました。',
		);
	} finally {
		statusBar?.showSyncStatus(false);
	}
}

export async function activate(
	context: vscode.ExtensionContext,
): Promise<void> {
	extensionContext = context;

	initializeLogger(context);

	logInfo(
		'FlowSync Branch Trackerを起動しました。',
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
		vscode.commands.registerCommand(
			'flowsync-branch-tracker.toggleTerminalLogging',
			async () => {
				await handleToggleTerminalLogging();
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

	statusBar.showSyncStatus(false);

	statusBar.showTerminalLoggingStatus(
		isTerminalLoggingEnabled(),
	);

	logInfo(
		accessToken
			? 'アクセストークン設定済みです。'
			: 'アクセストークンが未設定です。',
	);
}

export async function deactivate(): Promise<void> {
	logInfo(
		'FlowSync Branch Trackerを終了します。',
	);

	if (extensionContext) {
		const result =
			await disconnectCurrentSession(
				extensionContext,
			);

		if (!result.ok) {
			logError(
				[
					'拡張機能終了時の作業セッション終了通知に失敗しました。',
					`reason=${result.reason}`,
					`message=${result.message}`,
				].join(' '),
			);
		}
	}

	statusBar?.dispose();
	statusBar = undefined;
	extensionContext = undefined;

	disposeLogger();
}