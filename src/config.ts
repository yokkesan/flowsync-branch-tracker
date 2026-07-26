import * as vscode from 'vscode';

const CONFIGURATION_SECTION = 'flowsyncPulse';

export function getApiBaseUrl(): string {
	return vscode.workspace
		.getConfiguration(CONFIGURATION_SECTION)
		.get<string>(
			'apiBaseUrl',
			'http://localhost:8081',
		);
}

export function getExtensionVersion(
	context: vscode.ExtensionContext,
): string {
	const version = context.extension.packageJSON.version;

	if (
		typeof version !== 'string' ||
		!version.trim()
	) {
		return '0.0.0';
	}

	return version.trim();
}