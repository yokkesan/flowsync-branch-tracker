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
			const ticket = generateTicketNumber(branch);

			console.log(`Branch: ${branch}, Ticket: ${ticket}`);
			vscode.window.showInformationMessage(`Branch: ${branch}, Ticket: ${ticket}`);
		} else {
			vscode.window.showWarningMessage('ブランチ情報を取得できませんでした');
		}
	});

	context.subscriptions.push(disposable);
}

// チケット抽出ルール
function generateTicketNumber(branchName: string): string {
    let initials: string;

    if (branchName.includes('-')) {
        // ハイフンあり → 各単語の頭文字を結合
        const parts = branchName.split('-');
        initials = parts.map(p => p.charAt(0)).join('');
    } else {
        // ハイフンなし → 先頭3文字
        initials = branchName.slice(0, 3);
    }

    // 先頭を大文字 + 残り小文字
    const formatted = initials.charAt(0).toUpperCase() + initials.slice(1).toLowerCase();

    // 日付 (YYYYMMDD)
    const now = new Date();
    const yyyymmdd = now.toISOString().slice(0, 10).replace(/-/g, '');

    return `${formatted}${yyyymmdd}`;
}