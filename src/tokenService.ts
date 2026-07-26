import * as vscode from 'vscode';

const ACCESS_TOKEN_SECRET_KEY =
	'flowsyncPulse.extensionAccessToken';

function validateAccessToken(
	value: string,
): string | undefined {
	const normalizedValue = value.trim();

	if (!normalizedValue) {
		return 'アクセストークンを入力してください。';
	}

	if (normalizedValue.length > 2048) {
		return 'アクセストークンが長すぎます。';
	}

	if (
		normalizedValue.includes('\r') ||
		normalizedValue.includes('\n') ||
		normalizedValue.includes('\0')
	) {
		return 'アクセストークンの形式が不正です。';
	}

	return undefined;
}

export async function getAccessToken(
	context: vscode.ExtensionContext,
): Promise<string | undefined> {
	return context.secrets.get(
		ACCESS_TOKEN_SECRET_KEY,
	);
}

export async function promptAndSaveAccessToken(
	context: vscode.ExtensionContext,
): Promise<boolean> {
	const accessToken = await vscode.window.showInputBox({
		title: 'FlowSync Pulse アクセストークン設定',
		prompt:
			'拡張機能専用アクセストークンを入力してください。',
		password: true,
		ignoreFocusOut: true,
		validateInput: validateAccessToken,
	});

	if (accessToken === undefined) {
		return false;
	}

	await context.secrets.store(
		ACCESS_TOKEN_SECRET_KEY,
		accessToken.trim(),
	);

	await vscode.window.showInformationMessage(
		'FlowSync Pulseのアクセストークンを保存しました。',
	);

	return true;
}

export async function deleteAccessToken(
	context: vscode.ExtensionContext,
): Promise<boolean> {
	const accessToken = await getAccessToken(context);

	if (!accessToken) {
		await vscode.window.showInformationMessage(
			'保存されているアクセストークンはありません。',
		);

		return false;
	}

	const selectedAction =
		await vscode.window.showWarningMessage(
			'保存されているFlowSync Pulseのアクセストークンを削除しますか？',
			{ modal: true },
			'削除',
		);

	if (selectedAction !== '削除') {
		return false;
	}

	await context.secrets.delete(
		ACCESS_TOKEN_SECRET_KEY,
	);

	await vscode.window.showInformationMessage(
		'FlowSync Pulseのアクセストークンを削除しました。',
	);

	return true;
}