// src/triggers/intervalSender.ts
import * as vscode from 'vscode';
import axios from 'axios';
import { GitExtension } from '../../typings/git';
import { generateTicketNumber } from '../utils/ticketUtils';

const config = vscode.workspace.getConfiguration();
const API_URL =
    config.get<string>('flowsync.apiUrl') || 'http://localhost:8000/api/branches';

export function activateIntervalTrigger() {
    const gitExtension =
        vscode.extensions.getExtension<GitExtension>('vscode.git')?.exports;
    const git = gitExtension?.getAPI(1);

    if (!git || git.repositories.length === 0) {
        vscode.window.showWarningMessage('Gitリポジトリが見つかりません');
        return;
    }

    const repo = git.repositories[0];

    // 15分ごとに現在のブランチを送信
    setInterval(async () => {
        const branch = repo.state.HEAD?.name;
        if (!branch) return;

        const ticket = generateTicketNumber(branch);

        // プロジェクト名を取得
        const workspaceFolders = vscode.workspace.workspaceFolders;
        const projectName = workspaceFolders
            ? workspaceFolders[0].name
            : 'unknown-project';

        try {
            await axios.post(API_URL, {
                project_name: projectName,
                branch_name: branch,
                ticket_number: ticket,
            });
            vscode.window.showInformationMessage(
                `定期送信(15分) → API送信: ${projectName} / ${branch}`
            );
        } catch (error: any) {
            vscode.window.showErrorMessage(`API送信失敗: ${error.message}`);
        }
    }, 15 * 60 * 1000);
}