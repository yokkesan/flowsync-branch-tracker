import * as vscode from 'vscode';

export type ConnectionStatus =
	| 'notConfigured'
	| 'ready'
	| 'sending'
	| 'connected'
	| 'error';

export class FlowSyncStatusBar {
	private readonly item: vscode.StatusBarItem;

	public constructor() {
		this.item = vscode.window.createStatusBarItem(
			vscode.StatusBarAlignment.Right,
			1000,
		);

		this.item.name = 'FlowSync Pulse';
	}

	public show(
		status: ConnectionStatus,
		message?: string,
	): void {
		switch (status) {
			case 'notConfigured':
				this.item.text =
					'$(warning) FlowSync Pulse: トークン未設定';
				this.item.tooltip =
					'クリックして拡張機能用アクセストークンを設定します。';
				this.item.command =
					'flowsync-branch-tracker.setAccessToken';
				break;

			case 'ready':
				this.item.text =
					'$(circle-outline) FlowSync Pulse: 待機中';
				this.item.tooltip =
					message ??
					'クリックすると現在の作業情報を送信します。';
				this.item.command =
					'flowsync-branch-tracker.sendWorkContext';
				break;

			case 'sending':
				this.item.text =
					'$(sync~spin) FlowSync Pulse: 送信中';
				this.item.tooltip =
					message ??
					'作業情報を送信しています。';
				this.item.command = undefined;
				break;

			case 'connected':
				this.item.text =
					'$(check) FlowSync Pulse: 接続済み';
				this.item.tooltip =
					message ??
					'FlowSync Pulseへ作業情報を送信しました。';
				this.item.command =
					'flowsync-branch-tracker.sendWorkContext';
				break;

			case 'error':
				this.item.text =
					'$(error) FlowSync Pulse: エラー';
				this.item.tooltip =
					message ??
					'FlowSync Pulseとの通信に失敗しました。';
				this.item.command =
					'flowsync-branch-tracker.sendWorkContext';
				break;
		}

		this.item.show();
	}

	public dispose(): void {
		this.item.dispose();
	}
}