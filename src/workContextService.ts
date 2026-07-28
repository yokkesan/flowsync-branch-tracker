import * as path from 'node:path';

import * as vscode from 'vscode';

import {
	ApiError,
	postWorkContext,
	type WorkContextResponse,
} from './api';
import {
	getApiBaseUrl,
	getExtensionVersion,
} from './config';
import {
	getCurrentGitWorkContext,
	GitContextError,
	type GitWorkContext,
} from './git';
import {
	logDebug,
	logError,
	logInfo,
} from './logger';
import { getAccessToken } from './tokenService';

export type SendWorkContextResult =
	| {
		ok: true;
		response: WorkContextResponse;
	}
	| {
		ok: false;
		reason: 'token_not_configured';
		message: string;
	}
	| {
		ok: false;
		reason:
			| 'git_error'
			| 'api_error'
			| 'unexpected_error';
		message: string;
	};

function getRepositoryName(
	gitWorkContext: GitWorkContext,
): string {
	const repositoryUrl =
		gitWorkContext.repositoryUrl.replace(/\/+$/, '');

	const repositoryPath = repositoryUrl.includes(':')
		? repositoryUrl.split(':').at(-1)
		: new URL(repositoryUrl).pathname;

	const repositoryName =
		path.basename(repositoryPath ?? '');

	const normalizedRepositoryName =
		repositoryName.replace(/\.git$/i, '').trim();

	if (!normalizedRepositoryName) {
		throw new GitContextError(
			'リポジトリ名を取得できませんでした。',
		);
	}

	return normalizedRepositoryName;
}

function extractTicketKey(
	branchName: string,
): string | undefined {
	const match = branchName.match(
		/(?:^|[/_-])([A-Za-z][A-Za-z0-9]*-\d+)(?:$|[/_-])/,
	);

	return match?.[1]?.toUpperCase();
}

export function buildConnectedMessage(
	response: WorkContextResponse,
): string {
	const taskLabel =
		response.task_key && response.task_name
			? `${response.task_key} ${response.task_name}`
			: response.task_key ??
				response.task_name ??
				'タスク未特定';

	return [
		`プロジェクト: ${response.project_name}`,
		`タスク: ${taskLabel}`,
		`ブランチ: ${response.branch_name}`,
		`照合状態: ${response.match_status}`,
	].join('\n');
}

export async function sendCurrentWorkContext(
	context: vscode.ExtensionContext,
): Promise<SendWorkContextResult> {
	const accessToken = await getAccessToken(context);

	if (!accessToken) {
		logInfo(
			'アクセストークンが未設定のため、作業情報を送信できませんでした。',
		);

		return {
			ok: false,
			reason: 'token_not_configured',
			message:
				'FlowSync Pulseのアクセストークンが設定されていません。',
		};
	}

	try {
		logDebug(
			'現在のGit作業情報を取得します。',
		);

		const gitWorkContext =
			await getCurrentGitWorkContext();

		const repositoryName =
			getRepositoryName(gitWorkContext);

		const ticketKey =
			extractTicketKey(
				gitWorkContext.branchName,
			);

		logInfo(
			[
				'Git作業情報を取得しました。',
				`repository_name=${repositoryName}`,
				`repository_url=${gitWorkContext.repositoryUrl}`,
				`branch_name=${gitWorkContext.branchName}`,
				`ticket_key=${ticketKey ?? 'null'}`,
				`workspace_name=${gitWorkContext.workspaceName ?? 'null'}`,
			].join(' '),
		);

		const apiBaseUrl =
			getApiBaseUrl();

		logInfo(
			[
				'work-context APIへ送信します。',
				`api_base_url=${apiBaseUrl}`,
				`repository_url=${gitWorkContext.repositoryUrl}`,
				`branch_name=${gitWorkContext.branchName}`,
			].join(' '),
		);

		const response = await postWorkContext(
			apiBaseUrl,
			accessToken,
			{
				repository_name:
					repositoryName,
				repository_url:
					gitWorkContext.repositoryUrl,
				branch_name:
					gitWorkContext.branchName,
				ticket_key:
					ticketKey,
				workspace_name:
					gitWorkContext.workspaceName,
				extension_version:
					getExtensionVersion(context),
				occurred_at:
					new Date().toISOString(),
			},
		);

		logInfo(
			[
				'work-context APIへの送信に成功しました。',
				`project_id=${response.project_id}`,
				`project_name=${response.project_name}`,
				`repository_url=${response.repository_url}`,
				`branch_name=${response.branch_name}`,
				`match_status=${response.match_status}`,
				`task_id=${response.task_id ?? 'null'}`,
				`task_key=${response.task_key ?? 'null'}`,
				`task_name=${response.task_name ?? 'null'}`,
			].join(' '),
		);

		return {
			ok: true,
			response,
		};
	} catch (error: unknown) {
		logError(
			'作業情報の送信に失敗しました',
			error,
		);

		if (error instanceof GitContextError) {
			return {
				ok: false,
				reason: 'git_error',
				message: error.message,
			};
		}

		if (error instanceof ApiError) {
			return {
				ok: false,
				reason: 'api_error',
				message: error.message,
			};
		}

		return {
			ok: false,
			reason: 'unexpected_error',
			message:
				'作業情報の送信中に予期しないエラーが発生しました。',
		};
	}
}