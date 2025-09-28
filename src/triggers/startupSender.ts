// src/triggers/startupSender.ts
import * as vscode from 'vscode';
import axios from 'axios';
import { GitExtension } from '../../typings/git';
import { generateTicketNumber } from '../utils/ticketUtils';

const config = vscode.workspace.getConfiguration();
const API_URL =
    config.get<string>('flowsync.apiUrl') || 'http://localhost:8000/api/branches';

export async function activateStartupTrigger() {
    const gitExtension =
        vscode.extensions.getExtension<GitExtension>('vscode.git')?.exports;
    const git = gitExtension?.getAPI(1);

    if (!git || git.repositories.length === 0) {
        vscode.window.showWarningMessage('Gitリポジトリが見つかりません');
        return;
    }

    const repo = git.repositories[0];
    const branch = repo.state.HEAD?.name;
    if (!branch) return;

    const ticket = generateTicketNumber(branch);

    try {
        await axios.post(API_URL, {
            user: process.env.USER || 'unknown',
            branch_name: branch,
            ticket_number: ticket,
        });

        vscode.window.showInformationMessage(
            `起動時送信 → API送信: ${branch}`
        );
    } catch (error: any) {
        vscode.window.showErrorMessage(`API送信失敗: ${error.message}`);
    }
}