import * as vscode from 'vscode';

import {
	ApiError,
	postDisconnect,
	type DisconnectResponse,
} from './api';
import {
	getApiBaseUrl,
} from './config';
import {
	logError,
	logInfo,
} from './logger';
import {
	getAccessToken,
} from './tokenService';

export type DisconnectResult =
	| {
		ok: true;
		response: DisconnectResponse;
	}
	| {
		ok: false;
		reason:
			| 'token_not_configured'
			| 'api_error'
			| 'unexpected_error';
		message: string;
	};

export async function disconnectCurrentSession(
	context: vscode.ExtensionContext,
): Promise<DisconnectResult> {
	const accessToken =
		await getAccessToken(context);

	if (!accessToken) {
		logInfo(
			'アクセストークンが未設定のため、終了通知を送信しません。',
		);

		return {
			ok: false,
			reason: 'token_not_configured',
			message:
				'FlowSync Pulseのアクセストークンが設定されていません。',
		};
	}

	try {
		logInfo(
			'拡張機能終了に伴う作業セッション終了通知を開始します。',
		);

		const response =
			await postDisconnect(
				getApiBaseUrl(),
				accessToken,
				{
					occurred_at:
						new Date().toISOString(),
				},
			);

		return {
			ok: true,
			response,
		};
	} catch (error: unknown) {
		logError(
			'作業セッション終了通知に失敗しました',
			error,
		);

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
				'作業セッション終了通知中に予期しないエラーが発生しました。',
		};
	}
}