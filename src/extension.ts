import * as vscode from 'vscode';
import { API as GitAPI, GitExtension } from '../typings/git';// 型定義を追加しておくと便利

export function activate(context: vscode.ExtensionContext) {
	let disposable = vscode.commands.registerCommand('flowsync.showBranch', async () => {
		const gitExtension =
			vscode.extensions.getExtension<GitExtension>('vscode.git')?.exports;
		const git = gitExtension?.getAPI(1);

		if (!git) {
			vscode.window.showErrorMessage('Git API が利用できません');
			return;
		}

		if (git.repositories.length === 0) {
			vscode.window.showWarningMessage('Git リポジトリが開かれていません');
			return;
		}

		const repo = git.repositories[0]; // 複数ある場合は最初のリポジトリ
		const branch = repo.state.HEAD?.name;

		if (branch) {
			console.log(`現在のブランチ: ${branch}`);
			vscode.window.showInformationMessage(`現在のブランチ: ${branch}`);
		} else {
			vscode.window.showWarningMessage('ブランチ情報を取得できませんでした');
		}
	});

	context.subscriptions.push(disposable);
}