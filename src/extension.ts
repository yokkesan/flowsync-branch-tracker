import * as vscode from 'vscode';
import { activateBranchChangeTrigger } from './triggers/branchChangeSender';
import { activateFileSaveTrigger } from './triggers/fileSaveSender';
import { activateIntervalTrigger } from './triggers/intervalSender';
import { activateStartupTrigger } from './triggers/startupSender';


export function activate(context: vscode.ExtensionContext) {
	activateBranchChangeTrigger();
	activateFileSaveTrigger();
	activateIntervalTrigger();
	activateStartupTrigger();

	// （デバッグ用コマンド）
	const disposable = vscode.commands.registerCommand('flowsync.showBranch', async () => {
		vscode.window.showInformationMessage('FlowSync: 手動送信コマンドが実行されました');
	});
	context.subscriptions.push(disposable);
}

export function deactivate() { }